import { useState, useCallback, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';

export function useSyncService(offlineStorage, isOnline) {
  const [isSyncing, setIsSyncing] = useState(false);
  const queryClient = useQueryClient();

  const syncData = useCallback(async () => {
    if (!isOnline || !offlineStorage.isReady) return;

    setIsSyncing(true);
    try {
      const queuedItems = await offlineStorage.getQueuedItems();
      
      if (queuedItems.length === 0) {
        setIsSyncing(false);
        return;
      }

      let successCount = 0;
      let failCount = 0;

      for (const item of queuedItems) {
        try {
          const { type, data } = item;

          if (type === 'checklistRun') {
            await base44.entities.ChecklistRun.create(data);
          } else if (type === 'checklistLog') {
            await base44.entities.ChecklistLog.create(data);
          } else if (type === 'checklistAlert') {
            await base44.entities.ChecklistAlert.create(data);
          }

          await offlineStorage.removeFromQueue(item.id);
          successCount++;
        } catch (error) {
          console.error('Failed to sync item:', item, error);
          failCount++;
        }
      }

      if (successCount > 0) {
        queryClient.invalidateQueries(['checklist-logs']);
        queryClient.invalidateQueries(['checklist-runs']);
        queryClient.invalidateQueries(['checklist-alerts']);
        toast.success(`Synced ${successCount} item${successCount !== 1 ? 's' : ''}`);
      }

      if (failCount > 0) {
        toast.error(`Failed to sync ${failCount} item${failCount !== 1 ? 's' : ''}`);
      }
    } catch (error) {
      console.error('Sync failed:', error);
      toast.error('Sync failed');
    } finally {
      setIsSyncing(false);
    }
  }, [isOnline, offlineStorage, queryClient]);

  // Auto-sync when coming back online
  useEffect(() => {
    if (isOnline && offlineStorage.pendingCount > 0) {
      const timer = setTimeout(() => {
        syncData();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [isOnline, offlineStorage.pendingCount, syncData]);

  return { syncData, isSyncing };
}