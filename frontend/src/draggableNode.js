// draggableNode.js
// Styled draggable node chip for the toolbar

import { motion } from 'framer-motion';

export const DraggableNode = ({ type, label, icon }) => {
  const onDragStart = (event, nodeType) => {
    const appData = { nodeType };
    event.target.style.cursor = 'grabbing';
    event.dataTransfer.setData('application/reactflow', JSON.stringify(appData));
    event.dataTransfer.effectAllowed = 'move';
  };

  const Icon = icon;

  return (
    <motion.div
      className="draggable-chip"
      onDragStart={(event) => onDragStart(event, type)}
      onDragEnd={(event) => (event.target.style.cursor = 'grab')}
      whileHover={{ scale: 1.04, y: -2 }}
      whileTap={{ scale: 0.97 }}
      draggable
    >
      {Icon && (
        <span className="chip-icon">
          <Icon size={14} strokeWidth={2} />
        </span>
      )}
      <span>{label}</span>
    </motion.div>
  );
};