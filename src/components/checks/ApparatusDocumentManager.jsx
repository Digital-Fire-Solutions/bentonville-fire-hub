import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useApparatusData } from '../hooks/useApparatusData';
import { FileText, Upload, Calendar, DollarSign, Tag, Trash2, Download } from 'lucide-react';
import { format } from 'date-fns';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { toast } from 'sonner';

export default function ApparatusDocumentManager({ stations, currentUser }) {
  const [selectedStation, setSelectedStation] = useState('');
  const [selectedItem, setSelectedItem] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [documentLabel, setDocumentLabel] = useState('');
  const [documentType, setDocumentType] = useState('invoice');
  const [documentAmount, setDocumentAmount] = useState('');

  const queryClient = useQueryClient();

  const { categories } = useApparatusData();

  const { data: items = [] } = useQuery({
    queryKey: ['check-items-apparatus', categories],
    queryFn: async () => {
      const apparatusCategories = categories.filter(c => c.name === 'Apparatus');
      if (apparatusCategories.length === 0) return [];
      const categoryIds = apparatusCategories.map(c => c.id);
      const allItems = await base44.entities.CheckItem.filter({ is_active: true });
      return allItems.filter(item => categoryIds.includes(item.category_id));
    },
    enabled: categories.length > 0
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['check-documents', selectedItem],
    queryFn: () => base44.entities.CheckDocument.filter({ item_id: selectedItem }, '-created_date'),
    enabled: !!selectedItem
  });

  const uploadDocumentMutation = useMutation({
    mutationFn: async ({ file, label, type, amount }) => {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      return base44.entities.CheckDocument.create({
        item_id: selectedItem,
        station_id: selectedStation,
        file_url,
        file_name: file.name,
        label: label || `${type} - ${file.name}`,
        document_type: type,
        amount: amount ? parseFloat(amount) : null,
        uploaded_by: currentUser.full_name,
        uploaded_by_email: currentUser.email
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['check-documents']);
      setDocumentLabel('');
      setDocumentAmount('');
      setUploading(false);
      toast.success('Document uploaded');
    }
  });

  const deleteDocumentMutation = useMutation({
    mutationFn: (id) => base44.entities.CheckDocument.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-documents']);
      toast.success('Document deleted');
    }
  });

  const handleDrop = async (e) => {
    e.preventDefault();
    setDragOver(false);
    
    if (!selectedItem) {
      toast.error('Please select an apparatus first');
      return;
    }

    const files = Array.from(e.dataTransfer.files).filter(f => 
      f.type === 'application/pdf' || f.type.startsWith('image/')
    );

    if (files.length === 0) {
      toast.error('Only PDF and image files are supported');
      return;
    }

    setUploading(true);
    for (const file of files) {
      await uploadDocumentMutation.mutateAsync({
        file,
        label: documentLabel,
        type: documentType,
        amount: documentAmount
      });
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const stationItems = selectedStation ? items.filter(i => i.station_id === selectedStation) : [];

  const totalAmount = documents
    .filter(d => d.amount)
    .reduce((sum, d) => sum + d.amount, 0);

  return (
    <div className="space-y-6">
      <GlassCard className="p-6">
        <h2 className="text-2xl font-bold text-white mb-4 flex items-center gap-2">
          <FileText className="w-7 h-7 text-blue-400" />
          Receipt & Invoice Tracking
        </h2>
        
        <div className="grid md:grid-cols-2 gap-4 mb-4">
          <div>
            <Label className="text-slate-300">Station</Label>
            <Select value={selectedStation} onValueChange={setSelectedStation}>
              <SelectTrigger className="bg-slate-700 border-slate-600 text-white mt-1">
                <SelectValue placeholder="Select station..." />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                {stations.map(s => (
                  <SelectItem key={s.id} value={s.id} className="text-white">Station {s.number}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div>
            <Label className="text-slate-300">Apparatus</Label>
            <Select value={selectedItem} onValueChange={setSelectedItem} disabled={!selectedStation}>
              <SelectTrigger className="bg-slate-700 border-slate-600 text-white mt-1">
                <SelectValue placeholder="Select apparatus..." />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                {stationItems.map(i => (
                  <SelectItem key={i.id} value={i.id} className="text-white">{i.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {selectedItem && (
          <>
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-all ${
                dragOver 
                  ? 'border-blue-500 bg-blue-500/20' 
                  : 'border-slate-600 bg-slate-800/30 hover:border-slate-500'
              }`}
            >
              {uploading ? (
                <div className="flex items-center justify-center gap-3">
                  <div className="w-6 h-6 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                  <span className="text-white">Uploading...</span>
                </div>
              ) : (
                <>
                  <Upload className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                  <p className="text-white font-medium">Drop files here to upload</p>
                  <p className="text-slate-400 text-sm mt-1">Supports PDF and images</p>
                </>
              )}
            </div>

            <div className="grid md:grid-cols-3 gap-3 mt-3">
              <div>
                <Label className="text-slate-300 text-xs">Document Type</Label>
                <Select value={documentType} onValueChange={setDocumentType}>
                  <SelectTrigger className="bg-slate-700 border-slate-600 text-white mt-1 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="invoice" className="text-white">Invoice</SelectItem>
                    <SelectItem value="receipt" className="text-white">Receipt</SelectItem>
                    <SelectItem value="maintenance" className="text-white">Maintenance</SelectItem>
                    <SelectItem value="inspection" className="text-white">Inspection</SelectItem>
                    <SelectItem value="other" className="text-white">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Label (optional)</Label>
                <Input
                  value={documentLabel}
                  onChange={(e) => setDocumentLabel(e.target.value)}
                  placeholder="e.g., Oil Change"
                  className="bg-slate-800/50 border-slate-700/50 mt-1 h-9 text-sm"
                />
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Amount (optional)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={documentAmount}
                  onChange={(e) => setDocumentAmount(e.target.value)}
                  placeholder="0.00"
                  className="bg-slate-800/50 border-slate-700/50 mt-1 h-9 text-sm"
                />
              </div>
            </div>
          </>
        )}
      </GlassCard>

      {selectedItem && documents.length > 0 && (
        <GlassCard className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-white">Documents ({documents.length})</h3>
            {totalAmount > 0 && (
              <div className="flex items-center gap-2 text-green-400">
                <DollarSign className="w-5 h-5" />
                <span className="font-bold">${totalAmount.toFixed(2)}</span>
              </div>
            )}
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {documents.map(doc => (
              <div key={doc.id} className="p-4 bg-slate-700/30 border border-slate-600/50 rounded-lg hover:bg-slate-700/50 transition-all">
                <div className="flex items-start justify-between mb-2">
                  <FileText className="w-6 h-6 text-blue-400 flex-shrink-0" />
                  <button
                    onClick={() => {
                      if (confirm('Delete this document?')) {
                        deleteDocumentMutation.mutate(doc.id);
                      }
                    }}
                    className="text-slate-500 hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                
                <h4 className="font-medium text-white text-sm mb-1">{doc.label}</h4>
                
                <div className="space-y-1 text-xs text-slate-400 mb-3">
                  {doc.document_type && (
                    <div className="flex items-center gap-1">
                      <Tag className="w-3 h-3" />
                      {doc.document_type}
                    </div>
                  )}
                  {doc.amount && (
                    <div className="flex items-center gap-1 text-green-400">
                      <DollarSign className="w-3 h-3" />
                      ${doc.amount.toFixed(2)}
                    </div>
                  )}
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {format(new Date(doc.created_date), 'MMM d, yyyy')}
                  </div>
                  <div className="truncate">by {doc.uploaded_by}</div>
                </div>

                <a
                  href={doc.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded-lg transition-colors"
                >
                  <Download className="w-3 h-3" />
                  View/Download
                </a>
              </div>
            ))}
          </div>
        </GlassCard>
      )}
    </div>
  );
}