import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

const PEDIATRIC_BARS = [
  { label: 'Preemie-2KG', color: 'bg-gray-500', textColor: 'text-white' },
  { label: 'NB-4KG', color: 'bg-gray-400', textColor: 'text-white' },
  { label: '4MO-6KG', color: 'bg-pink-400', textColor: 'text-white' },
  { label: '6MO-8KG', color: 'bg-red-500', textColor: 'text-white' },
  { label: '1YR-10KG', color: 'bg-purple-500', textColor: 'text-white' },
  { label: '2YR-12KG', color: 'bg-yellow-400', textColor: 'text-black' },
  { label: '3YR-15KG', color: 'bg-white', textColor: 'text-black' },
  { label: '4YR-17KG', color: 'bg-white', textColor: 'text-black' },
  { label: '5YR-20KG', color: 'bg-blue-500', textColor: 'text-white' },
  { label: '6YR-22KG', color: 'bg-blue-500', textColor: 'text-white' },
  { label: '7YR-25KG', color: 'bg-orange-500', textColor: 'text-white' },
  { label: '8YR-27KG', color: 'bg-orange-500', textColor: 'text-white' },
  { label: '9YR-30KG', color: 'bg-green-500', textColor: 'text-white' },
  { label: '10YR-35KG', color: 'bg-green-500', textColor: 'text-white' },
];

export default function PediatricWeightModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="bg-slate-800 rounded-xl border border-slate-700 w-full max-w-md max-h-[90vh] overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between p-4 border-b border-slate-700">
            <h2 className="text-lg font-bold text-white">Pediatric Weight Reference</h2>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-slate-400" />
            </button>
          </div>
          
          <div className="p-4 space-y-2 overflow-y-auto max-h-[70vh]">
            {PEDIATRIC_BARS.map((bar, index) => (
              <motion.div
                key={bar.label}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Link 
                  to={`${createPageUrl('PediatricReference')}?weight=${encodeURIComponent(bar.label)}`}
                  onClick={onClose}
                >
                  <div className={`${bar.color} ${bar.textColor} rounded-lg px-4 py-3 font-semibold text-center shadow-md hover:opacity-90 hover:scale-[1.02] transition-all cursor-pointer`}>
                    {bar.label}
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}