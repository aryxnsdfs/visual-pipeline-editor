// ui.js
// Pipeline canvas — React Flow with dynamic node types from registry

import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import ReactFlow, {
  Controls,
  ControlButton,
  Background,
  BackgroundVariant,
  ConnectionLineType,
  ConnectionMode,
} from 'reactflow';
import { Workflow, X, Trash2, Layout } from 'lucide-react';
import { motion } from 'framer-motion';
import { useStore } from './store';
import { shallow } from 'zustand/shallow';
import { PipelineConnectionLine, PipelineEdge } from './components/PipelineEdge';
import { WorkflowMiniMap } from './components/WorkflowMiniMap';
import {
  getAllNodes,
  getRegisteredNodeTypes,
  getNodeConfig,
} from './registry/nodeRegistry';

import 'reactflow/dist/style.css';

const gridSize = 20;
const proOptions = { hideAttribution: true };
const nodeOrigin = [0.5, 0.5];

const defaultEdgeOptions = {
  type: 'pipeline',
  animated: true,
  zIndex: -1,
  style: { strokeWidth: 2 },
  updatable: true,
};

const fitViewOptions = { padding: 0.25, maxZoom: 1.2, minZoom: 0.4, duration: 400 };

const selector = (state) => ({
  nodes: state.nodes,
  edges: state.edges,
  getNodeID: state.getNodeID,
  addNode: state.addNode,
  onNodesChange: state.onNodesChange,
  onEdgesChange: state.onEdgesChange,
  onConnect: state.onConnect,
  onEdgeUpdate: state.onEdgeUpdate,
  activeConnection: state.activeConnection,
  connectionDrag: state.connectionDrag,
  setConnectionDrag: state.setConnectionDrag,
  arrangeNodes: state.arrangeNodes,
  undo: state.undo,
  redo: state.redo,
});

const SUGGESTIONS_BY_SOURCE = {
  customInput: [
    { label: 'Filter', type: 'dataTransformer', description: 'Keep matching records', data: { transformMode: 'filter' } },
    { label: 'Map', type: 'dataTransformer', description: 'Reshape each item', data: { transformMode: 'map' } },
    { label: 'Transform', type: 'dataTransformer', description: 'Prepare data fields' },
    { label: 'Aggregate', type: 'aggregator', description: 'Combine multiple values' },
    { label: 'Output', type: 'customOutput', description: 'Send data out' },
  ],
  dataTransformer: [
    { label: 'Map', type: 'dataTransformer', description: 'Continue mapping', data: { transformMode: 'map' } },
    { label: 'Filter', type: 'dataTransformer', description: 'Narrow transformed data', data: { transformMode: 'filter' } },
    { label: 'Aggregate', type: 'aggregator', description: 'Summarize results' },
    { label: 'Reduce', type: 'dataTransformer', description: 'Collapse to one result', data: { transformMode: 'reduce' } },
    { label: 'Output', type: 'customOutput', description: 'Finish this branch' },
  ],
  apiFetch: [
    { label: 'Parse JSON', type: 'dataTransformer', description: 'Extract response fields', data: { transformMode: 'map' } },
    { label: 'Transform', type: 'dataTransformer', description: 'Normalize API data' },
    { label: 'Condition', type: 'conditional', description: 'Route by response value' },
    { label: 'Map', type: 'dataTransformer', description: 'Project response items', data: { transformMode: 'map' } },
    { label: 'Output', type: 'customOutput', description: 'Expose response' },
  ],
  conditional: [
    { label: 'True Branch', type: 'dataTransformer', description: 'Continue success path', data: { transformMode: 'map' } },
    { label: 'False Branch', type: 'dataTransformer', description: 'Continue fallback path', data: { transformMode: 'map' } },
    { label: 'Merge', type: 'aggregator', description: 'Join branches later' },
    { label: 'Output', type: 'customOutput', description: 'End this condition' },
  ],
};

const FALLBACK_SUGGESTIONS = [
  { label: 'Transform', type: 'dataTransformer', description: 'Shape the next value' },
  { label: 'Condition', type: 'conditional', description: 'Branch the flow' },
  { label: 'LLM', type: 'llm', description: 'Generate a response' },
  { label: 'Output', type: 'customOutput', description: 'Finish the workflow' },
];

function getToolbarSuggestionCatalog() {
  return getAllNodes().map((node) => ({
    label: node.label,
    type: node.type,
    description: node.category
      ? `${node.category[0].toUpperCase()}${node.category.slice(1)} node`
      : 'Pipeline node',
  }));
}

