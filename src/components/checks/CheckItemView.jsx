import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Check, X, AlertTriangle, Upload, Camera, FileText } from 'lucide-react';
import { format } from 'date-fns';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { toast } from 'sonner';
import { getUserDisplayName } from '../utils/userUtils';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';

export default function CheckItemView({ item, station, lineItems, todayLogs, currentUser, onBack }) {
  const [notes, setNotes] = useState('');
  const [selectedLineItem, setSelectedLineItem] = useState(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadLabel, setUploadLabel] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  
  const queryClient = useQueryClient();
  const today = format(new Date(), 'yyyy-MM-dd');

  const { data: documents = [] } = useQuery({
    queryKey: ['check-documents', item.id],
    queryFn: () => base44.entities.CheckDocument.filter({ item_id: item.id }),
    staleTime: 2 * 60 * 1000
  });

  const createLogMutation = useMutation({
    mutationFn: (data) => base44.entities.CheckLog.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-logs-cycle']);
      queryClient.invalidateQueries(['check-logs-today']);
      setNotes('');
      toast.success('Check recorded');
    }
  });

  const uploadDocumentMutation = useMutation({
    mutationFn: async ({ file, lineItemId }) => {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      return base44.entities.CheckDocument.create({
        line_item_id: lineItemId,
        item_id: item.id,
        station_id: station.id,
        file_url,
        file_name: file.name,
        label: uploadLabel || file.name,
        uploaded_by: getUserDisplayName(currentUser),
        uploaded_by_email: currentUser.email
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['check-documents']);
      setShowUploadModal(false);
      setUploadLabel('');
      toast.success('Document uploaded');
    }
  });

  const handleCheck = (lineItem, status) => {
    createLogMutation.mutate({
      line_item_id: lineItem.id,
      item_id: item.id,
      station_id: station.id,
      status,
      notes,
      checked_by: getUserDisplayName(currentUser),
      checked_by_email: currentUser.email,
      check_date: today
    });
  };

  const handleFileUpload = async (e, lineItemId) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      await uploadDocumentMutation.mutateAsync({ file, lineItemId });
    } finally {
      setIsUploading(false);
    }
  };

  const getLogForLineItem = (lineItemId) => {
    return todayLogs.find(log => log.line_item_id === lineItemId);
  };

  const lineItemDocs = documents.filter(doc => lineItems.some(li => li.id === doc.line_item_id));

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" size="sm" onClick={onBack} className="border-slate-700/50 text-xs sm:text-sm">
          ← Back
        </Button>
        <div className="text-right">
          <h2 className="text-base sm:text-xl font-bold text-white">{item.name}</h2>
          <p className="text-xs sm:text-sm text-slate-400">Station {station.number}</p>
        </div>
      </div>

      {item.description && (
        <GlassCard className="p-3 sm:p-4">
          <p className="text-sm sm:text-base text-slate-300">{item.description}</p>
        </GlassCard>
      )}

      <GlassCard className="p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold text-white mb-3 sm:mb-4">Checklist Items</h3>
        <div className="space-y-4">
          {lineItems.map(lineItem => {
            const log = getLogForLineItem(lineItem.id);
            const lineItemDocs = documents.filter(doc => doc.line_item_id === lineItem.id);

            return (
              <div key={lineItem.id} className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-3 sm:p-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm sm:text-base text-white font-medium break-words">{lineItem.label}</h4>
                    {log && (
                      <div className="mt-2 flex items-center gap-2 flex-wrap">
                        <span className={`text-xs px-2 py-1 rounded ${
                          log.status === 'pass' ? 'bg-green-500/20 text-green-300' :
                          log.status === 'fail' ? 'bg-red-500/20 text-red-300' :
                          'bg-amber-500/20 text-amber-300'
                        }`}>
                          {log.status.toUpperCase()}
                        </span>
                        <span className="text-xs text-slate-400">
                          by {log.checked_by}
                        </span>
                      </div>
                    )}
                    {log?.notes && (
                      <p className="text-xs text-slate-400 mt-2 break-words">{log.notes}</p>
                    )}
                  </div>
                  
                  {!log && (
                    <div className="flex gap-2 flex-shrink-0">
                      <Button
                        size="sm"
                        onClick={() => handleCheck(lineItem, 'pass')}
                        className="bg-green-600 hover:bg-green-700 h-8 w-8 sm:w-auto sm:px-3 p-0"
                      >
                        <Check className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleCheck(lineItem, 'fail')}
                        className="bg-red-600 hover:bg-red-700 h-8 w-8 sm:w-auto sm:px-3 p-0"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleCheck(lineItem, 'alert')}
                        className="bg-amber-600 hover:bg-amber-700 h-8 w-8 sm:w-auto sm:px-3 p-0"
                      >
                        <AlertTriangle className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 mt-3 flex-wrap">
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    capture="environment"
                    onChange={(e) => handleFileUpload(e, lineItem.id)}
                    className="hidden"
                    id={`camera-${lineItem.id}`}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => document.getElementById(`camera-${lineItem.id}`).click()}
                    disabled={isUploading}
                    className="border-slate-600/50 text-xs h-8 px-2 sm:px-3"
                  >
                    <Camera className="w-3 h-3 sm:mr-1" />
                    <span className="hidden sm:inline">Camera</span>
                  </Button>

                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={(e) => handleFileUpload(e, lineItem.id)}
                    className="hidden"
                    id={`file-${lineItem.id}`}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => document.getElementById(`file-${lineItem.id}`).click()}
                    disabled={isUploading}
                    className="border-slate-600/50 text-xs h-8 px-2 sm:px-3"
                  >
                    <Upload className="w-3 h-3 sm:mr-1" />
                    <span className="hidden sm:inline">Upload</span>
                  </Button>

                  {lineItemDocs.length > 0 && (
                    <span className="text-xs text-slate-400">
                      {lineItemDocs.length} file{lineItemDocs.length > 1 ? 's' : ''}
                    </span>
                  )}
                </div>

                {lineItemDocs.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {lineItemDocs.map(doc => (
                      <a
                        key={doc.id}
                        href={doc.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-xs text-blue-400 hover:text-blue-300 break-all"
                      >
                        <FileText className="w-3 h-3 flex-shrink-0" />
                        <span className="line-clamp-1">{doc.label || doc.file_name}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {!lineItems.some(li => !getLogForLineItem(li.id)) && (
          <div className="mt-4">
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional notes (optional)"
              className="bg-slate-700 border-slate-600 text-white min-h-[80px]"
            />
          </div>
        )}
      </GlassCard>
    </div>
  );
}