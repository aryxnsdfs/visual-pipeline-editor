// nodeRegistry.js
// Central registry for node type configurations (Factory Pattern)

const registry = new Map();

/**
 * Node configuration schema:
 * {
 *   type: string,           // Unique type identifier
 *   label: string,          // Display name
 *   icon: string,           // Emoji icon
 *   category: string,       // 'input' | 'processing' | 'output' | 'control'
 *   accentClass: string,    // CSS accent class name
 *   inputs: Array<{ id, label, type, position }>,
 *   outputs: Array<{ id, label, type, position }>,
 *   fields: Array<{ key, label, type, defaultValue, options?, placeholder?, min?, max?, step? }>,
 *   defaultData: object,
 *   dynamicHandles: boolean, // If true, handles are managed by the node component itself
 *   component: React component (optional) — override for custom rendering
 * }
 */

export function registerNode(config) {
  if (!config.type) throw new Error('Node config must have a type');
  registry.set(config.type, {
    inputs: [],
    outputs: [],
    fields: [],
    defaultData: {},
    dynamicHandles: false,
    ...config,
  });
}

export function getNodeConfig(type) {
  return registry.get(type);
}

export function getAllNodes() {
  return Array.from(registry.values());
}

export function getNodesByCategory() {
  const categories = {};
  for (const config of registry.values()) {
    const cat = config.category || 'other';
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(config);
  }
  return categories;
}

export function getRegisteredNodeTypes() {
  const types = {};
  for (const config of registry.values()) {
    if (config.component) {
      types[config.type] = config.component;
    }
  }
  return types;
}

export default registry;
