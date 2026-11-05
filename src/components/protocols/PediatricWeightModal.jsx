import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ArrowRight } from 'lucide-react';
import PediatricAgePicker from './PediatricAgePicker';
import { PEDIATRIC_BANDS, bandForAge, ageLabel } from '@/utils/pediatricAge';

export default function PediatricWeightModal({ isOpen, onClose }) {
  const [age, setAge] = useState({ years: 3, months: 0 });
  if (!isOpen) return null;

  const band = PEDIATRIC_BANDS.find((b) => b.label === bandForAge(age.years, age.months)) || PEDIATRIC_BANDS[0];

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
          
          <div className="p-4 border-b border-slate-700">
            <p className="text-xs uppercase tracking-widest text-slate-400 mb-2">Enter patient age</p>
            <PediatricAgePicker years={age.years} months={age.months} onChange={setAge} />
            <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">
                  {ageLabel(age.years, age.months)} → estimated band
                </p>
                <p className={`truncate text-sm font-bold ${band.text === 'text-black' ? 'text-amber-300' : 'text-white'}`}>
                  {band.label}
                </p>
              </div>
              <Link
                to={`${createPageUrl('PediatricReference')}?weight=${encodeURIComponent(band.label)}`}
                onClick={onClose}
                className="flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-pink-500 to-orange-500 px-3 py-2 text-sm font-semibold text-white shadow-md transition-opacity hover:opacity-90"
              >
                Open reference
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="p-4 space-y-2 overflow-y-auto max-h-[45vh]">
            <p className="text-[10px] uppercase tracking-wider text-slate-500 pb-1">Or pick a weight band</p>
            {PEDIATRIC_BANDS.map((bar, index) => (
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
                  <div className={`${bar.bg} ${bar.text} rounded-lg px-4 py-3 font-semibold text-center shadow-md hover:opacity-90 hover:scale-[1.02] transition-all cursor-pointer`}>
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