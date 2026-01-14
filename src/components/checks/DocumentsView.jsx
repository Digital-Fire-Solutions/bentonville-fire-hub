import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { FileText, Download, Calendar, User } from 'lucide-react';
import { format } from 'date-fns';
import GlassCard from '../ui/GlassCard';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Input } from '../ui/input';

export default function DocumentsView({ stations }) {
  const [selectedStation, setSelectedStation] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const { data: checkDocuments = [] } = useQuery({
    queryKey: ['check-documents-all'],
    queryFn: () => base44.entities.CheckDocument.list('-created_date', 500),
    staleTime: 2 * 60 * 1000
  });

  const { data: resourceDocuments = [] } = useQuery({
    queryKey: ['resource-documents-all'],
    queryFn: () => base44.entities.ResourceDocument.list('-created_date', 500),
    staleTime: 2 * 60 * 1000
  });

  const { data: items = [] } = useQuery({
    queryKey: ['check-items-all'],
    queryFn: () => base44.entities.CheckItem.list(),
    staleTime: 5 * 60 * 1000
  });

  const allDocuments = [
    ...checkDocuments.map(doc => ({
      ...doc,
      type: 'check',
      item: items.find(i => i.id === doc.item_id)
    })),
    ...resourceDocuments.map(doc => ({
      ...doc,
      type: 'resource',
      item: items.find(i => i.id === doc.item_id)
    }))
  ].sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

  const filteredDocuments = allDocuments.filter(doc => {
    const matchesStation = selectedStation === 'all' || doc.station_id === selectedStation;
    const matchesSearch = !searchTerm || 
      doc.label?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.file_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.item?.name?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStation && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <GlassCard className="p-4">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-slate-400 mb-2 block">Filter by Station</label>
            <Select value={selectedStation} onValueChange={setSelectedStation}>
              <SelectTrigger className="bg-slate-800/50 border-slate-700/50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-slate-700">
                <SelectItem value="all">All Stations</SelectItem>
                {stations.map(station => (
                  <SelectItem key={station.id} value={station.id}>
                    Station {station.number}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-sm text-slate-400 mb-2 block">Search Documents</label>
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by name or label..."
              className="bg-slate-800/50 border-slate-700/50"
            />
          </div>
        </div>
      </GlassCard>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredDocuments.length === 0 ? (
          <div className="col-span-full">
            <GlassCard className="p-12 text-center">
              <FileText className="w-16 h-16 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400">No documents found</p>
            </GlassCard>
          </div>
        ) : (
          filteredDocuments.map(doc => {
            const station = stations.find(s => s.id === doc.station_id);
            
            return (
              <GlassCard key={doc.id} className="p-4 hover:scale-105 transition-transform">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-5 h-5 text-blue-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-white truncate">
                      {doc.label || doc.file_name}
                    </h4>
                    <p className="text-xs text-slate-400 mt-1">
                      {doc.item?.name} • Station {station?.number}
                    </p>
                    <div className="flex items-center gap-2 mt-2 text-xs text-slate-500">
                      <Calendar className="w-3 h-3" />
                      {format(new Date(doc.created_date), 'MMM d, yyyy')}
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                      <User className="w-3 h-3" />
                      {doc.uploaded_by}
                    </div>
                  </div>
                </div>
                <a
                  href={doc.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 w-full flex items-center justify-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg transition-colors"
                >
                  <Download className="w-4 h-4" />
                  View/Download
                </a>
              </GlassCard>
            );
          })
        )}
      </div>

      {filteredDocuments.length > 0 && (
        <div className="text-center text-sm text-slate-400">
          Showing {filteredDocuments.length} document{filteredDocuments.length !== 1 ? 's' : ''}
        </div>
      )}
    </div>
  );
}