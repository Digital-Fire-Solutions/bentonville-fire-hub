import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { FileText, Download, Trash2, ExternalLink, RefreshCw, MoreVertical, MessageSquare, Bell, Flag } from 'lucide-react';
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
import OfflinePDFViewer from './OfflinePDFViewer';
import FeedbackModal from './FeedbackModal';

export default function PDFViewer({ protocol, onDelete, isAdmin, initialPage }) {
  const [showCollaboration, setShowCollaboration] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();
  const { isOnline, isProtocolOffline, getOfflineProtocol } = useOfflineProtocols();
  const isOffline = isProtocolOffline(protocol.id);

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
  const [loadError, setLoadError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const iframeRef = useRef(null);

  // Reset state when protocol changes
  useEffect(() => {
    setLoadError(false);
    setIsLoading(true);
  }, [protocol.id]);

  const handleDownload = () => {
    window.open(protocol.file_url, '_blank');
  };

  const handleRefresh = () => {
    setLoadError(false);
    setIsLoading(true);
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
                onClick={handleRefresh}
                className="text-white hover:bg-slate-700 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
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

      {/* PDF Viewer */}
      <div 
        className="w-full bg-slate-900/80 rounded-b-xl border border-t-0 border-slate-700/50 overflow-hidden relative"
        style={{ height: 'calc(100vh - 260px)' }}
      >
        {!isOnline && isOffline ? (
          <OfflinePDFViewer protocolId={protocol.id} />
        ) : loadError ? (
          <div className="flex flex-col items-center justify-center h-full gap-5 p-8 text-center">
            <FileText className="w-16 h-16 text-slate-600" />
            <div>
              <p className="text-white font-semibold text-lg mb-1">Unable to preview PDF</p>
              <p className="text-slate-400 text-sm">Use one of the options below to view this document</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xs">
              <button
                onClick={() => window.open(protocol.file_url, '_blank')}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                Open PDF
              </button>
              <button
                onClick={handleDownload}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-semibold rounded-xl transition-colors"
              >
                <Download className="w-4 h-4" />
                Download
              </button>
            </div>
          </div>
        ) : (
          <>
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 z-10">
                <div className="flex flex-col items-center gap-3">
                  <div className="w-8 h-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                  <p className="text-slate-400 text-sm">Loading PDF...</p>
                </div>
              </div>
            )}
            <iframe
              key={protocol.id}
              ref={iframeRef}
              src={protocol.file_url}
              className="w-full h-full rounded-b-xl border-0"
              title={protocol.title}
              onLoad={() => setIsLoading(false)}
              onError={() => { setIsLoading(false); setLoadError(true); }}
              style={{ touchAction: 'auto' }}
            />
          </>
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