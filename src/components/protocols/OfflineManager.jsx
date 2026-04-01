import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { 
  Download, Wifi, WifiOff, Check, Trash2, RefreshCw, 
  Loader2, HardDrive, AlertCircle, X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';

const OFFLINE_STORAGE_KEY = 'bfd_offline_protocols';
const OFFLINE_INDEX_KEY = 'bfd_offline_index';
const OFFLINE_SYNC_KEY = 'bfd_offline_last_sync';
const DB_NAME = 'bfd_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'protocols';

// IndexedDB helper functions for larger file storage
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
  });
}

async function saveToIndexedDB(id, data) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put({ id, data });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

async function getFromIndexedDB(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result?.data);
  });
}

async function deleteFromIndexedDB(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

async function clearIndexedDB() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.clear();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

async function getIndexedDBSize() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      let totalSize = 0;
      request.result.forEach(item => {
        totalSize += new Blob([JSON.stringify(item)]).size;
      });
      resolve(totalSize);
    };
  });
}

export function useOfflineProtocols() {
  const [offlineProtocols, setOfflineProtocols] = useState({});
  const [offlineIndex, setOfflineIndex] = useState([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [lastSync, setLastSync] = useState(null);

  useEffect(() => {
    // Load index from localStorage (metadata only)
    const storedIndex = localStorage.getItem(OFFLINE_INDEX_KEY);
    const storedSync = localStorage.getItem(OFFLINE_SYNC_KEY);
    
    if (storedIndex) setOfflineIndex(JSON.parse(storedIndex));
    if (storedSync) setLastSync(new Date(storedSync));

    // Online/offline listeners
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    // Cross-instance sync via storage events
    const handleStorage = (e) => {
      if (e.key === OFFLINE_INDEX_KEY) {
        setOfflineIndex(e.newValue ? JSON.parse(e.newValue) : []);
      }
      if (e.key === OFFLINE_SYNC_KEY) {
        setLastSync(e.newValue ? new Date(e.newValue) : null);
      }
    };
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('storage', handleStorage);
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const saveProtocolOffline = async (protocol, indexData = null) => {
    try {
      // Fetch PDF as blob and convert to base64
      const response = await fetch(protocol.file_url, { mode: 'cors', credentials: 'omit' });
      const blob = await response.blob();
      const base64 = await blobToBase64(blob);
      
      const offlineData = {
        ...protocol,
        offlineContent: base64,
        contentType: blob.type,
        downloadedAt: new Date().toISOString(),
        indexData: indexData
      };

      // Save to IndexedDB for larger storage capacity
      await saveToIndexedDB(protocol.id, offlineData);
      
      const updated = { ...offlineProtocols, [protocol.id]: offlineData };
      setOfflineProtocols(updated);

      // Update index in localStorage (small metadata only)
      const newIndex = [...offlineIndex.filter(p => p.id !== protocol.id), {
        id: protocol.id,
        title: protocol.title,
        section: protocol.section,
        subcategory: protocol.subcategory,
        type: protocol.type,
        downloadedAt: offlineData.downloadedAt
      }];
      setOfflineIndex(newIndex);
      localStorage.setItem(OFFLINE_INDEX_KEY, JSON.stringify(newIndex));

      return true;
    } catch (error) {
      console.error('Failed to save protocol offline:', error);
      return false;
    }
  };

  const removeProtocolOffline = async (protocolId) => {
    // Remove from IndexedDB
    await deleteFromIndexedDB(protocolId);
    
    const updated = { ...offlineProtocols };
    delete updated[protocolId];
    setOfflineProtocols(updated);

    const newIndex = offlineIndex.filter(p => p.id !== protocolId);
    setOfflineIndex(newIndex);
    localStorage.setItem(OFFLINE_INDEX_KEY, JSON.stringify(newIndex));
  };

  const isProtocolOffline = (protocolId) => {
    // Use the index (persisted in localStorage) as source of truth — survives page refresh
    return offlineIndex.some(p => p.id === protocolId);
  };

  const getOfflineProtocol = async (protocolId) => {
    // Try memory first, then IndexedDB
    if (offlineProtocols[protocolId]) {
      return offlineProtocols[protocolId];
    }
    return await getFromIndexedDB(protocolId);
  };

  const syncOfflineProtocols = async () => {
    if (!isOnline) return { updated: 0, failed: 0, removed: 0 };
    
    let updated = 0;
    let failed = 0;
    let removed = 0;

    for (const protocol of offlineIndex) {
      try {
        const serverProtocols = await base44.entities.Protocol.filter({ id: protocol.id });
        
        if (serverProtocols.length === 0) {
          // Protocol was deleted on server — remove from local cache
          await removeProtocolOffline(protocol.id);
          removed++;
          continue;
        }

        const serverProtocol = serverProtocols[0];
        const offlineVersion = await getFromIndexedDB(protocol.id);
        
        if (offlineVersion && new Date(serverProtocol.updated_date) > new Date(offlineVersion.downloadedAt)) {
          let indexData = null;
          try {
            const indexResults = await base44.entities.ProtocolSearchIndex.filter({ protocol_id: protocol.id });
            if (indexResults.length > 0) indexData = indexResults[0];
          } catch (e) {}
          
          await saveProtocolOffline(serverProtocol, indexData);
          updated++;
        }
      } catch (error) {
        console.error(`Failed to sync ${protocol.title}:`, error);
        failed++;
      }
    }

    const syncTime = new Date().toISOString();
    localStorage.setItem(OFFLINE_SYNC_KEY, syncTime);
    setLastSync(new Date(syncTime));

    return { updated, failed, removed };
  };

  const [storageSize, setStorageSize] = useState('0 Bytes');
  
  useEffect(() => {
    const updateSize = async () => {
      try {
        const size = await getIndexedDBSize();
        setStorageSize(formatBytes(size));
      } catch (e) {
        setStorageSize('Unknown');
      }
    };
    updateSize();
  }, [offlineIndex]);

  const getOfflineStorageSize = () => {
    return storageSize;
  };

  const clearAllOffline = async () => {
    await clearIndexedDB();
    setOfflineProtocols({});
    setOfflineIndex([]);
    localStorage.removeItem(OFFLINE_INDEX_KEY);
  };

  const downloadAllProtocols = async (protocolType, onProgress) => {
    if (!isOnline) return { downloaded: 0, failed: 0, total: 0 };
    
    let downloaded = 0;
    let failed = 0;
    let skipped = 0;

    const protocols = await base44.entities.Protocol.filter({ type: protocolType });
    const total = protocols.length;
    
    // Use index as source of truth for what's already cached
    const currentIndexStored = localStorage.getItem(OFFLINE_INDEX_KEY);
    let currentIndex = currentIndexStored ? JSON.parse(currentIndexStored) : [];
    const cachedIds = new Set(currentIndex.map(p => p.id));
    
    for (let i = 0; i < protocols.length; i++) {
      const protocol = protocols[i];
      
      // Skip if already downloaded
      if (cachedIds.has(protocol.id)) {
        skipped++;
        continue;
      }
      
      try {
        const response = await fetch(protocol.file_url, { mode: 'cors', credentials: 'omit' });
        if (!response.ok) throw new Error('Failed to fetch');
        
        const blob = await response.blob();
        const base64 = await blobToBase64(blob);
        
        const offlineData = {
          ...protocol,
          offlineContent: base64,
          contentType: blob.type,
          downloadedAt: new Date().toISOString(),
          indexData: null
        };

        await saveToIndexedDB(protocol.id, offlineData);
        
        currentIndex = currentIndex.filter(p => p.id !== protocol.id);
        currentIndex.push({
          id: protocol.id,
          title: protocol.title,
          section: protocol.section,
          subcategory: protocol.subcategory,
          type: protocol.type,
          downloadedAt: offlineData.downloadedAt
        });
        localStorage.setItem(OFFLINE_INDEX_KEY, JSON.stringify(currentIndex));
        
        downloaded++;
        if (onProgress) onProgress({ downloaded, total: total - skipped, current: protocol.title });
        // Small delay between downloads to avoid memory pressure on mobile
        await new Promise(r => setTimeout(r, 300));
      } catch (error) {
        console.error(`Failed to download ${protocol.title}:`, error);
        failed++;
      }
    }

    setOfflineIndex(currentIndex);
    return { downloaded, failed, total, skipped };
  };

  return {
    offlineProtocols,
    offlineIndex,
    isOnline,
    lastSync,
    saveProtocolOffline,
    removeProtocolOffline,
    isProtocolOffline,
    getOfflineProtocol,
    syncOfflineProtocols,
    getOfflineStorageSize,
    clearAllOffline,
    downloadAllProtocols
  };
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Download button for individual protocols
export function OfflineDownloadButton({ protocol, size = 'sm' }) {
  const { isProtocolOffline, saveProtocolOffline, removeProtocolOffline, isOnline } = useOfflineProtocols();
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  const isOffline = isProtocolOffline(protocol.id);

  const handleToggle = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (isOffline) {
      removeProtocolOffline(protocol.id);
    } else {
      if (!isOnline) return;
      setIsDownloading(true);
      setDownloadError(false);
      
      // Try to get index data
      let indexData = null;
      try {
        const indexResults = await base44.entities.ProtocolSearchIndex.filter({ protocol_id: protocol.id });
        if (indexResults.length > 0) indexData = indexResults[0];
      } catch (e) {}
      
      const success = await saveProtocolOffline(protocol, indexData);
      setIsDownloading(false);
      if (!success) setDownloadError(true);
    }
  };

  const iconSize = size === 'lg' ? 'w-5 h-5' : 'w-4 h-4';
  const buttonSize = size === 'lg' ? 'p-2' : 'p-1.5';

  return (
    <button
      onClick={handleToggle}
      disabled={isDownloading || (!isOnline && !isOffline)}
      className={`${buttonSize} rounded-lg transition-colors ${
        isOffline 
          ? 'bg-green-600/20 text-green-400 hover:bg-red-600/20 hover:text-red-400' 
          : 'bg-slate-700/50 text-slate-400 hover:bg-slate-700 hover:text-white'
      } ${(!isOnline && !isOffline) ? 'opacity-50 cursor-not-allowed' : ''}`}
      title={isOffline ? 'Remove from offline' : 'Download for offline'}
    >
      {isDownloading ? (
        <Loader2 className={`${iconSize} animate-spin`} />
      ) : downloadError ? (
        <AlertCircle className={iconSize} />
      ) : isOffline ? (
        <Check className={iconSize} />
      ) : (
        <Download className={iconSize} />
      )}
    </button>
  );
}

// Offline status banner
export function OfflineStatusBanner() {
  const { isOnline, offlineIndex, lastSync, syncOfflineProtocols, getOfflineStorageSize } = useOfflineProtocols();
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);
  const [showBanner, setShowBanner] = useState(true);

  useEffect(() => {
    // Auto-sync when coming back online
    if (isOnline && offlineIndex.length > 0) {
      handleSync();
    }
  }, [isOnline]);

  const handleSync = async () => {
    setIsSyncing(true);
    setSyncResult(null);
    const result = await syncOfflineProtocols();
    setSyncResult(result);
    setIsSyncing(false);
    
    // Clear result after 3 seconds
    setTimeout(() => setSyncResult(null), 3000);
  };

  if (isOnline && offlineIndex.length === 0) return null;

  return (
    <AnimatePresence>
      {showBanner && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className={`rounded-xl p-3 mb-4 ${
            isOnline 
              ? 'bg-slate-800/50 border border-slate-700/50' 
              : 'bg-amber-600/20 border border-amber-500/30'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {isOnline ? (
                <Wifi className="w-5 h-5 text-green-400" />
              ) : (
                <WifiOff className="w-5 h-5 text-amber-400" />
              )}
              <div>
                <p className={`text-sm font-medium ${isOnline ? 'text-white' : 'text-amber-200'}`}>
                  {isOnline ? 'Online' : 'Offline Mode'}
                </p>
                <p className="text-xs text-slate-400">
                  {offlineIndex.length} protocols available offline • {getOfflineStorageSize()}
                  {lastSync && ` • Synced ${format(lastSync, 'MMM d, h:mm a')}`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {syncResult && (
                <span className="text-xs text-green-400">
                  {syncResult.updated} updated{syncResult.removed > 0 ? `, ${syncResult.removed} removed` : ''}
                </span>
              )}
              {isOnline && offlineIndex.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleSync}
                  disabled={isSyncing}
                  className="h-8 px-3 text-slate-300 hover:text-white"
                >
                  {isSyncing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                </Button>
              )}
              <button
                onClick={() => setShowBanner(false)}
                className="p-1 hover:bg-slate-700 rounded transition-colors"
              >
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Offline protocols manager panel
export default function OfflineManager({ isOpen, onClose, protocolType = 'EMS' }) {
  const { 
    offlineIndex, 
    isOnline, 
    lastSync, 
    syncOfflineProtocols, 
    removeProtocolOffline,
    getOfflineStorageSize,
    clearAllOffline,
    downloadAllProtocols
  } = useOfflineProtocols();
  const [isSyncing, setIsSyncing] = useState(false);
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(null);

  const handleSync = async () => {
    setIsSyncing(true);
    await syncOfflineProtocols();
    setIsSyncing(false);
  };

  const handleDownloadAll = async () => {
    setIsDownloadingAll(true);
    setDownloadProgress({ downloaded: 0, total: 0 });
    const result = await downloadAllProtocols(protocolType, (progress) => {
      setDownloadProgress(progress);
    });
    setDownloadProgress(result);
    setIsDownloadingAll(false);
    setTimeout(() => setDownloadProgress(null), 3000);
  };

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-lg max-h-[80vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-600/20 flex items-center justify-center">
              <HardDrive className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Offline Protocols</h2>
              <p className="text-xs text-slate-400">{getOfflineStorageSize()} used</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-700 rounded-lg">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Actions */}
        <div className="p-4 bg-slate-900/50 border-b border-slate-700">
          <div className="flex items-center justify-between">
            {lastSync && (
              <span className="text-slate-500 text-xs">
                Last sync: {format(lastSync, 'MMM d, h:mm a')}
              </span>
            )}
            {!lastSync && <span></span>}
            {isOnline && (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={handleDownloadAll}
                  disabled={isDownloadingAll}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {isDownloadingAll ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <Download className="w-4 h-4 mr-2" />
                  )}
                  Download All
                </Button>
                {offlineIndex.filter(p => p.type === protocolType).length > 0 && (
                  <Button
                    size="sm"
                    onClick={handleSync}
                    disabled={isSyncing}
                    className="bg-cyan-600 hover:bg-cyan-700"
                  >
                    {isSyncing ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <RefreshCw className="w-4 h-4 mr-2" />
                    )}
                    Sync
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Download Progress */}
        {downloadProgress && (
          <div className="px-4 py-2 bg-green-600/20 border-b border-green-500/30">
            <p className="text-green-300 text-sm">
              {isDownloadingAll 
                ? `Downloading... ${downloadProgress.downloaded}${downloadProgress.total ? ` of ${downloadProgress.total}` : ''} ${downloadProgress.current ? `(${downloadProgress.current})` : ''}` 
                : `Downloaded ${downloadProgress.downloaded} new protocols`}
            </p>
          </div>
        )}

        {/* Protocol List */}
        <div className="p-4 overflow-y-auto max-h-[50vh]">
          {offlineIndex.filter(p => p.type === protocolType).length === 0 ? (
            <div className="text-center py-8">
              <Download className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400 text-sm">No protocols downloaded yet</p>
              <p className="text-slate-500 text-xs mt-1">
                Tap the download icon on any protocol to save it for offline use
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {offlineIndex.filter(p => p.type === protocolType).map(protocol => (
                <div 
                  key={protocol.id}
                  className="flex items-center justify-between p-3 bg-slate-700/30 rounded-lg"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm truncate">{protocol.title}</p>
                    <p className="text-slate-500 text-xs">
                      {protocol.section} • Downloaded {format(new Date(protocol.downloadedAt), 'MMM d')}
                    </p>
                  </div>
                  <button
                    onClick={() => removeProtocolOffline(protocol.id)}
                    className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-600/20 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {offlineIndex.length > 0 && (
          <div className="p-4 border-t border-slate-700">
            <Button
              variant="outline"
              size="sm"
              onClick={clearAllOffline}
              className="w-full border-red-600/50 text-red-400 hover:bg-red-600/20"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Clear All Offline Data
            </Button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}