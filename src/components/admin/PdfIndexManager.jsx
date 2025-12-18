import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { FileText, Loader2, CheckCircle, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';
import GlassCard from '../ui/GlassCard';

export default function PdfIndexManager() {
  const [indexingStatus, setIndexingStatus] = useState({});
  const [isIndexing, setIsIndexing] = useState(false);
  const queryClient = useQueryClient();

  const { data: protocols = [] } = useQuery({
    queryKey: ['all-protocols-for-indexing'],
    queryFn: () => base44.entities.Protocol.list()
  });

  const { data: indexedPages = [] } = useQuery({
    queryKey: ['indexed-pages'],
    queryFn: () => base44.entities.ProtocolPageIndex.list()
  });

  const indexedProtocolIds = [...new Set(indexedPages.map(page => page.protocol_id))];

  const unindexedProtocols = protocols.filter(p => !indexedProtocolIds.includes(p.id));
  const indexedProtocols = protocols.filter(p => indexedProtocolIds.includes(p.id));

  const indexMutation = useMutation({
    mutationFn: async (protocol) => {
      const response = await base44.functions.invoke('indexPdfPages', {
        protocol_id: protocol.id,
        pdf_url: protocol.file_url
      });
      return response.data;
    }
  });

  const indexAllUnindexed = async () => {
    setIsIndexing(true);
    const results = {};

    for (const protocol of unindexedProtocols) {
      setIndexingStatus(prev => ({ ...prev, [protocol.id]: 'indexing' }));
      
      try {
        await indexMutation.mutateAsync(protocol);
        results[protocol.id] = 'success';
        setIndexingStatus(prev => ({ ...prev, [protocol.id]: 'success' }));
      } catch (error) {
        results[protocol.id] = 'error';
        setIndexingStatus(prev => ({ ...prev, [protocol.id]: 'error' }));
      }
    }

    queryClient.invalidateQueries(['indexed-pages']);
    setIsIndexing(false);
  };

  const indexSingle = async (protocol) => {
    setIndexingStatus(prev => ({ ...prev, [protocol.id]: 'indexing' }));
    
    try {
      await indexMutation.mutateAsync(protocol);
      setIndexingStatus(prev => ({ ...prev, [protocol.id]: 'success' }));
      queryClient.invalidateQueries(['indexed-pages']);
    } catch (error) {
      setIndexingStatus(prev => ({ ...prev, [protocol.id]: 'error' }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">PDF Indexing</h3>
          <p className="text-sm text-slate-400 mt-1">
            Index protocol PDFs for keyword search • {indexedProtocols.length} indexed, {unindexedProtocols.length} pending
          </p>
        </div>
        <Button
          onClick={indexAllUnindexed}
          disabled={isIndexing || unindexedProtocols.length === 0}
          className="bg-blue-600 hover:bg-blue-700"
        >
          {isIndexing ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Indexing...
            </>
          ) : (
            `Index All (${unindexedProtocols.length})`
          )}
        </Button>
      </div>

      {unindexedProtocols.length > 0 && (
        <GlassCard>
          <h4 className="text-sm font-semibold text-slate-300 mb-3">Unindexed Protocols</h4>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {unindexedProtocols.map((protocol) => (
              <motion.div
                key={protocol.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg border border-slate-700/50"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <FileText className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-white truncate">{protocol.title}</p>
                    <p className="text-xs text-slate-500">{protocol.section}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  {indexingStatus[protocol.id] === 'indexing' && (
                    <div className="flex items-center gap-2 text-blue-400">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-xs">Indexing...</span>
                    </div>
                  )}
                  {indexingStatus[protocol.id] === 'success' && (
                    <div className="flex items-center gap-2 text-green-400">
                      <CheckCircle className="w-4 h-4" />
                      <span className="text-xs">Done</span>
                    </div>
                  )}
                  {indexingStatus[protocol.id] === 'error' && (
                    <div className="flex items-center gap-2 text-red-400">
                      <AlertTriangle className="w-4 h-4" />
                      <span className="text-xs">Failed</span>
                    </div>
                  )}
                  {!indexingStatus[protocol.id] && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => indexSingle(protocol)}
                      className="text-xs"
                    >
                      Index
                    </Button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </GlassCard>
      )}

      {indexedProtocols.length > 0 && (
        <GlassCard>
          <h4 className="text-sm font-semibold text-green-400 mb-3 flex items-center gap-2">
            <CheckCircle className="w-4 h-4" />
            Indexed Protocols ({indexedProtocols.length})
          </h4>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {indexedProtocols.map((protocol) => (
              <div
                key={protocol.id}
                className="flex items-center gap-3 p-2 bg-green-900/10 rounded-lg border border-green-700/20"
              >
                <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-white truncate">{protocol.title}</p>
                  <p className="text-xs text-slate-500">{protocol.section}</p>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      )}
    </div>
  );
}