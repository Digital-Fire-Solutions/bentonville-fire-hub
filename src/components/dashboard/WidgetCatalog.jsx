import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { motion } from 'framer-motion';

const AVAILABLE_WIDGETS = [
  {
    id: 'upcoming-training',
    name: 'Upcoming Training',
    description: 'Next 3 scheduled training events',
    category: 'Training',
    icon: '📅'
  },
  {
    id: 'certification-expiration',
    name: 'Certification Status',
    description: 'Expiring and expired certifications',
    category: 'Training',
    icon: '🎖️'
  },
  {
    id: 'ceu-progress',
    name: 'CEU Progress',
    description: 'Track CEU hours earned vs required',
    category: 'Training',
    icon: '📈'
  },
  {
    id: 'hospital-status',
    name: 'Hospital Status',
    description: 'Quick view of hospital ER status',
    category: 'Operations',
    icon: '🏥'
  },
  {
    id: 'station-staffing',
    name: 'Today\'s Staffing',
    description: 'Personnel count by shift',
    category: 'Management',
    icon: '👥'
  },
  {
    id: 'shift-schedule',
    name: 'My Schedule',
    description: 'Your upcoming shifts',
    category: 'Schedule',
    icon: '🕐'
  },
  {
    id: 'equipment-status',
    name: 'Equipment Status',
    description: 'Operational vs maintenance needed',
    category: 'Operations',
    icon: '🔧'
  },
  {
    id: 'apparatus-status',
    name: 'Apparatus Status',
    description: 'All apparatus readiness',
    category: 'Operations',
    icon: '🚒'
  },
  {
    id: 'weather-alerts',
    name: 'Weather Alerts',
    description: 'Active weather warnings',
    category: 'Alerts',
    icon: '⛈️'
  },
  {
    id: 'announcements',
    name: 'Announcements',
    description: 'Latest departmental announcements',
    category: 'Communications',
    icon: '📢'
  },
  {
    id: 'daily-notes',
    name: 'Daily Notes',
    description: 'Today\'s shift notes and communications',
    category: 'Communications',
    icon: '📝'
  },
  {
    id: 'maintenance-schedule',
    name: 'Maintenance Due',
    description: 'Upcoming equipment maintenance',
    category: 'Maintenance',
    icon: '📋'
  },
  {
    id: 'quick-protocols',
    name: 'Quick Access',
    description: 'Fast links to protocols',
    category: 'Learning',
    icon: '📖'
  }
];

export default function WidgetCatalog({ isOpen, onClose, onAddWidget, addedWidgetIds = [] }) {
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = ['All', ...new Set(AVAILABLE_WIDGETS.map(w => w.category))];
  const filteredWidgets = selectedCategory === 'All' 
    ? AVAILABLE_WIDGETS 
    : AVAILABLE_WIDGETS.filter(w => w.category === selectedCategory);

  const availableWidgets = filteredWidgets.filter(w => !addedWidgetIds?.includes?.(w.id));

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
        <DialogHeader>
          <DialogTitle>Add Widgets to Dashboard</DialogTitle>
        </DialogHeader>

        {/* Category filter */}
        <div className="flex gap-2 flex-wrap">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                selectedCategory === cat
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Info */}
        <p className="text-xs text-slate-400 mb-3">Click the button to add widgets or drag them directly to the home screen.</p>

        {/* Widgets grid */}
        <div className="grid gap-3 flex-1 overflow-y-auto">
          {availableWidgets.length > 0 ? (
            availableWidgets.map(widget => (
              <motion.div
                key={widget.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'copy';
                  e.dataTransfer.setData('application/json', JSON.stringify(widget));
                }}
                className="bg-slate-800/50 border border-slate-700 rounded-lg p-4 hover:border-emerald-500/30 transition-all cursor-move hover:bg-slate-800/70"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">{widget.icon}</span>
                      <h4 className="font-semibold text-white text-sm">{widget.name}</h4>
                    </div>
                    <p className="text-xs text-slate-400">{widget.description}</p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => onAddWidget(widget)}
                    className="bg-emerald-600 hover:bg-emerald-700 flex-shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </motion.div>
            ))
          ) : (
            <div className="text-center py-8 text-slate-400">
              <p className="text-sm">All available widgets in this category have been added.</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}