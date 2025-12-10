import React, { useState, useRef, useEffect } from 'react';
import { GripHorizontal } from 'lucide-react';

export default function GridWidget({ widget, onMove, onResize, gridColumns, children }) {
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const widgetRef = useRef(null);
  const gridSize = 120; // matches gridAutoRows

  const handleMouseDown = (e) => {
    if (e.target.closest('.resize-handle')) return;
    if (!e.target.closest('.cursor-move')) return;
    e.preventDefault();
    setIsDragging(true);
    setDragStart({
      x: e.clientX,
      y: e.clientY,
      startX: widget.x,
      startY: widget.y
    });
  };

  const handleResizeMouseDown = (e) => {
    e.stopPropagation();
    setIsResizing(true);
    setDragStart({
      x: e.clientX,
      y: e.clientY,
      startWidth: widget.width,
      startHeight: widget.height
    });
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (isDragging && widgetRef.current?.parentElement) {
        const parentRect = widgetRef.current.parentElement.getBoundingClientRect();
        const cellWidth = parentRect.width / gridColumns;
        const cellHeight = gridSize + 8; // 8px for gap
        
        const mouseX = e.clientX - parentRect.left;
        const mouseY = e.clientY - parentRect.top;
        
        const newX = Math.max(0, Math.min(gridColumns - widget.width, Math.floor(mouseX / cellWidth)));
        const newY = Math.max(0, Math.floor(mouseY / cellHeight));
        
        if (newX !== widget.x || newY !== widget.y) {
          onMove(widget.id, newX, newY);
        }
      } else if (isResizing && widgetRef.current?.parentElement) {
        const deltaX = e.clientX - dragStart.x;
        const deltaY = e.clientY - dragStart.y;
        
        const cellWidth = widgetRef.current.parentElement.getBoundingClientRect().width / gridColumns;
        const cellHeight = gridSize + 8;
        
        const gridDeltaX = Math.round(deltaX / cellWidth);
        const gridDeltaY = Math.round(deltaY / cellHeight);
        
        const newWidth = Math.max(1, Math.min(gridColumns - widget.x, dragStart.startWidth + gridDeltaX));
        const newHeight = Math.max(1, dragStart.startHeight + gridDeltaY);
        
        if (newWidth !== widget.width || newHeight !== widget.height) {
          onResize(widget.id, newWidth, newHeight);
        }
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizing(false);
    };

    if (isDragging || isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, isResizing, dragStart, widget, gridColumns, gridSize, onMove, onResize]);

  return (
    <div
      ref={widgetRef}
      className={`relative ${isDragging || isResizing ? 'z-50' : ''} ${widget.collapsed ? 'w-12' : ''}`}
      style={{
        gridColumn: widget.collapsed ? 'auto' : `span ${widget.width}`,
        gridRow: widget.collapsed ? 'auto' : `span ${widget.height}`,
        transition: isDragging || isResizing ? 'none' : 'all 0.2s ease'
      }}
    >
      <div
        className={`h-full cursor-move ${isDragging ? 'opacity-50' : ''}`}
        onMouseDown={handleMouseDown}
      >
        {children}
      </div>
      
      {!widget.collapsed && (
        <div
          className="resize-handle absolute bottom-0 right-0 w-4 h-4 cursor-se-resize group"
          onMouseDown={handleResizeMouseDown}
        >
          <div className="absolute bottom-1 right-1 w-3 h-3 border-r-2 border-b-2 border-slate-500 group-hover:border-blue-400 transition-colors" />
        </div>
      )}
    </div>
  );
}