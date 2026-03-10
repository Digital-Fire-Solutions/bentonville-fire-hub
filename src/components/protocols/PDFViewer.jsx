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

  // Auto-hide loader after reasonable time
  useEffect(() => {
    if (isLoading) {
      timeoutRef.current = setTimeout(() => {
        setIsLoading(false);
      }, 2000); // Hide loader after 2 seconds max
    }
    
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [isLoading]);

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

      {/* PDF Embed */}
      <div className="w-full bg-slate-800/50 rounded-xl border border-slate-700/50 overflow-hidden relative" style={{ height: 'calc(100vh - 280px)' }}>
        {!isOnline && isOffline ? (
          <OfflinePDFViewer protocolId={protocol.id} />
        ) : (
          <>
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-800/80 z-10">
                <div className="text-center">
                  <RefreshCw className="w-8 h-8 text-slate-400 animate-spin mx-auto mb-2" />
                  <p className="text-slate-400 text-sm">Loading protocol...</p>
                </div>
              </div>
            )}
            {loadError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-800/80 z-10 p-6">
                <div className="text-center max-w-md">
                  <FileText className="w-12 h-12 text-red-400 mx-auto mb-3" />
                  <p className="text-white font-medium mb-2">Failed to load PDF</p>
                  <p className="text-slate-400 text-sm mb-4">The protocol couldn't be displayed in the viewer.</p>
                  <div className="flex gap-2 justify-center">
                    <Button onClick={handleRefresh} variant="outline" size="sm">
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Retry
                    </Button>
                    <Button onClick={handleDownload} size="sm" className="bg-blue-600 hover:bg-blue-700">
                      <Download className="w-4 h-4 mr-2" />
                      Download PDF
                    </Button>
                  </div>
                </div>
              </div>
            )}
            <embed
              key={iframeKey}
              src={`${protocol.file_url}#page=${initialPage || 1}&toolbar=1&navpanes=1&scrollbar=1&view=FitH`}
              type="application/pdf"
              className="w-full h-full"
              title={protocol.title}
              onLoad={handleIframeLoad}
              onError={() => {
                setIsLoading(false);
                setLoadError(true);
              }}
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