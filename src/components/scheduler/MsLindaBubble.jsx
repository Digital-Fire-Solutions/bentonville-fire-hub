import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import MsLindaAssistant from './MsLindaAssistant';

export default function MsLindaBubble() {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);

  // Only show on scheduler page
  const isSchedulerPage = location.pathname === '/EmployeeScheduler' || location.pathname.includes('EmployeeScheduler');
  
  if (!isSchedulerPage) {
    return null;
  }

  return (
    <>
      {/* Ms. Linda Bubble Button */}
      <motion.button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-24 z-50 w-14 h-14 bg-gradient-to-br from-pink-500 to-pink-600 hover:from-pink-600 hover:to-pink-700 rounded-full shadow-lg flex items-center justify-center transition-all"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        {isOpen ? (
          <X className="w-6 h-6 text-white" />
        ) : (
          <img 
            src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/7e813ab4f_Gemini_Generated_Image_kfbaa3kfbaa3kfba.png"
            alt="Ms. Linda"
            className="w-12 h-12 rounded-full object-cover"
          />
        )}
      </motion.button>

      {/* Ms. Linda Chat Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-24 right-24 z-50 w-80 sm:w-96 h-[500px] bg-slate-900 rounded-xl shadow-2xl border border-slate-700 overflow-hidden"
          >
            <MsLindaAssistant isOpen={true} onClose={() => setIsOpen(false)} embedded={true} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}