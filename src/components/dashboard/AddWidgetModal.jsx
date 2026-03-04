import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus } from 'lucide-react';

const AVAILABLE_WIDGETS = [
  { id: 'bulletin', name: 'Bulletin Board', description: 'Important announcements' },
  { id: 'ems', name: 'EMS Protocols', description: 'Emergency Medical Services' },
  { id: 'fire', name: 'Fire SOGs', description: 'Standard Operating Guidelines' },
  { id: 'training', name: 'Training', description: 'Training & CEU tracking' },
  { id: 'weather', name: 'Weather Alerts', description: 'Current alerts' },
  { id: 'events', name: 'Upcoming Events', description: 'Calendar events' },
];

export default function AddWidgetModal({ isOpen, onClose, onAdd, existingWidgets }) {
  const availableToAdd = AVAILABLE_WIDGETS.filter(
    w => !existingWidgets.some(ew => ew.id === w.id)
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-[99998]"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed inset-0 z-[99999] flex items-center justify-center p-4"
          >
            <div className="bg-slate-900 rounded-2xl shadow-2xl max-w-sm w-full border border-white/10">
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
                <h2 className="text-white font-bold text-lg">Add Widget</h2>
                <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-lg">
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>

              <div className="p-4 space-y-2 max-h-96 overflow-y-auto">
                {availableToAdd.length === 0 ? (
                  <p className="text-slate-400 text-sm text-center py-6">All widgets added</p>
                ) : (
                  availableToAdd.map((widget) => (
                    <motion.button
                      key={widget.id}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => onAdd(widget)}
                      className="w-full text-left p-3 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 border border-white/5 hover:border-white/10 transition-all"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-white font-medium text-sm">{widget.name}</p>
                          <p className="text-slate-400 text-xs">{widget.description}</p>
                        </div>
                        <Plus className="w-4 h-4 text-slate-400" />
                      </div>
                    </motion.button>
                  ))
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}