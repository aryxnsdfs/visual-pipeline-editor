import { BaseEdge, getBezierPath } from 'reactflow';
import { useStore } from '../store';
import { getNodeAccentColor } from '../utils/nodeColors';



export const PipelineEdge = ({
  id,
  source,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  interactionWidth,
}) => {
  const sourceType = useStore((state) => {
    const node = state.nodes.find((item) => item.id === source);
    return node?.data?.nodeType;
  });
  const color = getNodeAccentColor(sourceType);
  const [path] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.32,
  });

  return (
    <g className="pipeline-edge">
      <path className="pipeline-edge-glow" d={path} style={{ stroke: color }} />
      <BaseEdge
        id={id}
        path={path}
        interactionWidth={interactionWidth}
        style={{
          ...style,
          stroke: color,
          strokeWidth: 2.6,
        }}
      />
    </g>
  );
};

export const PipelineConnectionLine = ({
  fromNode,
  fromX,
  fromY,
  toX,
  toY,
  fromPosition,
  toPosition,
}) => {
  const color = getNodeAccentColor(fromNode?.data?.nodeType);
  const [path] = getBezierPath({
    sourceX: fromX,
    sourceY: fromY,
    sourcePosition: fromPosition,
    targetX: toX,
    targetY: toY,
    targetPosition: toPosition,
    curvature: 0.32,
  });

  return (
    <g className="pipeline-connection-line">
      <path className="pipeline-edge-glow" d={path} style={{ stroke: color }} />
      <path className="pipeline-connection-path" d={path} style={{ stroke: color }} />
    </g>
  );
};
