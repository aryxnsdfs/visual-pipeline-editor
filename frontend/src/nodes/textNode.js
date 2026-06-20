// textNode.js
// Advanced Text Node with:
// - ResizeObserver-based auto-sizing
// - Debounced variable parsing (~300ms)
// - Bulletproof regex for {{variable}} syntax
// - Set-based deduplication & handle diffing

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useUpdateNodeInternals } from 'reactflow';
import { useDebounce } from '../hooks/useDebounce';
import { useStore } from '../store';
import { BaseNode } from '../components/BaseNode';

// Bulletproof regex: captures valid identifiers inside {{ }}
// Matches: {{variable}}, {{ variable }}, {{ my_var }}
// Rejects: {{ var ! }}, {{ 123 }}, {{}}, single braces
const VARIABLE_REGEX = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g;
const MIN_TEXT_NODE_WIDTH = 240;
const MAX_TEXT_NODE_WIDTH = 520;
const CHAR_WIDTH = 7.2;

function parseVariables(text) {
  const vars = new Set();
  let match;
  while ((match = VARIABLE_REGEX.exec(text)) !== null) {
    vars.add(match[1]);
  }
  VARIABLE_REGEX.lastIndex = 0; // Reset regex state
  return vars;
}

export const TextNode = ({ id, data }) => {
  const [currText, setCurrText] = useState(data?.text || '{{input}}');
  const nodeWidth = 260;
  const [variables, setVariables] = useState(() => parseVariables(data?.text || '{{input}}'));
  const prevVarsRef = useRef(variables);
  const textareaRef = useRef(null);
  const mirrorRef = useRef(null);
  const updateNodeField = useStore((s) => s.updateNodeField);
  const edges = useStore((s) => s.edges);
  const connectionDrag = useStore((s) => s.connectionDrag);
  const updateNodeInternals = useUpdateNodeInternals();
  const isSourceNode = connectionDrag?.sourceNodeId === id;
  const isConnected = (hid) =>
    edges.some((e) => e.sourceHandle === hid || e.targetHandle === hid);
  const getLabelClassName = (handleId, side, index) => {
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
  };

  // Debounce text for parsing (300ms)
  const debouncedText = useDebounce(currText, 300);

  // Parse variables from debounced text
  useEffect(() => {
    const newVars = parseVariables(debouncedText);
    const prevVars = prevVarsRef.current;

    // Only update if the set actually changed
    const hasChanged =
      newVars.size !== prevVars.size ||
      [...newVars].some((v) => !prevVars.has(v));

    if (hasChanged) {
      setVariables(newVars);
      prevVarsRef.current = newVars;
    }
  }, [debouncedText]);

  // Update store
  useEffect(() => {
    if (updateNodeField) {
      updateNodeField(id, 'text', currText);
    }
  }, [currText, id, updateNodeField]);

  // ResizeObserver for zero-lag auto-sizing
  useEffect(() => {
    const textarea = textareaRef.current;
    const mirror = mirrorRef.current;
    if (!textarea || !mirror) return;

    let rafId = null;
    const observer = new ResizeObserver(() => {
      // Defer writes to next frame so we never mutate layout inside the
      // observer callback — that's what triggers the benign
      // "ResizeObserver loop completed with undelivered notifications" error.
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        mirror.textContent = textarea.value + '\n';
        const height = Math.min(Math.max(60, mirror.scrollHeight), 250);
        textarea.style.height = height + 'px';
        textarea.style.overflowY = mirror.scrollHeight > 250 ? 'auto' : 'hidden';
      });
    });

    observer.observe(mirror);

    // Initial sizing
    mirror.textContent = textarea.value + '\n';
    const initialHeight = Math.min(Math.max(60, mirror.scrollHeight), 250);
    textarea.style.height = initialHeight + 'px';
    textarea.style.overflowY = mirror.scrollHeight > 250 ? 'auto' : 'hidden';

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  // Update mirror on text change for resize
  useEffect(() => {
    const mirror = mirrorRef.current;
    const textarea = textareaRef.current;
    if (mirror && textarea) {
      mirror.textContent = currText + '\n';
      const height = Math.min(Math.max(60, mirror.scrollHeight), 250);
      textarea.style.height = height + 'px';
      textarea.style.overflowY = mirror.scrollHeight > 250 ? 'auto' : 'hidden';
    }
  }, [currText]);

  const handleTextChange = useCallback((e) => {
    setCurrText(e.target.value);
  }, []);

  const variableArray = useMemo(() => [...variables], [variables]);

  const customInputs = variableArray.map((varName) => ({
    id: varName,
    label: varName,
  }));

  return (
    <BaseNode
      id={id}
      data={data}
      customInputs={customInputs}
      style={{ width: nodeWidth }}
    >
      <div className="node-field" style={{ position: 'relative' }}>
        <label htmlFor={`${id}-text`}>Text Content</label>

        {/* Hidden mirror div for ResizeObserver-based sizing */}
        <div
          ref={mirrorRef}
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            visibility: 'hidden',
            whiteSpace: 'pre-wrap',
            wordWrap: 'break-word',
            overflow: 'hidden',
            padding: '7px 10px',
            fontSize: 11,
            fontFamily: "'JetBrains Mono', monospace",
            lineHeight: 1.5,
            border: '1px solid transparent',
            width: '100%',
            pointerEvents: 'none',
          }}
        />

        <textarea
          id={`${id}-text`}
          ref={textareaRef}
          className="nodrag nowheel"
          value={currText}
          onChange={handleTextChange}
          placeholder="Type {{variable}} to create inputs"
          spellCheck={false}
          style={{
            resize: 'none',
            overflowY: 'auto',
            width: '100%',
            boxSizing: 'border-box',
          }}
        />
      </div>
    </BaseNode>
  );
};
