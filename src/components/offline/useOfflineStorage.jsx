import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';

const DB_NAME = 'BFDOfflineDB';
const DB_VERSION = 1;
const STORE_NAME = 'checklistQueue';

export function useOfflineStorage() {
  const [db, setDb] = useState(null);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const openDB = () => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        console.error('Failed to open IndexedDB');
      };

      request.onsuccess = (event) => {
        const database = event.target.result;
        setDb(database);
        updatePendingCount(database);
      };

      request.onupgradeneeded = (event) => {
        const database = event.target.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          const objectStore = database.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
          objectStore.createIndex('timestamp', 'timestamp', { unique: false });
          objectStore.createIndex('type', 'type', { unique: false });
        }
      };
    };

    openDB();
  }, []);

  const updatePendingCount = useCallback((database) => {
    if (!database) return;
    const transaction = database.transaction([STORE_NAME], 'readonly');
    const objectStore = transaction.objectStore(STORE_NAME);
    const countRequest = objectStore.count();
    countRequest.onsuccess = () => setPendingCount(countRequest.result);
  }, []);

  const saveToQueue = useCallback(async (type, data) => {
    if (!db) return null;

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const objectStore = transaction.objectStore(STORE_NAME);
      const request = objectStore.add({
        type,
        data,
        timestamp: new Date().toISOString()
      });

      request.onsuccess = () => {
        updatePendingCount(db);
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
    });
  }, [db, updatePendingCount]);

  const getQueuedItems = useCallback(async () => {
    if (!db) return [];

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const objectStore = transaction.objectStore(STORE_NAME);
      const request = objectStore.getAll();

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }, [db]);

  const removeFromQueue = useCallback(async (id) => {
    if (!db) return;

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const objectStore = transaction.objectStore(STORE_NAME);
      const request = objectStore.delete(id);

      request.onsuccess = () => {
        updatePendingCount(db);
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }, [db, updatePendingCount]);

  const clearQueue = useCallback(async () => {
    if (!db) return;

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const objectStore = transaction.objectStore(STORE_NAME);
      const request = objectStore.clear();

      request.onsuccess = () => {
        updatePendingCount(db);
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }, [db, updatePendingCount]);

  return {
    saveToQueue,
    getQueuedItems,
    removeFromQueue,
    clearQueue,
    pendingCount,
    isReady: !!db
  };
}