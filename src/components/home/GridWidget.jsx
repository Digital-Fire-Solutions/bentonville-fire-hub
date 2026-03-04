import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Trash2, GripVertical } from 'lucide-react';
import WidgetRenderer from './WidgetRenderer';

const GRID_COLS = 4;
const CELL_HEIGHT = 80;
const CELL_WIDTH = 'calc(25% - 12px)';

export default function GridWidget({ widget, index, isEditMode, onDelete, isDragEnabled, provided, snapshot, decorations, isHoliday }) {
  const [isResizing, setIsResizing] = useState(false);
  const resizeRef = useRef(null);

  const handleResizeStart = (e) => {
    if (!isEditMode) return;
    e.preventDefault();
    setIsResizing(true);
  };

  const handleResizeEnd = () => {
    setIsResizing(false);
  };

  const gridWidth = Math.max(1, widget.width || 2);
  const gridHeight = Math.max(1, widget.height || 2);

  return (
    <div
      ref={provided.innerRef}
      {...provided.draggableProps}
      style={{
        width: `calc(${gridWidth * 25}% - 12px)`,
        height: `${gridHeight * CELL_HEIGHT}px`,
        ...provided.draggableProps.style,
      }}
      className={`relative rounded-lg overflow-hidden ${snapshot.isDragging ? 'opacity-50' : ''}`}
    >
      {isEditMode && (
        <>
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={() => onDelete(widget.id)}
            className="absolute -top-2 -right-2 z-30 p-1.5 bg-red-500/80 hover:bg-red-600 rounded-full shadow-lg"
          >
            <Trash2 className="w-4 h-4 text-white" />
          </motion.button>

          <div
            ref={resizeRef}
            onMouseDown={handleResizeStart}
            className="absolute bottom-0 right-0 w-4 h-4 bg-blue-500/50 cursor-nwse-resize z-20 hover:bg-blue-500/80 rounded-tl"
          />
        </>
      )}

      <WidgetRenderer 
        widget={widget} 
        isHoliday={isHoliday} 
        decorations={decorations}
        compact={gridHeight < 3}
      />

      {isDragEnabled && isEditMode && (
        <div 
          {...provided.dragHandleProps}
          className="absolute top-0 left-0 z-10 w-6 h-6 cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="w-4 h-4 text-white/40" />
        </div>
      )}
    </div>
  );
}