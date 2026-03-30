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
  const [offlineSrc, setOfflineSrc] = useState(null);

  useEffect(() => {
    // Cache-first: use local copy whenever available for instant loads
    // Sync keeps the cache fresh, so stale content is not a concern
    if (isOffline) {
      getOfflineProtocol(protocol.id).then(data => {
        if (data?.offlineContent) setOfflineSrc(data.offlineContent);
        else setOfflineSrc(null);
      }).catch(() => setOfflineSrc(null));
    } else {
      setOfflineSrc(null);
    }
  }, [protocol.id, isOffline]);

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
  const [viewMode, setViewMode] = useState('inline'); // 'inline' | 'gdocs'
  const [isLoading, setIsLoading] = useState(true);
  const loadTimerRef = useRef(null);

  useEffect(() => {
    setViewMode('inline');
    setIsLoading(true);
    // Auto-switch to Google Docs viewer if inline doesn't load in 8 seconds
    loadTimerRef.current = setTimeout(() => {
      setViewMode('gdocs');
      setIsLoading(true);
    }, 8000);
    return () => clearTimeout(loadTimerRef.current);
  }, [protocol.id]);

  const handleLoaded = () => {
    clearTimeout(loadTimerRef.current);
    setIsLoading(false);
  };

  const handleDownload = () => {
    window.open(protocol.file_url, '_blank');
  };

  const handleRefresh = () => {
    setViewMode('inline');
    setIsLoading(true);
    loadTimerRef.current = setTimeout(() => {
      setViewMode('gdocs');
    }, 8000);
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

      {/* Primary Action - always visible */}
      <div className="flex gap-2 mb-3">
        <button
          onClick={() => window.open(protocol.file_url, '_blank')}
          className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-colors text-sm"
        >
          <ExternalLink className="w-4 h-4" />
          Open PDF
        </button>
        <button
          onClick={handleDownload}
          className="flex items-center justify-center gap-2 py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-semibold rounded-xl transition-colors text-sm"
        >
          <Download className="w-4 h-4" />
          Download
        </button>
      </div>

      {/* PDF Viewer - inline attempt */}
      <div 
        className="w-full bg-slate-900/80 rounded-xl border border-slate-700/50 overflow-hidden relative"
        style={{ height: 'calc(100vh - 320px)', minHeight: '400px' }}
      >
        {(!isOnline && isOffline) ? (
          <OfflinePDFViewer protocolId={protocol.id} />
        ) : (
          <>
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 z-10 pointer-events-none">
                <div className="flex flex-col items-center gap-3">
                  <div className="w-8 h-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                  <p className="text-slate-400 text-sm">{viewMode === 'gdocs' ? 'Trying alternate viewer...' : 'Loading PDF...'}</p>
                </div>
              </div>
            )}
            <iframe
              key={`${protocol.id}-${viewMode}-${!!offlineSrc}`}
              src={offlineSrc || (viewMode === 'gdocs'
                ? `https://docs.google.com/viewer?url=${encodeURIComponent(protocol.file_url)}&embedded=true`
                : protocol.file_url)
              }
              className="w-full h-full rounded-xl border-0"
              title={protocol.title}
              onLoad={handleLoaded}
              allow="fullscreen"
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