function mergeSuggestions(primary, secondary) {
  const seen = new Set();
  return [...primary, ...secondary].filter((suggestion) => {
    if (seen.has(suggestion.type)) return false;
    seen.add(suggestion.type);
    return true;
  });
}

const PICKER_SIZE = { width: 304, height: 460 };
const PICKER_GAP = 54;

function rectsOverlap(a, b) {
  return (
    a.left < b.right &&
    a.right > b.left &&
    a.top < b.bottom &&
    a.bottom > b.top
  );
}

function isEmptyCanvasDrop(eventTarget, point) {
  const elementAtPoint = document.elementFromPoint(point.x, point.y);
  const target = elementAtPoint || eventTarget;
  if (!target?.closest) return false;

  const blockedSurface = target.closest(
    [
      '.react-flow__node',
      '.react-flow__handle',
      '.react-flow__edge',
      '.handle-label',
      '.react-flow__controls',
      '.workflow-minimap',
      '.node-suggestion-popover',
      '.pipeline-result-overlay',
      '.react-flow__attribution',
    ].join(', ')
  );

  if (blockedSurface) return false;

  return Boolean(target.closest('.react-flow__pane'));
}

export const PipelineUI = () => {
  const reactFlowWrapper = useRef(null);
  const [reactFlowInstance, setReactFlowInstance] = useState(null);
  const [interactive, setInteractive] = useState(true);
  const [nodePicker, setNodePicker] = useState(null);
  const [hasSelection, setHasSelection] = useState(false);
  const [viewport, setViewport] = useState({ x: 0, y: 0, zoom: 1 });
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const activeConnectionRef = useRef(null);
  const connectedInGestureRef = useRef(false);
  const {
    nodes,
    edges,
    getNodeID,
    addNode,
    onNodesChange,
    onEdgesChange,
    onConnect,
    onEdgeUpdate,
    setConnectionDrag,
    arrangeNodes,
    undo,
    redo,
  } = useStore(selector, shallow);

  // Ctrl+Z / Ctrl+Shift+Z undo/redo
  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [undo, redo]);

  // Get node types dynamically from registry — memoize so reactflow doesn't
  // see a new object every render (triggers its nodeTypes warning + remounts).
  const nodeTypes = useMemo(() => getRegisteredNodeTypes(), []);
  const edgeTypes = useMemo(() => ({ pipeline: PipelineEdge }), []);

  const getInitNodeData = (nodeID, type) => {
    const config = getNodeConfig(type);
    const defaultData = config?.defaultData || {};
    return { id: nodeID, nodeType: type, ...defaultData };
  };

  const getConnectionSuggestions = useCallback((sourceNodeType) => {
    const primary = SUGGESTIONS_BY_SOURCE[sourceNodeType] || FALLBACK_SUGGESTIONS;
    // Context-aware only: don't merge the entire catalog anymore.
    return primary;
  }, []);

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();

      const reactFlowBounds = reactFlowWrapper.current.getBoundingClientRect();
      if (event?.dataTransfer?.getData('application/reactflow')) {
        const appData = JSON.parse(
          event.dataTransfer.getData('application/reactflow')
        );
        const type = appData?.nodeType;

        if (typeof type === 'undefined' || !type) {
          return;
        }

        const position = reactFlowInstance.project({
          x: event.clientX - reactFlowBounds.left,
          y: event.clientY - reactFlowBounds.top,
        });

        const nodeID = getNodeID(type);
        const newNode = {
          id: nodeID,
          type,
          position,
          data: getInitNodeData(nodeID, type),
        };

        addNode(newNode);

        // ── Edge splicing: if the node was dropped onto an existing edge,
        // insert it inline (A ─► dropped ─► B) and remove the original edge. ──
        const elements = document.elementsFromPoint(event.clientX, event.clientY);
        const edgeElement = elements
          .find((el) => el.closest?.('.react-flow__edge'))
          ?.closest('.react-flow__edge');

        // React Flow v11 tags edges with data-testid="rf__edge-<edgeId>"
        // (there is no data-id), so derive the id from the test id.
        const testId = edgeElement?.getAttribute?.('data-testid');
        const edgeId =
          edgeElement?.getAttribute?.('data-id') ||
          (testId?.startsWith('rf__edge-')
            ? testId.slice('rf__edge-'.length)
            : null);

        const edgeToSplice = edgeId
          ? edges.find((e) => e.id === edgeId)
          : null;

        if (edgeToSplice) {
          const config = getNodeConfig(type);
          // Handle ids are prefixed with the node id (e.g. "node-1-input").
          let targetHandle = config?.inputs?.[0]?.id
            ? `${nodeID}-${config.inputs[0].id}`
            : null;
          let sourceHandle = config?.outputs?.[0]?.id
            ? `${nodeID}-${config.outputs[0].id}`
            : null;

          // Text node manages handles itself: default var "{{input}}" -> input.
          if (type === 'text') {
            targetHandle = `${nodeID}-input`;
            sourceHandle = `${nodeID}-output`;
          }

          // Only splice when the dropped node has BOTH an input and an output.
          if (targetHandle && sourceHandle) {
            onEdgesChange([{ type: 'remove', id: edgeId }]);
            onConnect({
              source: edgeToSplice.source,
              sourceHandle: edgeToSplice.sourceHandle,
              target: nodeID,
              targetHandle,
            });
            onConnect({
              source: nodeID,
              sourceHandle,
              target: edgeToSplice.target,
              targetHandle: edgeToSplice.targetHandle,
            });
          }
        }
      }
    },
    [reactFlowInstance, getNodeID, addNode, edges, onEdgesChange, onConnect]
  );

  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const getEventPoint = useCallback((event) => {
    const point = event.changedTouches?.[0] || event.touches?.[0] || event;
    return { x: point.clientX, y: point.clientY };
  }, []);

  const toFlowPosition = useCallback(
    (point) => {
      if (!reactFlowWrapper.current || !reactFlowInstance) return null;
      const bounds = reactFlowWrapper.current.getBoundingClientRect();
      return reactFlowInstance.project({
        x: point.x - bounds.left,
        y: point.y - bounds.top,
      });
    },
    [reactFlowInstance]
  );

  const getPickerScreenPosition = useCallback((point) => {
    const margin = 14;
    const maxX = Math.max(margin, window.innerWidth - PICKER_SIZE.width - margin);
    const maxY = Math.max(margin, window.innerHeight - PICKER_SIZE.height - margin);
    const nodeRects = Array.from(
      reactFlowWrapper.current?.querySelectorAll('.react-flow__node') || []
    ).map((node) => node.getBoundingClientRect());

    const candidates = [
      { x: point.x + PICKER_GAP, y: point.y + PICKER_GAP },
      { x: point.x + PICKER_GAP, y: point.y - PICKER_SIZE.height - PICKER_GAP },
      { x: point.x - PICKER_SIZE.width - PICKER_GAP, y: point.y + PICKER_GAP },
      { x: point.x - PICKER_SIZE.width - PICKER_GAP, y: point.y - PICKER_SIZE.height - PICKER_GAP },
      { x: point.x + PICKER_GAP, y: point.y - PICKER_SIZE.height / 2 },
      { x: point.x - PICKER_SIZE.width - PICKER_GAP, y: point.y - PICKER_SIZE.height / 2 },
    ].map((candidate) => ({
      x: Math.max(margin, Math.min(candidate.x, maxX)),
      y: Math.max(margin, Math.min(candidate.y, maxY)),
    }));

    const scored = candidates.map((candidate, index) => {
      const pickerRect = {
        left: candidate.x,
        top: candidate.y,
        right: candidate.x + PICKER_SIZE.width,
        bottom: candidate.y + PICKER_SIZE.height,
      };
      const overlaps = nodeRects.filter((rect) => rectsOverlap(pickerRect, rect)).length;
      return { ...candidate, score: overlaps * 100 + index };
    });

    scored.sort((a, b) => a.score - b.score);
    return { x: scored[0].x, y: scored[0].y };
  }, []);

  const onConnectStart = useCallback(
    (_, params) => {
      const sourceNode = nodes.find((node) => node.id === params.nodeId);
      const nextConnection = {
        sourceNodeId: params.nodeId,
        sourceHandle: params.handleId,
        sourceType: sourceNode?.data?.nodeType,
        handleType: params.handleType,
      };
      activeConnectionRef.current = nextConnection;
      connectedInGestureRef.current = false;
      setConnectionDrag(nextConnection);
      setNodePicker(null);
    },
    [nodes, setConnectionDrag]
  );

  const onConnectEnd = useCallback(
    (event) => {
      const activeConnection = activeConnectionRef.current;
      const target = event.target;
      const droppedOnHandle = target?.closest?.('.react-flow__handle');
      const point = getEventPoint(event);
      const position = toFlowPosition(point);
      const droppedOnEmptyCanvas = isEmptyCanvasDrop(target, point);

      if (
        activeConnection?.sourceNodeId &&
        !connectedInGestureRef.current &&
        !droppedOnHandle &&
        droppedOnEmptyCanvas &&
        position
      ) {
        setNodePicker({
          screen: getPickerScreenPosition(point),
          position,
          source: activeConnection,
          suggestions: getConnectionSuggestions(activeConnection.sourceType),
        });
      }

      activeConnectionRef.current = null;
      connectedInGestureRef.current = false;
      setConnectionDrag(null);
    },
    [
      getConnectionSuggestions,
      getEventPoint,
      getPickerScreenPosition,
      setConnectionDrag,
      toFlowPosition,
    ]
  );

  const onEdgeUpdateStart = useCallback(
    (_, edge, handleType) => {
      let nextConnection;
      if (handleType === 'target') {
        const sourceNode = nodes.find((node) => node.id === edge.source);
        nextConnection = {
          sourceNodeId: edge.source,
          sourceHandle: edge.sourceHandle,
          sourceType: sourceNode?.data?.nodeType,
          handleType: 'source',
          updateHandleType: handleType,
        };
      } else {
        const targetNode = nodes.find((node) => node.id === edge.target);
        nextConnection = {
          sourceNodeId: edge.target,
          sourceHandle: edge.targetHandle,
          sourceType: targetNode?.data?.nodeType,
          handleType: 'target',
          updateHandleType: handleType,
        };
      }
      activeConnectionRef.current = nextConnection;
      connectedInGestureRef.current = false;
      setConnectionDrag(nextConnection);
      setNodePicker(null);
    },
    [nodes, setConnectionDrag]
  );

  const onEdgeUpdateEnd = useCallback(
    (event, edge) => {
      const target = event.target;
      const droppedOnHandle = target?.closest?.('.react-flow__handle');
      const point = getEventPoint(event);
      const position = toFlowPosition(point);
      const droppedOnEmptyCanvas = isEmptyCanvasDrop(target, point);

      if (!droppedOnHandle) {
        onEdgesChange([{ type: 'remove', id: edge.id }]);
      }

      if (
        !droppedOnHandle &&
        droppedOnEmptyCanvas &&
        position &&
        activeConnectionRef.current?.updateHandleType === 'target'
      ) {
        setNodePicker({
          screen: getPickerScreenPosition(point),
          position,
          source: activeConnectionRef.current,
          suggestions: getConnectionSuggestions(activeConnectionRef.current.sourceType),
        });
      }

      activeConnectionRef.current = null;
      connectedInGestureRef.current = false;
      setConnectionDrag(null);
    },
    [
      onEdgesChange,
      getEventPoint,
      toFlowPosition,
      getPickerScreenPosition,
      getConnectionSuggestions,
      setConnectionDrag,
    ]
  );

  const addSuggestedNode = useCallback(
    (suggestion) => {
      if (!nodePicker?.source) return;
      const nodeID = getNodeID(suggestion.type);
      const config = getNodeConfig(suggestion.type);
      const input = config?.inputs?.[0];
      const newNode = {
        id: nodeID,
        type: suggestion.type,
        position: nodePicker.position,
        data: {
          ...getInitNodeData(nodeID, suggestion.type),
          ...(suggestion.data || {}),
        },
      };

      addNode(newNode);

      if (input) {
        onConnect({
          source: nodePicker.source.sourceNodeId,
          sourceHandle: nodePicker.source.sourceHandle,
          target: nodeID,
          targetHandle: `${nodeID}-${input.id}`,
        });
      }

      setNodePicker(null);
    },
    [addNode, getNodeID, nodePicker, onConnect]
  );

  // A connection is only valid between two different nodes (output -> input is
  // already enforced by ConnectionMode.Strict). Invalid targets won't get the
  // `valid` class, so they won't glow while dragging.
  const isValidConnection = useCallback(
    (connection) => connection.source !== connection.target,
    []
  );

  const updateCanvasSize = useCallback(() => {
    const bounds = reactFlowWrapper.current?.getBoundingClientRect();
    if (!bounds) return;
    setCanvasSize({ width: bounds.width, height: bounds.height });
  }, []);

  useEffect(() => {
    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);
    return () => window.removeEventListener('resize', updateCanvasSize);
  }, [updateCanvasSize]);

  return (
    <div
      ref={reactFlowWrapper}
      style={{
        position: 'relative',
        flex: 1,
        width: '100%',
        minHeight: 0,
        background: 'var(--bg-canvas)',
      }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={(connection) => {
          connectedInGestureRef.current = true;
          onConnect(connection);
        }}
        onEdgeUpdate={onEdgeUpdate}
        onEdgeUpdateStart={onEdgeUpdateStart}
        onEdgeUpdateEnd={onEdgeUpdateEnd}
        onConnectStart={onConnectStart}
        onConnectEnd={onConnectEnd}
        isValidConnection={isValidConnection}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onInit={(instance) => {
          setReactFlowInstance(instance);
          setViewport(instance.getViewport());
          updateCanvasSize();
        }}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        nodeOrigin={nodeOrigin}
        proOptions={proOptions}
        snapGrid={[gridSize, gridSize]}
        connectionMode={ConnectionMode.Strict}
        connectionLineType={ConnectionLineType.Bezier}
        connectionLineComponent={PipelineConnectionLine}
        connectionRadius={55}
        defaultEdgeOptions={defaultEdgeOptions}
        defaultViewport={{ x: 0, y: 0, zoom: 1 }}
        minZoom={0.2}
        maxZoom={2}
        zoomOnDoubleClick={false}
        fitView
        fitViewOptions={fitViewOptions}
        nodesDraggable={interactive}
        nodesConnectable={interactive}
        elementsSelectable={interactive}
        panOnDrag={interactive}
        nodesFocusable={interactive}
        deleteKeyCode={['Backspace', 'Delete']}
        onSelectionChange={({ nodes, edges }) => {
          setHasSelection(nodes.length > 0 || edges.length > 0);
        }}
        onMove={(_, nextViewport) => {
          setViewport(nextViewport);
          updateCanvasSize();
        }}
      >
        <Background
          color="var(--surface-400)"
          gap={gridSize}
          size={1}
          variant={BackgroundVariant.Dots}
        />
        {nodes.length > 0 && (
          <Controls
            showInteractive
            fitViewOptions={fitViewOptions}
            onInteractiveChange={(isInteractive) => setInteractive(isInteractive)}
          >
            <ControlButton title="Arrange Nodes" onClick={() => { arrangeNodes(); setTimeout(() => reactFlowInstance?.fitView(fitViewOptions), 50); }}>
              <Layout size={14} />
            </ControlButton>
            {hasSelection && (
              <ControlButton
                title="Delete selected"
                onClick={() => {
                  if (!reactFlowInstance) return;
                  const selectedNodes = reactFlowInstance.getNodes().filter(n => n.selected).map(n => n.id);
                  const selectedEdges = reactFlowInstance.getEdges().filter(e => e.selected).map(e => e.id);
                  if (selectedNodes.length > 0) {
                    onNodesChange(selectedNodes.map(id => ({ type: 'remove', id })));
                  }
                  if (selectedEdges.length > 0) {
                    onEdgesChange(selectedEdges.map(id => ({ type: 'remove', id })));
                  }
                }}
              >
                <Trash2 size={14} />
              </ControlButton>
            )}
          </Controls>
        )}
      </ReactFlow>

      {nodes.length > 0 && (
        <WorkflowMiniMap
          nodes={nodes}
          edges={edges}
          viewport={viewport}
          canvasSize={canvasSize}
          reactFlowInstance={reactFlowInstance}
        />
      )}

      {nodePicker && (
        <motion.div
          drag
          dragMomentum={false}
          className="node-suggestion-popover"
          style={{ left: nodePicker.screen.x, top: nodePicker.screen.y }}
        >
          <div className="suggestion-header" style={{ cursor: 'grab' }}>
            <div className="suggestion-title">
              <Workflow size={15} strokeWidth={2} />
              Add next node
            </div>
            <button
              type="button"
              className="suggestion-close"
              aria-label="Close suggestions"
              onClick={() => setNodePicker(null)}
            >
              <X size={14} strokeWidth={2.4} />
            </button>
          </div>
          <div className="suggestion-list">
            {nodePicker.suggestions.map((suggestion) => (
              (() => {
                const config = getNodeConfig(suggestion.type);
                const Icon = config?.icon;
                return (
                  <button
                    key={`${suggestion.label}-${suggestion.type}`}
                    type="button"
                    className={`suggestion-item ${config?.accentClass || ''}`}
                    onClick={() => addSuggestedNode(suggestion)}
                  >
                    <span className="suggestion-icon">
                      {Icon ? <Icon size={15} strokeWidth={2.2} /> : null}
                    </span>
                    <span className="suggestion-copy">
                      <span className="suggestion-name">{suggestion.label}</span>
                      <span className="suggestion-description">
                        {suggestion.description}
                      </span>
                    </span>
                  </button>
                );
              })()
            ))}
          </div>
        </motion.div>
      )}

      {nodes.length === 0 && (
        <div className="canvas-empty-state">
          <div className="empty-icon">
            <Workflow size={36} strokeWidth={1.5} />
          </div>
          <div className="empty-title">Build your pipeline</div>
          <div className="empty-subtitle">
            Drag a node from the toolbar onto the canvas, then connect the
            handles to wire them together.
          </div>
        </div>
      )}
    </div>
  );
};
