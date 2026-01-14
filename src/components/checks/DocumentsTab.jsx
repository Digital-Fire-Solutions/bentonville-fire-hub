import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { FileText, Calendar, User, Search, Filter } from 'lucide-react';
import { format } from 'date-fns';
import GlassCard from '../ui/GlassCard';
import { Input } from '../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

export default function DocumentsTab({ stationId }) {
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  const { data: documents = [] } = useQuery({
    queryKey: ['check-documents', stationId],
    queryFn: () => base44.entities.CheckDocument.filter({ station_id: stationId }, '-upload_date')
  });

  const { data: completions = [] } = useQuery({
    queryKey: ['check-completions-docs', stationId],
    queryFn: () => base44.entities.CheckCompletion.filter({ station_id: stationId }, '-completed_date')
  });

  const documentsWithContext = documents.map(doc => {
    const completion = completions.find(c => c.id === doc.completion_id);
    return { ...doc, completion };
  });

  const filtered = documentsWithContext.filter(doc => {
    const matchesSearch = !search || 
      doc.file_name.toLowerCase().includes(search.toLowerCase()) ||
      doc.label?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = filterStatus === 'all' || doc.completion?.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-4">
      <GlassCard className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documents..."
              className="pl-10 bg-slate-800/50 border-slate-700/50"
            />
          </div>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-full sm:w-40 bg-slate-800/50 border-slate-700/50">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-900 border-slate-700">
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pass">Pass</SelectItem>
              <SelectItem value="fail">Fail</SelectItem>
              <SelectItem value="alert">Alert</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </GlassCard>

      <div className="grid gap-3">
        {filtered.length === 0 ? (
          <GlassCard className="p-8 text-center">
            <FileText className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No documents found</p>
          </GlassCard>
        ) : (
          filtered.map(doc => (
            <GlassCard key={doc.id} className="p-4 hover:border-emerald-500/50 transition-all">
              <a
                href={doc.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-4"
              >
                <div className="w-12 h-12 rounded-lg bg-slate-700/50 flex items-center justify-center flex-shrink-0">
                  <FileText className="w-6 h-6 text-slate-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold text-white mb-1 truncate">
                    {doc.label || doc.file_name}
                  </h4>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {format(new Date(doc.upload_date), 'MMM d, yyyy h:mm a')}
                    </span>
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3" />
                      {doc.uploaded_by}
                    </span>
                    {doc.completion && (
                      <span className={`px-2 py-0.5 rounded-full ${
                        doc.completion.status === 'pass' ? 'bg-green-500/20 text-green-400' :
                        doc.completion.status === 'fail' ? 'bg-red-500/20 text-red-400' :
                        'bg-amber-500/20 text-amber-400'
                      }`}>
                        {doc.completion.status}
                      </span>
                    )}
                  </div>
                </div>
              </a>
            </GlassCard>
          ))
        )}
      </div>
    </div>
  );
}