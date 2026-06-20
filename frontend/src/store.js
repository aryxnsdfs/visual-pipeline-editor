// store.js
// Zustand state management for pipeline editor

import { createWithEqualityFn as create } from 'zustand/traditional';
import { addEdge, applyNodeChanges, applyEdgeChanges, updateEdge } from 'reactflow';
import dagre from 'dagre';

const MAX_HISTORY = 50;

export const useStore = create((set, get) => ({
  nodes: [],
  edges: [],
  nodeIDs: {},
  connectionDrag: null,
  hoveredNodeInMinimap: null,

  // Undo/redo history
  _past: [],
  _future: [],

  _pushHistory: () => {
    const { nodes, edges, nodeIDs, _past } = get();
    const snapshot = {
      nodes: JSON.parse(JSON.stringify(nodes)),
      edges: JSON.parse(JSON.stringify(edges)),
      nodeIDs: { ...nodeIDs },
    };
    set({
      _past: [..._past.slice(-MAX_HISTORY), snapshot],
      _future: [],
    });
  },

  undo: () => {
    const { _past, nodes, edges, nodeIDs } = get();
    if (_past.length === 0) return;
    const prev = _past[_past.length - 1];
    const current = {
      nodes: JSON.parse(JSON.stringify(nodes)),
      edges: JSON.parse(JSON.stringify(edges)),
      nodeIDs: { ...nodeIDs },
    };
    set({
      nodes: prev.nodes,
      edges: prev.edges,
      nodeIDs: prev.nodeIDs,
      _past: _past.slice(0, -1),
      _future: [current, ...get()._future],
    });
  },

  redo: () => {
    const { _future, nodes, edges, nodeIDs } = get();
    if (_future.length === 0) return;
    const next = _future[0];
    const current = {
      nodes: JSON.parse(JSON.stringify(nodes)),
      edges: JSON.parse(JSON.stringify(edges)),
      nodeIDs: { ...nodeIDs },
    };
    set({
      nodes: next.nodes,
      edges: next.edges,
      nodeIDs: next.nodeIDs,
      _past: [...get()._past, current],
      _future: _future.slice(1),
    });
  },

  getNodeID: (type) => {
    const newIDs = { ...get().nodeIDs };
    if (newIDs[type] === undefined) {
      newIDs[type] = 0;
    }
    newIDs[type] += 1;
    set({ nodeIDs: newIDs });
    return `${type}-${newIDs[type]}`;
  },

  addNode: (node) => {
    get()._pushHistory();
    set({
      nodes: [...get().nodes, node],
    });
  },

  onNodesChange: (changes) => {
    const hasStructural = changes.some((c) => c.type === 'remove');
    if (hasStructural) get()._pushHistory();
    set({
      nodes: applyNodeChanges(changes, get().nodes),
    });
  },

  onEdgesChange: (changes) => {
    const hasStructural = changes.some((c) => c.type === 'remove');
    if (hasStructural) get()._pushHistory();
    set({
      edges: applyEdgeChanges(changes, get().edges),
    });
  },

  onConnect: (connection) => {
    get()._pushHistory();
    set({
      edges: addEdge(
        {
          ...connection,
          type: 'pipeline',
          animated: true,
          zIndex: -1,
          style: { strokeWidth: 2 },
        },
        get().edges.filter(
          (e) => !(e.target === connection.target && e.targetHandle === connection.targetHandle)
        )
      ),
      connectionDrag: null,
    });
  },

  onEdgeUpdate: (oldEdge, newConnection) => {
    get()._pushHistory();
    set({
      edges: updateEdge(oldEdge, newConnection, get().edges),
    });
  },

  setConnectionDrag: (connectionDrag) => set({ connectionDrag }),

  setHoveredNodeInMinimap: (id) => set({ hoveredNodeInMinimap: id }),

  updateNodeField: (nodeId, fieldName, fieldValue) => {
    set({
      nodes: get().nodes.map((node) => {
        if (node.id === nodeId) {
          return {
            ...node,
            data: { ...node.data, [fieldName]: fieldValue },
          };
        }
        return node;
      }),
    });
  },

  deleteAllNodes: () => {
    get()._pushHistory();
    set({ nodes: [], edges: [], nodeIDs: {}, connectionDrag: null });
  },

  arrangeNodes: () => {
    const { nodes, edges } = get();
    if (nodes.length === 0) return;

    get()._pushHistory();

    const dagreGraph = new dagre.graphlib.Graph();
    dagreGraph.setDefaultEdgeLabel(() => ({}));
    dagreGraph.setGraph({ rankdir: 'LR', ranksep: 250, nodesep: 80 });

    nodes.forEach((node) => {
      dagreGraph.setNode(node.id, { width: 280, height: 180 });
    });

    edges.forEach((edge) => {
      dagreGraph.setEdge(edge.source, edge.target);
    });

    // Sort orphan nodes by current x-position so arrange preserves spatial intent
    const connectedIds = new Set();
    edges.forEach((e) => { connectedIds.add(e.source); connectedIds.add(e.target); });
    const orphans = nodes
      .filter((n) => !connectedIds.has(n.id))
      .sort((a, b) => (a.position?.x ?? 0) - (b.position?.x ?? 0));
    for (let i = 1; i < orphans.length; i++) {
      dagreGraph.setEdge(orphans[i - 1].id, orphans[i].id);
    }
    // Attach orphans after the rightmost connected node
    if (orphans.length > 0 && connectedIds.size > 0) {
      const rightmost = nodes
        .filter((n) => connectedIds.has(n.id))
        .sort((a, b) => (b.position?.x ?? 0) - (a.position?.x ?? 0))[0];
      if (rightmost) dagreGraph.setEdge(rightmost.id, orphans[0].id);
    }

    dagre.layout(dagreGraph);

    const arrangedNodes = nodes.map((node) => {
      const nodeWithPosition = dagreGraph.node(node.id);
      return {
        ...node,
        position: {
          x: nodeWithPosition.x - 150,
          y: nodeWithPosition.y - 75,
        },
      };
    });

    set({ nodes: arrangedNodes });
  },
}));
