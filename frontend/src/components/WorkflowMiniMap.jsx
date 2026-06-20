import { useMemo, useRef, useState, useCallback } from 'react';
import ReactDOM from 'react-dom';
import { getNodeAccentColor } from '../utils/nodeColors';
import { getNodeConfig } from '../registry/nodeRegistry';
import { useStore } from '../store';

const BASE_WIDTH = 240;
const BASE_HEIGHT = 160;
const MAP_PADDING = 20;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.3;

function getNodeRect(node) {
  const width = node.width || 240;
  const height = node.height || 96;
  return {
    id: node.id,
    type: node.data?.nodeType,
    label: node.data?.nodeType,
    x: node.position.x - width / 2,
    y: node.position.y - height / 2,
    width,
    height,
    cx: node.position.x,
    cy: node.position.y,
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function WorkflowMiniMap({ nodes, edges, viewport, canvasSize, reactFlowInstance }) {
  const svgRef = useRef(null);
  const [minimapZoom, setMinimapZoom] = useState(1);
  const [hoveredNode, setHoveredNode] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const setHoveredNodeInMinimap = useStore((s) => s.setHoveredNodeInMinimap);

  const handleZoomIn = useCallback((e) => {
    e.stopPropagation();
    setMinimapZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP));
  }, []);

  const handleZoomOut = useCallback((e) => {
    e.stopPropagation();
    setMinimapZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP));
  }, []);

  const model = useMemo(() => {
    const rects = nodes.map(getNodeRect);
    if (rects.length === 0) return null;

    const margin = 60;
    const minX = Math.min(...rects.map((n) => n.x)) - margin;
    const minY = Math.min(...rects.map((n) => n.y)) - margin;
    const maxX = Math.max(...rects.map((n) => n.x + n.width)) + margin;
    const maxY = Math.max(...rects.map((n) => n.y + n.height)) + margin;
    const boundsWidth = Math.max(1, maxX - minX);
    const boundsHeight = Math.max(1, maxY - minY);

    const mapW = BASE_WIDTH;
    const mapH = BASE_HEIGHT;

    const baseScale = Math.min(
      (mapW - MAP_PADDING * 2) / boundsWidth,
      (mapH - MAP_PADDING * 2) / boundsHeight
    );
    const scale = baseScale * minimapZoom;
    const contentW = boundsWidth * scale;
    const contentH = boundsHeight * scale;
    const offsetX = (mapW - contentW) / 2;
    const offsetY = (mapH - contentH) / 2;

    const toMini = (x, y) => ({
      x: offsetX + (x - minX) * scale,
      y: offsetY + (y - minY) * scale,
    });

    return { rects, minX, minY, scale, toMini, mapW, mapH };
  }, [nodes, minimapZoom]);

  const [minimapPan, setMinimapPan] = useState({ x: 0, y: 0 });
  const isDragging = useRef(false);
  const lastMousePos = useRef({ x: 0, y: 0 });

  const handlePointerDown = useCallback((e) => {
    isDragging.current = true;
    lastMousePos.current = { x: e.clientX, y: e.clientY };
    e.target.setPointerCapture(e.pointerId);
  }, []);

  const handlePointerMove = useCallback((e) => {
    if (!isDragging.current || !model) return;
    
    const dx = e.clientX - lastMousePos.current.x;
    const dy = e.clientY - lastMousePos.current.y;
    lastMousePos.current = { x: e.clientX, y: e.clientY };

    setMinimapPan(prev => ({ x: prev.x - dx, y: prev.y - dy }));
  }, [model]);

  const handlePointerUp = useCallback((e) => {
    isDragging.current = false;
    e.target.releasePointerCapture(e.pointerId);
  }, []);

  const handleWheel = useCallback((e) => {
    // Scroll to pan the minimap
    setMinimapPan(prev => ({
      x: prev.x + (e.deltaX || 0),
      y: prev.y + (e.deltaY || 0)
    }));
  }, []);

  if (!model || !viewport || !canvasSize.width || !canvasSize.height) return null;
  const edgeLines = edges
    .map((edge) => {
      const source = model.rects.find((n) => n.id === edge.source);
      const target = model.rects.find((n) => n.id === edge.target);
      if (!source || !target) return null;
      const start = model.toMini(source.cx, source.cy);
      const end = model.toMini(target.cx, target.cy);
      return { id: edge.id, start, end, color: getNodeAccentColor(source.type) };
    })
    .filter(Boolean);

  // Compute label font size based on node dimensions in minimap
  const getLabelFontSize = (nodeW, nodeH) => {
    const minDim = Math.min(nodeW, nodeH);
    if (minDim < 6) return 0; // too small, skip label
    if (nodeW < 18) return 0;
    return clamp(Math.floor(nodeW / 7), 4, 8);
  };

  const truncateLabel = (label, maxChars) => {
    if (label.length <= maxChars) return label;
    if (maxChars <= 2) return label[0];
    return label.substring(0, maxChars - 1) + '…';
  };



  return (
    <div className="workflow-minimap" aria-label="Workflow minimap">
      {/* Zoom controls */}
      <div className="minimap-zoom-controls">
        <button
          type="button"
          className="minimap-zoom-btn"
          aria-label="Zoom in minimap"
          onClick={handleZoomIn}
          disabled={minimapZoom >= MAX_ZOOM}
        >
          +
        </button>
        <button
          type="button"
          className="minimap-zoom-btn"
          aria-label="Zoom out minimap"
          onClick={handleZoomOut}
          disabled={minimapZoom <= MIN_ZOOM}
        >
          −
        </button>
      </div>

      <svg
        ref={svgRef}
        viewBox={`${minimapPan.x} ${minimapPan.y} ${BASE_WIDTH} ${BASE_HEIGHT}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        style={{ cursor: 'grab' }}
        onPointerDownCapture={(e) => {
          if (e.target.tagName !== 'g' && e.target.tagName !== 'rect') {
             e.target.style.cursor = 'grabbing';
          }
        }}
        onPointerUpCapture={(e) => {
           e.target.style.cursor = 'grab';
        }}
      >
        <rect className="workflow-minimap-bg" x="0" y="0" width={BASE_WIDTH} height={BASE_HEIGHT} rx="10" />
        {edgeLines.map((edge) => (
          <path
            key={edge.id}
            className="workflow-minimap-edge"
            d={`M ${edge.start.x} ${edge.start.y} C ${(edge.start.x + edge.end.x) / 2} ${edge.start.y}, ${(edge.start.x + edge.end.x) / 2} ${edge.end.y}, ${edge.end.x} ${edge.end.y}`}
            style={{ stroke: edge.color }}
          />
        ))}
        {model.rects.map((node) => {
          const topLeft = model.toMini(node.x, node.y);
          const config = getNodeConfig(node.type);
          const label = config?.label || 'Node';
          const nodeW = Math.max(4, node.width * model.scale);
          const nodeH = Math.max(3, node.height * model.scale);
          const isHovered = hoveredNode?.id === node.id;
          const fontSize = getLabelFontSize(nodeW, nodeH);
          const maxChars = Math.max(1, Math.floor(nodeW / (fontSize * 0.55)));

          return (
            <g
              key={node.id}
              style={{ cursor: 'pointer' }}
              onClick={(e) => {
                e.stopPropagation();
                if (reactFlowInstance) {
                  reactFlowInstance.setCenter(node.cx, node.cy, { zoom: 1, duration: 400 });
                }
              }}
              onPointerEnter={(e) => {
                setHoveredNode({ id: node.id, label });
                setHoveredNodeInMinimap(node.id);
                setTooltipPos({ x: e.clientX, y: e.clientY });
              }}
              onPointerMove={(e) => {
                setTooltipPos({ x: e.clientX, y: e.clientY });
              }}
              onPointerLeave={() => {
                setHoveredNode(null);
                setHoveredNodeInMinimap(null);
              }}
            >
              <rect
                className={`workflow-minimap-node ${isHovered ? 'workflow-minimap-node-hover' : ''}`}
                x={topLeft.x}
                y={topLeft.y}
                width={nodeW}
                height={nodeH}
                rx="3"
                style={{
                  fill: getNodeAccentColor(node.type),
                }}
              />
              {fontSize > 0 && (
                <text
                  x={topLeft.x + nodeW / 2}
                  y={topLeft.y + nodeH / 2 + 0.5}
                  fontSize={fontSize}
                  fill="#fff"
                  textAnchor="middle"
                  dominantBaseline="central"
                  pointerEvents="none"
                  style={{
                    textShadow: '0px 1px 2px rgba(0,0,0,0.9)',
                    fontFamily: 'Inter, sans-serif',
                    fontWeight: 600,
                    letterSpacing: '-0.01em',
                  }}
                >
                  {truncateLabel(label, maxChars)}
                </text>
              )}
            </g>
          );
        })}

      </svg>
      {hoveredNode &&
        ReactDOM.createPortal(
          <div
            className="minimap-tooltip"
            style={{
              left: tooltipPos.x + 12,
              top: tooltipPos.y - 28,
            }}
          >
            {hoveredNode.label}
          </div>,
          document.body
        )}
    </div>
  );
}
