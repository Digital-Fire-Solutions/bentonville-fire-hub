import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Settings, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function WidgetGrid({ widgets, onLayoutChange, onWidgetRemove, onEditMode, isEditMode, currentUser }) {
  const [draggingId, setDraggingId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);

  const handleDragStart = (id) => {
    if (!isEditMode) return;
    setDraggingId(id);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e, targetId) => {
    e.preventDefault();
    if (!draggingId || draggingId === targetId) return;
    
    const newOrder = [...widgets];
    const draggedIndex = newOrder.findIndex(w => w.id === draggingId);
    const targetIndex = newOrder.findIndex(w => w.id === targetId);
    
    [newOrder[draggedIndex], newOrder[targetIndex]] = [newOrder[targetIndex], newOrder[draggedIndex]];
    
    const reorderedWidgets = newOrder.map((w, i) => ({ ...w, order: i }));
    onLayoutChange(reorderedWidgets);
    setDraggingId(null);
  };

  return (
    <div className="space-y-4">
      {/* Edit Mode Bar */}
      {isEditMode && (
        <div className="sticky top-0 z-40 bg-slate-900/95 border border-amber-500/30 rounded-xl p-4 backdrop-blur-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Settings className="w-4 h-4 text-amber-400" />
              <span className="text-amber-300 font-semibold text-sm">Edit Mode: Drag to reorder, click X to remove</span>
            </div>
            <Button 
              size="sm" 
              onClick={() => onEditMode(false)}
              className="bg-amber-600 hover:bg-amber-700"
            >
              Done
            </Button>
          </div>
        </div>
      )}

      {/* Widgets Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 auto-rows-max">
        <AnimatePresence mode="popLayout">
          {widgets.map((widget) => (
            <motion.div
              key={widget.id}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.2 }}
              draggable={isEditMode}
              onDragStart={() => handleDragStart(widget.id)}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, widget.id)}
              onMouseEnter={() => setHoveredId(widget.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`relative group ${widget.spanFull ? 'md:col-span-2' : ''}`}
              style={{ cursor: isEditMode ? 'grab' : 'default' }}
            >
              {/* Widget wrapper with controls */}
              <div className="relative h-full">
                {isEditMode && (
                  <button
                    onClick={() => onWidgetRemove(widget.id)}
                    className="absolute -top-3 -right-3 z-50 bg-red-600 hover:bg-red-700 rounded-full p-1 shadow-lg transition-all"
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>
                )}
                {widget.component}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* No widgets message */}
      {widgets.length === 0 && !isEditMode && (
        <div className="text-center py-12">
          <p className="text-slate-400">No widgets added yet. Click the button to customize your dashboard.</p>
        </div>
      )}
    </div>
  );
}