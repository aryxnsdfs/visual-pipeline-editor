// toolbar.js
// Pipeline toolbar — reads node types from registry, groups by category

import { Workflow, Trash2 } from 'lucide-react';
import { DraggableNode } from './draggableNode';
import { getNodesByCategory } from './registry/nodeRegistry';
import { ThemeToggle } from './components/ThemeToggle';
import { useStore } from './store';

const categoryLabels = {
  input: 'Inputs',
  processing: 'Processing',
  output: 'Outputs',
  control: 'Control',
};

const categoryOrder = ['input', 'processing', 'control', 'output'];

export const PipelineToolbar = () => {
  const grouped = getNodesByCategory();
  const deleteAllNodes = useStore((s) => s.deleteAllNodes);

  return (
    <div className="pipeline-toolbar">
      <div className="toolbar-brand">
        <span className="brand-icon">
          <Workflow size={18} strokeWidth={2.2} />
        </span>
        <span className="brand-accent">Pipeline</span>
        <span>Builder</span>
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-nodes">
        {categoryOrder.map((cat) => {
          const nodes = grouped[cat];
          if (!nodes || nodes.length === 0) return null;

          return (
            <div key={cat} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="toolbar-section-label">
                {categoryLabels[cat] || cat}
              </span>
              {nodes.map((config) => (
                <DraggableNode
                  key={config.type}
                  type={config.type}
                  label={config.label}
                  icon={config.icon}
                />
              ))}
              <div className="toolbar-divider" style={{ height: 20 }} />
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          onClick={deleteAllNodes}
          className="toolbar-btn"
          title="Delete All Nodes"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
            height: 32,
            padding: '0 10px',
            borderRadius: 6,
            background: 'transparent',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = 'var(--text-danger)';
            e.currentTarget.style.background = 'var(--bg-danger-light)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = 'var(--text-muted)';
            e.currentTarget.style.background = 'transparent';
          }}
        >
          <Trash2 size={16} />
          <span style={{ fontSize: 11, fontWeight: 500, whiteSpace: 'nowrap' }}>Delete All</span>
        </button>
        <ThemeToggle />
      </div>
    </div>
  );
};
