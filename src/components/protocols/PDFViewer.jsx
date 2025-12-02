import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { FileText, Download, Trash2, ExternalLink, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';

export default function PDFViewer({ protocol, onDelete, isAdmin }) {
  const [iframeKey, setIframeKey] = useState(Date.now());
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const timeoutRef = useRef(null);

  useEffect(() => {
    setIframeKey(Date.now());
    setIsLoading(true);
    setLoadError(false);
    setRetryCount(0);
    
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [protocol.id, protocol.file_url]);

  // Auto-retry if loading takes too long
  useEffect(() => {
    if (isLoading && retryCount < 3) {
      timeoutRef.current = setTimeout(() => {
        setRetryCount(prev => prev + 1);
        setIframeKey(Date.now());
      }, 5000); // Retry after 5 seconds
    }
    
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [isLoading, retryCount, iframeKey]);

  const handleDownload = () => {
    window.open(protocol.file_url, '_blank');
  };

  const handleRefresh = () => {
    setIsLoading(true);
    setLoadError(false);
    setRetryCount(0);
    setIframeKey(Date.now());
  };

  const handleIframeLoad = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setIsLoading(false);
    setLoadError(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="w-full"
    >
      {/* Header with actions */}
      <div className="flex items-center justify-between mb-4 bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-slate-700/50 flex items-center justify-center">
            <FileText className="w-5 h-5 text-slate-300" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">{protocol.title}</h3>
            {protocol.description && (
              <p className="text-slate-400 text-sm">{protocol.description}</p>
            )}
          </div>
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            <Button
              onClick={handleRefresh}
              variant="outline"
              className="border-slate-600 text-slate-300 hover:bg-slate-700"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Refresh
            </Button>
            <Button
              onClick={handleDownload}
              variant="outline"
              className="border-slate-600 text-slate-300 hover:bg-slate-700"
            >
              <Download className="w-4 h-4 mr-2" />
              Download
            </Button>
            <Button
              onClick={handleDownload}
              variant="outline"
              className="border-slate-600 text-slate-300 hover:bg-slate-700"
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              Open in New Tab
            </Button>
            <Button
              onClick={onDelete}
              variant="outline"
              className="border-red-600/50 text-red-400 hover:bg-red-600/20"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
          </div>
        )}
      </div>

      {/* PDF Embed */}
      <div className="w-full bg-slate-800/50 rounded-xl border border-slate-700/50 overflow-hidden relative" style={{ height: 'calc(100vh - 280px)' }}>
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-800/80 z-10">
            <RefreshCw className="w-8 h-8 text-slate-400 animate-spin" />
          </div>
        )}
        <iframe
          key={iframeKey}
          src={`https://docs.google.com/viewer?url=${encodeURIComponent(protocol.file_url)}&embedded=true&t=${iframeKey}`}
          className="w-full h-full"
          title={protocol.title}
          style={{ border: 'none' }}
          onLoad={() => setIsLoading(false)}
        />
      </div>

      {/* Metadata */}
      <div className="flex items-center justify-between text-xs text-slate-500 mt-4 px-2">
        <span>{protocol.file_name || 'Document'}</span>
        <span>Uploaded {format(new Date(protocol.created_date), 'MMM d, yyyy')}</span>
      </div>
    </motion.div>
  );
}