// registerAllNodes.js
// Central registration file — all node type configurations live here
// This is the single source of truth for node schemas

import { registerNode } from './nodeRegistry';

// Professional line icons (lucide-react) — no emojis
import {
  LogIn,
  LogOut,
  BrainCircuit,
  Type,
  Globe,
  Split,
  Layers,
  Timer,
  Shuffle,
} from 'lucide-react';

// Import node components
import { InputNode } from '../nodes/inputNode';
import { OutputNode } from '../nodes/outputNode';
import { LLMNode } from '../nodes/llmNode';
import { TextNode } from '../nodes/textNode';
import { ApiFetchNode } from '../nodes/apiFetchNode';
import { ConditionalNode } from '../nodes/conditionalNode';
import { AggregatorNode } from '../nodes/aggregatorNode';
import { DebounceNode } from '../nodes/debounceNode';
import { DataTransformerNode } from '../nodes/dataTransformerNode';

export function registerAllNodes() {
  // ═══════════════════════════════════════════
  // INPUT CATEGORY
  // ═══════════════════════════════════════════

  registerNode({
    type: 'customInput',
    label: 'Input',
    icon: LogIn,
    category: 'input',
    accentClass: 'node-accent-green',
    inputs: [],
    outputs: [{ id: 'value', label: 'Value' }],
    fields: [
      {
        key: 'inputName',
        label: 'Name',
        type: 'text',
        defaultValue: 'input_1',
        placeholder: 'Enter input name...',
      },
      {
        key: 'inputType',
        label: 'Type',
        type: 'select',
        defaultValue: 'Text',
        options: [
          { value: 'Text', label: 'Text' },
          { value: 'File', label: 'File' },
        ],
      },
    ],
    component: InputNode,
  });

  // ═══════════════════════════════════════════
  // OUTPUT CATEGORY
  // ═══════════════════════════════════════════

  registerNode({
    type: 'customOutput',
    label: 'Output',
    icon: LogOut,
    category: 'output',
    accentClass: 'node-accent-orange',
    inputs: [{ id: 'value', label: 'Value' }],
    outputs: [],
    fields: [
      {
        key: 'outputName',
        label: 'Name',
        type: 'text',
        defaultValue: 'output_1',
        placeholder: 'Enter output name...',
      },
      {
        key: 'outputType',
        label: 'Type',
        type: 'select',
        defaultValue: 'Text',
        options: [
          { value: 'Text', label: 'Text' },
          { value: 'Image', label: 'Image' },
        ],
      },
    ],
    component: OutputNode,
  });

  // ═══════════════════════════════════════════
  // PROCESSING CATEGORY
  // ═══════════════════════════════════════════

  registerNode({
    type: 'llm',
    label: 'LLM',
    icon: BrainCircuit,
    category: 'processing',
    accentClass: 'node-accent-purple',
    inputs: [
      { id: 'system', label: 'System' },
      { id: 'prompt', label: 'Prompt' },
    ],
    outputs: [{ id: 'response', label: 'Response' }],
    fields: [],
    defaultData: {},
    component: LLMNode,
  });

  registerNode({
    type: 'text',
    label: 'Text',
    icon: Type,
    category: 'processing',
    accentClass: 'node-accent-indigo',
    dynamicHandles: true, // Handles managed by TextNode itself
    inputs: [],
    outputs: [{ id: 'output', label: 'Output' }],
    fields: [],
    defaultData: { text: '{{input}}' },
    component: TextNode,
  });

  // ═══════════════════════════════════════════
  // 5 CUSTOM NODES
  // ═══════════════════════════════════════════

  // 1. API Fetch Node
  registerNode({
    type: 'apiFetch',
    label: 'API Fetch',
    icon: Globe,
    category: 'processing',
    accentClass: 'node-accent-blue',
    inputs: [{ id: 'trigger', label: 'Trigger' }],
    outputs: [
      { id: 'response', label: 'Response' },
      { id: 'error', label: 'Error' },
    ],
    fields: [
      {
        key: 'url',
        label: 'URL',
        type: 'url',
        defaultValue: '',
        placeholder: 'https://api.example.com/data',
      },
      {
        key: 'method',
        label: 'Method',
        type: 'select',
        defaultValue: 'GET',
        options: [
          { value: 'GET', label: 'GET' },
          { value: 'POST', label: 'POST' },
          { value: 'PUT', label: 'PUT' },
          { value: 'DELETE', label: 'DELETE' },
        ],
      },
      {
        key: 'headers',
        label: 'Headers (JSON)',
        type: 'textarea',
        defaultValue: '{}',
        placeholder: '{"Content-Type": "application/json"}',
        rows: 2,
      },
      {
        key: 'body',
        label: 'Body (JSON)',
        type: 'textarea',
        defaultValue: '',
        placeholder: '{"key": "value"}',
        rows: 2,
      },
    ],
    component: ApiFetchNode,
  });

  // 2. Conditional (If/Else) Node
  registerNode({
    type: 'conditional',
    label: 'If / Else',
    icon: Split,
    category: 'control',
    accentClass: 'node-accent-amber',
    inputs: [{ id: 'input', label: 'Input' }],
    outputs: [
      { id: 'true', label: '✓ True' },
      { id: 'false', label: '✗ False' },
    ],
    fields: [
      {
        key: 'condition',
        label: 'Condition',
        type: 'text',
        defaultValue: '',
        placeholder: 'e.g. value > 10',
      },
    ],
    component: ConditionalNode,
  });

  // 3. Aggregator Node
  registerNode({
    type: 'aggregator',
    label: 'Aggregator',
    icon: Layers,
    category: 'processing',
    accentClass: 'node-accent-purple',
    dynamicInputs: true,
    inputs: [
      { id: 'input_1', label: 'Input 1' },
      { id: 'input_2', label: 'Input 2' },
    ],
    outputs: [{ id: 'combined', label: 'Combined' }],
    fields: [
      {
        key: 'inputCount',
        label: 'Number of Inputs',
        type: 'number',
        defaultValue: 2,
        min: 1,
        max: 10,
        step: 1,
      },
      {
        key: 'outputFormat',
        label: 'Output Format',
        type: 'select',
        defaultValue: 'array',
        options: [
          { value: 'array', label: 'Array' },
          { value: 'object', label: 'Object' },
        ],
      },
    ],
    defaultData: { inputCount: 2 },
    component: AggregatorNode,
  });

  // 4. Debounce Node
  registerNode({
    type: 'debounce',
    label: 'Debounce',
    icon: Timer,
    category: 'control',
    accentClass: 'node-accent-teal',
    inputs: [{ id: 'input', label: 'Input' }],
    outputs: [{ id: 'output', label: 'Output' }],
    fields: [
      {
        key: 'delay',
        label: 'Delay (ms)',
        type: 'number',
        defaultValue: 300,
        min: 0,
        max: 10000,
        step: 50,
      },
      {
        key: 'delayDisplay',
        label: 'Timer',
        type: 'display',
        render: (fields) => `${fields.delay || 300}ms`,
      },
    ],
    component: DebounceNode,
  });

  // 5. Data Transformer Node
  registerNode({
    type: 'dataTransformer',
    label: 'Transformer',
    icon: Shuffle,
    category: 'processing',
    accentClass: 'node-accent-rose',
    inputs: [{ id: 'input', label: 'Input' }],
    outputs: [{ id: 'output', label: 'Output' }],
    fields: [
      {
        key: 'transformMode',
        label: 'Mode',
        type: 'select',
        defaultValue: 'map',
        options: [
          { value: 'map', label: 'Map' },
          { value: 'filter', label: 'Filter' },
          { value: 'reduce', label: 'Reduce' },
        ],
      },
      {
        key: 'template',
        label: 'Mapping Template',
        type: 'textarea',
        defaultValue: '{\n  "output": "$.input"\n}',
        placeholder: '{"output": "$.input"}',
        rows: 3,
      },
    ],
    component: DataTransformerNode,
  });
}
