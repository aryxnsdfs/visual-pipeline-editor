export const NODE_ACCENT_COLORS = {
  customInput: '#8b5cf6',
  customOutput: '#7c3aed',
  llm: '#8b5cf6',
  text: '#6366f1',
  apiFetch: '#3b82f6',
  conditional: '#f59e0b',
  aggregator: '#8b5cf6',
  debounce: '#14b8a6',
  dataTransformer: '#f43f5e',
};

export function getNodeAccentColor(nodeType, fallback = '#8b5cf6') {
  return NODE_ACCENT_COLORS[nodeType] || fallback;
}
