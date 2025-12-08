import React from 'react';
import { WifiOff, Wifi, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';

export default function OfflineIndicator({ isOnline, pendingCount, onSync, isSyncing }) {
  if (isOnline && pendingCount === 0) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -100, opacity: 0 }}
        className="fixed top-20 left-1/2 -translate-x-1/2 z-50"
      >
        <div className={`px-4 py-2 rounded-full border backdrop-blur-lg flex items-center gap-2 shadow-lg ${
          isOnline 
            ? 'bg-blue-500/20 border-blue-500/50 text-blue-300' 
            : 'bg-amber-500/20 border-amber-500/50 text-amber-300'
        }`}>
          {isOnline ? (
            <>
              <Wifi className="w-4 h-4" />
              <span className="text-sm font-medium">
                {pendingCount} item{pendingCount !== 1 ? 's' : ''} pending sync
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={onSync}
                disabled={isSyncing}
                className="h-6 px-2 text-xs"
              >
                {isSyncing ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <>
                    <RefreshCw className="w-3 h-3 mr-1" />
                    Sync
                  </>
                )}
              </Button>
            </>
          ) : (
            <>
              <WifiOff className="w-4 h-4" />
              <span className="text-sm font-medium">Offline Mode</span>
            </>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}