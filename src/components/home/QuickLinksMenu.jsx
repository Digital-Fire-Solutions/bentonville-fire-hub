import React, { useState } from 'react';
import { ExternalLink, Link2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const QUICK_LINKS = [
  { name: 'ESO', url: 'https://www.esosuite.net/login/?ReturnUrl=%2Fehr%2F#/search?template=1', color: 'bg-blue-500' },
  { name: 'PS Trax', url: 'https://app1.pstrax.com/', color: 'bg-green-500' },
  { name: 'Vector', url: 'https://www.crewsense.com/Application/login/', color: 'bg-purple-500' },
  { name: 'I Drive', url: 'https://www.idrivearkansas.com/', color: 'bg-orange-500' }
];

export default function QuickLinksMenu() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 sm:px-4 sm:py-3 bg-slate-800/70 hover:bg-slate-700/70 rounded-lg transition-colors border border-slate-600/50"
      >
        <Link2 className="w-5 h-5 text-cyan-400" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <div 
              className="fixed inset-0 z-40" 
              onClick={() => setIsOpen(false)}
            />
            
            {/* Dropdown */}
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 top-full mt-2 z-50 w-48 bg-slate-800 border border-slate-700 rounded-xl shadow-xl overflow-hidden"
            >
              <div className="p-2 border-b border-slate-700">
                <p className="text-xs text-slate-400 font-medium px-2">Quick Links</p>
              </div>
              <div className="p-1">
                {QUICK_LINKS.map((link) => (
                  <a
                    key={link.name}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 hover:bg-slate-700/50 rounded-lg transition-colors group"
                  >
                    <div className={`w-2 h-2 rounded-full ${link.color}`} />
                    <span className="text-white text-sm font-medium flex-1">{link.name}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-500 group-hover:text-slate-300 transition-colors" />
                  </a>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}