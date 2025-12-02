import React from 'react';
import { motion } from 'framer-motion';
import { FileText, Download, Trash2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';

export default function PDFViewer({ protocol, onDelete, isAdmin }) {
  const handleDownload = () => {
    window.open(protocol.file_url, '_blank');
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
        <div className="flex gap-2">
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
          {isAdmin && (
            <Button
              onClick={onDelete}
              variant="outline"
              className="border-red-600/50 text-red-400 hover:bg-red-600/20"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* PDF Embed */}
      <div className="w-full bg-slate-800/50 rounded-xl border border-slate-700/50 overflow-hidden" style={{ height: 'calc(100vh - 280px)' }}>
        <iframe
          key={protocol.id + protocol.file_url}
          src={`https://docs.google.com/viewer?url=${encodeURIComponent(protocol.file_url)}&embedded=true`}
          className="w-full h-full"
          title={protocol.title}
          style={{ border: 'none' }}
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