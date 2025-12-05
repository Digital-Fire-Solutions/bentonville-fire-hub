import React, { useState } from 'react';
import { ExternalLink, Link2, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const QUICK_LINKS = [
  { name: 'ESO', url: 'https://www.esosuite.net/login/?ReturnUrl=%2Fehr%2F#/search?template=1', color: 'from-blue-400 to-blue-600', iconBg: 'bg-blue-500/20' },
  { name: 'PS Trax', url: 'https://app1.pstrax.com/', color: 'from-emerald-400 to-emerald-600', iconBg: 'bg-emerald-500/20' },
  { name: 'Vector', url: 'https://www.crewsense.com/Application/login/', color: 'from-purple-400 to-purple-600', iconBg: 'bg-purple-500/20' },
  { name: 'I Drive', url: 'https://www.idrivearkansas.com/', color: 'from-orange-400 to-orange-600', iconBg: 'bg-orange-500/20' }
];

export default function QuickLinksMenu() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative" style={{ zIndex: 9999 }}>
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2.5 bg-slate-800/50 hover:bg-cyan-500/10 rounded-xl transition-all duration-300 border border-white/10 hover:border-cyan-500/30 shadow-lg group"
      >
        <Zap className="w-5 h-5 text-cyan-400 group-hover:text-cyan-300 transition-colors" />
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm" style={{ zIndex: 99998 }} 
              onClick={() => setIsOpen(false)}
            />
            
            {/* Dropdown */}
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="absolute right-0 top-full mt-2 w-56 bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl shadow-black/40 overflow-hidden" style={{ zIndex: 99999 }}
            >
              {/* Header */}
              <div className="px-4 py-3 border-b border-white/5 bg-gradient-to-r from-cyan-500/10 to-transparent">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-cyan-400" />
                  <p className="text-sm font-semibold text-white">Quick Links</p>
                </div>
              </div>
              
              {/* Links */}
              <div className="p-2">
                {QUICK_LINKS.map((link, index) => (
                  <motion.a
                    key={link.name}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-3 px-3 py-3 hover:bg-white/5 rounded-xl transition-all duration-200 group"
                  >
                    <div className={`w-8 h-8 rounded-lg ${link.iconBg} flex items-center justify-center`}>
                      <div className={`w-2.5 h-2.5 rounded-full bg-gradient-to-br ${link.color}`} />
                    </div>
                    <span className="text-white text-sm font-medium flex-1">{link.name}</span>
                    <ExternalLink className="w-4 h-4 text-slate-600 group-hover:text-slate-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200" />
                  </motion.a>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}