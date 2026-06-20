// submit.js
// Submit button — POSTs pipeline to backend, triggers toast notifications

import { useState } from 'react';
import { Network, Play, XCircle } from 'lucide-react';
import { useStore } from './store';
import { useToast } from './components/ToastProvider';

const API_BASE_URL = (
  process.env.REACT_APP_API_BASE_URL || 'http://localhost:8000'
).replace(/\/$/, '');

async function postPipeline(payload) {
  const response = await fetch(`${API_BASE_URL}/pipelines/parse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const contentType = response.headers.get('content-type') || '';
  if (!response.ok) {
    throw new Error(`Server error: ${response.status}`);
  }
  if (!contentType.includes('application/json')) {
    throw new Error('Backend returned a non-JSON response');
  }

  return response.json();
}

export const SubmitButton = () => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const toast = useToast();

  const handleSubmit = async () => {
    const nodes = useStore.getState().nodes;
    const edges = useStore.getState().edges;

    if (nodes.length === 0) {
      toast.info('Empty Pipeline', 'Add some nodes to the canvas first.');
      return;
    }

    setLoading(true);

    try {
      const payload = {
        nodes: nodes.map((n) => ({
          id: n.id,
          type: n.type,
          position: n.position,
          data: n.data || {},
        })),
        edges: edges.map((e) => ({
          source: e.source,
          target: e.target,
          sourceHandle: e.sourceHandle || null,
          targetHandle: e.targetHandle || null,
        })),
      };

      const resultData = await postPipeline(payload);
      setResult(resultData);

      if (resultData.is_dag) {
        toast.success(
          'Valid DAG',
          `Pipeline is a valid directed acyclic graph — ${resultData.num_nodes} node${resultData.num_nodes !== 1 ? 's' : ''}, ${resultData.num_edges} edge${resultData.num_edges !== 1 ? 's' : ''}`
        );
      } else {
        toast.error(
          'Cycle Detected',
          `Pipeline is not a valid DAG — ${resultData.num_nodes} node${resultData.num_nodes !== 1 ? 's' : ''}, ${resultData.num_edges} edge${resultData.num_edges !== 1 ? 's' : ''}`
        );
      }
    } catch (err) {
      toast.error(
        'Connection Error',
        `Could not reach backend on port 8000: ${err.message}`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="submit-area">
        <button
          className="submit-btn"
          onClick={handleSubmit}
          disabled={loading}
          id="submit-pipeline"
        >
          {loading ? <div className="spinner" /> : <Play size={16} strokeWidth={2.4} fill="currentColor" />}
          <span>{loading ? 'Analyzing...' : 'Submit Pipeline'}</span>
        </button>
      </div>

      {result && (
        <div
          className="pipeline-result-overlay"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="pipeline-result-title"
          onClick={() => setResult(null)}
        >
          <div className="pipeline-result-dialog" onClick={(e) => e.stopPropagation()}>
            <div className={`pipeline-result-icon ${result.is_dag ? 'success' : 'error'}`}>
              {result.is_dag ? (
                <Network size={28} strokeWidth={2} />
              ) : (
                <XCircle size={28} strokeWidth={2} />
              )}
            </div>
            <div className="pipeline-result-content">
              <h2 id="pipeline-result-title">Pipeline Analysis</h2>
              <div className="pipeline-result-grid">
                <span>Nodes</span>
                <strong>{result.num_nodes}</strong>
                <span>Edges</span>
                <strong>{result.num_edges}</strong>
                <span>DAG</span>
                <strong>{result.is_dag ? 'Yes' : 'No'}</strong>
              </div>
              <p>
                {result.is_dag
                  ? 'This pipeline is a valid directed acyclic graph.'
                  : 'This pipeline contains one or more cycles.'}
              </p>
              <button
                type="button"
                className="pipeline-result-close"
                onClick={() => setResult(null)}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
