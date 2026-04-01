import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FileText, Download, Trash2, ExternalLink, MoreVertical, MessageSquare, Flag, ChevronLeft, ChevronRight } from 'lucide-react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { format } from 'date-fns';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import FavoriteButton from './FavoriteButton';
import ProtocolComments from './ProtocolComments';
import ProtocolSuggestions from './ProtocolSuggestions';
import JarvisInsights from './JarvisInsights';
import { OfflineDownloadButton, useOfflineProtocols } from './OfflineManager';
import FeedbackModal from './FeedbackModal';

pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

export default function PDFViewer({ protocol, onDelete, isAdmin, initialPage }) {
  const [showCollaboration, setShowCollaboration] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();
  const { isOnline, isProtocolOffline, getOfflineProtocol } = useOfflineProtocols();
  const isOffline = isProtocolOffline(protocol.id);
  const [offlineSrc, setOfflineSrc] = useState(null);
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(initialPage || 1);
  const [pdfLoading, setPdfLoading] = useState(true);
  const [pdfError, setPdfError] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const { data: preferences } = useQuery({
    queryKey: ['user-preferences', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email
  });

  const favoriteProtocols = preferences?.favorite_protocols || [];
  const isFavorite = favoriteProtocols.includes(protocol.id);

  const updateFavoritesMutation = useMutation({
    mutationFn: async (newFavorites) => {
      if (preferences?.id) {
        return base44.entities.UserPreferences.update(preferences.id, { favorite_protocols: newFavorites });
      } else {
        return base44.entities.UserPreferences.create({ favorite_protocols: newFavorites });
      }
    },
    onSuccess: () => queryClient.invalidateQueries(['user-preferences'])
  });

  const toggleFavorite = () => {
    const newFavorites = isFavorite
      ? favoriteProtocols.filter(id => id !== protocol.id)
      : [...favoriteProtocols, protocol.id];
    updateFavoritesMutation.mutate(newFavorites);
  };

  useEffect(() => {
    setPageNumber(initialPage || 1);
    setNumPages(null);
    setPdfLoading(true);
    setPdfError(false);
  }, [protocol.id]);

  useEffect(() => {
    if (isOffline) {
      getOfflineProtocol(protocol.id).then(data => {
        if (data?.offlineContent) setOfflineSrc(data.offlineContent);
        else setOfflineSrc(null);
      }).catch(() => setOfflineSrc(null));
    } else {
      setOfflineSrc(null);
    }
  }, [protocol.id, isOffline]);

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
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-lg bg-slate-700/50 flex items-center justify-center flex-shrink-0">
            <FileText className="w-5 h-5 text-slate-300" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold text-white truncate">{protocol.title}</h3>
            {protocol.description && (
              <p className="text-slate-400 text-sm truncate">{protocol.description}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <OfflineDownloadButton protocol={protocol} size="lg" />
          <FavoriteButton isFavorite={isFavorite} onToggle={toggleFavorite} size="lg" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="sm"
                variant="ghost"
                className="h-9 w-9 p-0 hover:bg-slate-700"
              >
                <MoreVertical className="w-4 h-4 text-slate-400" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-slate-800 border-slate-700 w-48">
              <DropdownMenuItem 
                onClick={() => setShowCollaboration(!showCollaboration)}
                className="text-white hover:bg-slate-700 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 mr-2" />
                {showCollaboration ? 'Hide Discussion' : 'Discussion'}
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => setShowFeedbackModal(true)}
                className="text-white hover:bg-slate-700 cursor-pointer"
              >
                <Flag className="w-4 h-4 mr-2" />
                Submit Feedback
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={handleDownload}
                className="text-white hover:bg-slate-700 cursor-pointer"
              >
                <Download className="w-4 h-4 mr-2" />
                Download
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => window.open(protocol.file_url, '_blank')}
                className="text-white hover:bg-slate-700 cursor-pointer"
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                Open in New Tab
              </DropdownMenuItem>
              {isAdmin && (
                <>
                  <DropdownMenuSeparator className="bg-slate-700" />
                  <DropdownMenuItem 
                    onClick={onDelete}
                    className="text-red-400 hover:bg-red-600/20 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete Protocol
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Download action */}
      <div className="flex gap-2 mb-3">
        <button
          onClick={handleDownload}
          className="flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-700 hover:bg-slate-600 text-white font-semibold rounded-xl transition-colors text-sm"
        >
          <Download className="w-4 h-4" />
          Download
        </button>
        <button
          onClick={() => window.open(protocol.file_url, '_blank')}
          className="flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-700/50 hover:bg-slate-600 text-slate-300 hover:text-white font-semibold rounded-xl transition-colors text-sm"
        >
          <ExternalLink className="w-4 h-4" />
          Open in Browser
        </button>
      </div>

      {/* PDF Viewer - react-pdf */}
      <div 
        className="w-full bg-slate-900/80 rounded-xl border border-slate-700/50 overflow-hidden relative"
        style={{ minHeight: '500px' }}
      >
        {pdfLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 z-10 pointer-events-none">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
              <p className="text-slate-400 text-sm">Loading PDF...</p>
            </div>
          </div>
        )}
        {pdfError && (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <FileText className="w-12 h-12 text-slate-600" />
            <p className="text-slate-400 text-sm">Could not render PDF inline.</p>
            <button
              onClick={() => window.open(protocol.file_url, '_blank')}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-colors"
            >
              <ExternalLink className="w-4 h-4" /> Open in Browser
            </button>
          </div>
        )}
        <Document
          file={offlineSrc || protocol.file_url}
          onLoadSuccess={({ numPages }) => { setNumPages(numPages); setPdfLoading(false); setPdfError(false); }}
          onLoadError={() => { setPdfLoading(false); setPdfError(true); }}
          loading={null}
          className="flex flex-col items-center py-4"
        >
          <Page
            pageNumber={pageNumber}
            width={Math.min(typeof window !== 'undefined' ? window.innerWidth - 48 : 700, 900)}
            renderTextLayer={true}
            renderAnnotationLayer={true}
          />
        </Document>
        {/* Page navigation */}
        {numPages && numPages > 1 && (
          <div className="flex items-center justify-center gap-4 py-3 border-t border-slate-700/50 bg-slate-900/60">
            <button
              onClick={() => setPageNumber(p => Math.max(1, p - 1))}
              disabled={pageNumber <= 1}
              className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 text-white transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-slate-300 text-sm font-medium">
              Page {pageNumber} of {numPages}
            </span>
            <button
              onClick={() => setPageNumber(p => Math.min(numPages, p + 1))}
              disabled={pageNumber >= numPages}
              className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 text-white transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Metadata */}
      <div className="flex items-center justify-between text-xs text-slate-500 mt-4 px-2">
        <span>{protocol.file_name || 'Document'}</span>
        <span>Uploaded {format(new Date(protocol.created_date), 'MMM d, yyyy')}</span>
      </div>

      {/* Jarvis Insights */}
      <JarvisInsights protocol={protocol} />

      {/* Feedback Modal */}
      <FeedbackModal
        isOpen={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
        protocol={protocol}
        currentUser={currentUser}
      />

      {/* Collaboration Section */}
      {showCollaboration && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 grid md:grid-cols-2 gap-6"
        >
          <ProtocolComments
            protocolId={protocol.id}
            protocolTitle={protocol.title}
            currentUser={currentUser}
            isAdmin={isAdmin}
          />
          <ProtocolSuggestions
            protocolId={protocol.id}
            protocolTitle={protocol.title}
            currentUser={currentUser}
            isAdmin={isAdmin}
          />
        </motion.div>
      )}
    </motion.div>
  );
}