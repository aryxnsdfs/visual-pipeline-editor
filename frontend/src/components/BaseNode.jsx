// BaseNode.jsx
// Universal node shell — reads config from registry and renders UI dynamically

import { useState, useCallback, useEffect } from 'react';
import { Handle, Position, useUpdateNodeInternals, useReactFlow } from 'reactflow';
import { motion, AnimatePresence } from 'framer-motion';
import * as Select from '@radix-ui/react-select';
import { Plus, Minus, ChevronDown, Check, X } from 'lucide-react';
import { getNodeConfig } from '../registry/nodeRegistry';
import { useStore } from '../store';

// Entry animation: opacity + slight rise only. NEVER animate `scale` — React
// Flow measures handle anchor positions during the animation, and a scaled
// (shrunken) node yields a wrong anchor, making wires start off-center.
const nodeSpring = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  transition: { type: 'spring', stiffness: 400, damping: 30 },
};

// Compute evenly-spaced positions for N handles on one side
function getHandleTopPercent(index, total) {
  if (total <= 1) return 50;
  return ((index + 1) / (total + 1)) * 100;
}

export const BaseNode = ({ id, data, selected, children, customInputs, customOutputs, style }) => {
  const config = getNodeConfig(data?.nodeType);
  const updateNodeField = useStore((s) => s.updateNodeField);
  const edges = useStore((s) => s.edges);
  const connectionDrag = useStore((s) => s.connectionDrag);
  const updateNodeInternals = useUpdateNodeInternals();
  const reactFlowInstance = useReactFlow();
  const isSourceNode = connectionDrag?.sourceNodeId === id;
  const hoveredNodeInMinimap = useStore((s) => s.hoveredNodeInMinimap);
  const isHovered = hoveredNodeInMinimap === id;

  const handleDelete = useCallback((e) => {
    e.stopPropagation();
    reactFlowInstance.setNodes((nds) => nds.filter((n) => n.id !== id));
    reactFlowInstance.setEdges((eds) => eds.filter((edge) => edge.source !== id && edge.target !== id));
  }, [id, reactFlowInstance]);

  // Is a given handle currently wired? (used to fill the port purple)
  const isConnected = useCallback(
    (handleId) =>
      edges.some(
        (e) => e.sourceHandle === handleId || e.targetHandle === handleId
      ),
    [edges]
  );

  const getLabelClassName = useCallback(
    (handleId, side, index) => {
      const connected = isConnected(handleId);
      const draggingFrom = connectionDrag?.sourceHandle === handleId;
      const clearDirection = index % 2 === 0 ? 'above' : 'below';
      return [
        'handle-label',
        `handle-label-${side}`,
        connected || draggingFrom ? 'handle-label-clear' : '',
        connected || draggingFrom ? `handle-label-clear-${clearDirection}` : '',
      ]
        .filter(Boolean)
        .join(' ');
    },
    [connectionDrag?.sourceHandle, isConnected]
  );

  // Initialize local field state from config defaults + any persisted data
  const [fields, setFields] = useState(() => {
    const initial = {};
    if (config?.fields) {
      config.fields.forEach((f) => {
        initial[f.key] = data?.[f.key] ?? f.defaultValue ?? '';
      });
    }
    return initial;
  });

  // Dynamic inputs for aggregator-style nodes
  const [dynamicInputCount, setDynamicInputCount] = useState(
    data?.inputCount ?? config?.defaultData?.inputCount ?? null
  );

  // Tell React Flow to recompute handle coordinates whenever the handle set or
  // node size changes — otherwise edges anchor to stale positions (wire appears
  // to start off-center / behind the node).
  useEffect(() => {
    updateNodeInternals(id);
  }, [id, dynamicInputCount, updateNodeInternals]);

  const handleFieldChange = useCallback(
    (key, value) => {
      setFields((prev) => ({ ...prev, [key]: value }));
      if (updateNodeField) updateNodeField(id, key, value);

      // Special: if this field controls dynamic input count
      if (key === 'inputCount') {
        const num = Math.max(1, Math.min(10, parseInt(value) || 2));
        setDynamicInputCount(num);
        if (updateNodeField) updateNodeField(id, 'inputCount', num);
      }
    },
    [id, updateNodeField]
  );

  if (!config) {
    return (
      <div className="pipeline-node">
        <div className="node-header">Unknown Node</div>
      </div>
    );
  }

  // Build inputs list — support dynamic inputs
  let inputHandles = customInputs || config.inputs || [];
  if (config.dynamicInputs && dynamicInputCount && !customInputs) {
    inputHandles = Array.from({ length: dynamicInputCount }, (_, i) => ({
      id: `input_${i + 1}`,
      label: `Input ${i + 1}`,
    }));
  }

  const outputHandles = customOutputs || config.outputs || [];

  const renderField = (field) => {
    const value = fields[field.key] ?? '';

    switch (field.type) {
      case 'text':
      case 'url':
        return (
          <div className="node-field" key={field.key}>
            <label htmlFor={`${id}-${field.key}`}>{field.label}</label>
            <input
              id={`${id}-${field.key}`}
              type={field.type === 'url' ? 'url' : 'text'}
              value={value}
              placeholder={field.placeholder || ''}
              onChange={(e) => handleFieldChange(field.key, e.target.value)}
            />
          </div>
        );

      case 'number': {
        const step = field.step || 1;
        const min = field.min ?? -Infinity;
        const max = field.max ?? Infinity;
        const current = Number(value);
        const safe = Number.isFinite(current) ? current : field.defaultValue ?? 0;
        const clamp = (v) => Math.max(min, Math.min(max, v));
        const setNum = (v) => handleFieldChange(field.key, String(clamp(v)));
        return (
          <div className="node-field" key={field.key}>
            <label htmlFor={`${id}-${field.key}`}>{field.label}</label>
            <div className="stepper nodrag">
              <button
                type="button"
                className="stepper-btn"
                aria-label="Decrease"
                disabled={safe <= min}
                onClick={() => setNum(safe - step)}
              >
                <Minus size={14} strokeWidth={2.5} />
              </button>
              <input
                id={`${id}-${field.key}`}
                className="stepper-input"
                type="text"
                inputMode="numeric"
                value={value}
                onChange={(e) =>
                  handleFieldChange(
                    field.key,
                    e.target.value.replace(/[^0-9.-]/g, '')
                  )
                }
                onBlur={() => setNum(safe)}
              />
              <button
                type="button"
                className="stepper-btn"
                aria-label="Increase"
                disabled={safe >= max}
                onClick={() => setNum(safe + step)}
              >
                <Plus size={14} strokeWidth={2.5} />
              </button>
            </div>
          </div>
        );
      }

      case 'select':
        return (
          <div className="node-field" key={field.key}>
            <label htmlFor={`${id}-${field.key}`}>{field.label}</label>
            <Select.Root
              value={value}
              onValueChange={(nextValue) => handleFieldChange(field.key, nextValue)}
            >
              <Select.Trigger
                id={`${id}-${field.key}`}
                className="node-select-trigger nodrag"
                aria-label={field.label}
              >
                <Select.Value />
                <Select.Icon className="node-select-chevron">
                  <ChevronDown size={14} strokeWidth={2.5} />
                </Select.Icon>
              </Select.Trigger>
              <Select.Portal>
                <Select.Content
                  className="node-select-content"
                  position="popper"
                  sideOffset={6}
                >
                  <Select.Viewport className="node-select-viewport">
                    {(field.options || []).map((opt) => {
                      const optValue = opt.value ?? opt;
                      return (
                        <Select.Item
                          key={optValue}
                          value={optValue}
                          className="node-select-item"
                        >
                          <Select.ItemText>{opt.label ?? opt}</Select.ItemText>
                          <Select.ItemIndicator className="node-select-indicator">
                            <Check size={13} strokeWidth={2.6} />
                          </Select.ItemIndicator>
                        </Select.Item>
                      );
                    })}
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
          </div>
        );

      case 'textarea':
        return (
          <div className="node-field" key={field.key}>
            <label htmlFor={`${id}-${field.key}`}>{field.label}</label>
            <textarea
              id={`${id}-${field.key}`}
              value={value}
              placeholder={field.placeholder || ''}
              rows={field.rows || 3}
              onChange={(e) => handleFieldChange(field.key, e.target.value)}
            />
          </div>
        );

      case 'display':
        return (
          <div className="node-field" key={field.key}>
            <label>{field.label}</label>
            <div
              style={{
                padding: '6px 10px',
                borderRadius: 8,
                background: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                fontSize: 13,
                fontFamily: "'JetBrains Mono', monospace",
                color: 'var(--accent)',
              }}
            >
              {field.render ? field.render(fields) : value}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  const Icon = config.icon;

  // Grow the node when there are many ports so handles + labels stay spacious
  const maxPorts = Math.max(inputHandles.length, outputHandles.length, 1);
  const minHeight = maxPorts > 3 ? maxPorts * 34 + 36 : undefined;

  return (
    <motion.div
      className={`pipeline-node ${config.accentClass || ''} ${
        isSourceNode ? 'connection-source-node' : ''
      } ${isHovered ? 'node-highlighted' : ''}`}
      style={{ ...style, ...(minHeight ? { minHeight } : {}) }}
      {...nodeSpring}
    >
      {/* Header */}
      <div className="node-header">
        <div className="node-header-title">
          <div className="node-icon">
            {Icon ? <Icon size={15} strokeWidth={2} /> : null}
          </div>
          <span>{config.label}</span>
        </div>
      </div>

      {/* Body */}
      <div className="node-body">
        {children ? children : (config.fields || []).map(renderField)}
      </div>

      {/* Input handles (left edge) + outside labels */}
      {inputHandles.map((handle, idx) => {
        const top = getHandleTopPercent(idx, inputHandles.length);
        const hid = `${id}-${handle.id}`;
        return (
          <Handle
            key={handle.id}
            type="target"
            position={Position.Left}
            id={hid}
            className={`${isConnected(hid) ? 'connected' : ''}`}
            style={{ top: `${top}%` }}
          />
        );
      })}
      {inputHandles.map((handle, idx) =>
        handle.label ? (
          <span
            key={`${handle.id}-label`}
            className={getLabelClassName(
              `${id}-${handle.id}`,
              'left',
              idx
            )}
            style={{ top: `${getHandleTopPercent(idx, inputHandles.length)}%` }}
          >
            {handle.label}
          </span>
        ) : null
      )}

      {/* Output handles (right edge) + outside labels */}
      {outputHandles.map((handle, idx) => {
        const top = getHandleTopPercent(idx, outputHandles.length);
        const hid = `${id}-${handle.id}`;
        return (
          <Handle
            key={handle.id}
            type="source"
            position={Position.Right}
            id={hid}
            className={`${isConnected(hid) ? 'connected' : ''}`}
            style={{ top: `${top}%` }}
          />
        );
      })}
      {outputHandles.map((handle, idx) =>
        handle.label ? (
          <span
            key={`${handle.id}-label`}
            className={getLabelClassName(
              `${id}-${handle.id}`,
              'right',
              idx
            )}
            style={{ top: `${getHandleTopPercent(idx, outputHandles.length)}%` }}
          >
            {handle.label}
          </span>
        ) : null
      )}
    </motion.div>
  );
};
