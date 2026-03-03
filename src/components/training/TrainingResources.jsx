import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FileText, Plus, Trash2, Download, FolderOpen, Search, ExternalLink } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import GlassCard from '../ui/GlassCard';
import { format } from 'date-fns';
import ResourceUploadModal from './ResourceUploadModal';
import { toast } from 'sonner';

const CATEGORY_COLORS = {
  EMS: 'from-blue-500/20 to-blue-600/10 border-blue-500/30',
  Fire: 'from-red-500/20 to-red-600/10 border-red-500/30',
  HazMat: 'from-yellow-500/20 to-yellow-600/10 border-yellow-500/30',
  TRT: 'from-purple-500/20 to-purple-600/10 border-purple-500/30',
  General: 'from-slate-500/20 to-slate-600/10 border-slate-500/30',
  Leadership: 'from-green-500/20 to-green-600/10 border-green-500/30',
};

export default function TrainingResources({ isAdmin }) {
  const [search, setSearch] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const queryClient = useQueryClient();

  const { data: resources = [] } = useQuery({
    queryKey: ['training-resources'],
    queryFn: () => base44.entities.TrainingResource.list('-created_date')
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.TrainingResource.delete(id),
    onSuccess: () => { queryClient.invalidateQueries(['training-resources']); toast.success('Resource deleted'); }
  });

  const filtered = resources.filter(r =>
    r.title.toLowerCase().includes(search.toLowerCase()) ||
    (r.category || '').toLowerCase().includes(search.toLowerCase()) ||
    (r.description || '').toLowerCase().includes(search.toLowerCase())
  );

  const grouped = filtered.reduce((acc, r) => {
    const cat = r.category || 'General';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(r);
    return acc;
  }, {});

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search resources..." className="bg-slate-800/50 border-slate-700 text-white pl-10" />
        </div>
        {isAdmin && (
          <Button onClick={() => setShowUpload(true)} className="bg-emerald-600 hover:bg-emerald-700 flex-shrink-0">
            <Plus className="w-4 h-4 mr-1" /> Add
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <GlassCard className="text-center py-12">
          <FolderOpen className="w-14 h-14 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400">{search ? 'No resources match your search' : 'No resources yet'}</p>
          {isAdmin && !search && (
            <Button onClick={() => setShowUpload(true)} className="mt-4 bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-4 h-4 mr-2" /> Upload First Resource
            </Button>
          )}
        </GlassCard>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([category, items]) => (
            <div key={category}>
              <h3 className="text-slate-300 font-semibold text-sm uppercase tracking-wider mb-3 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                {category} <span className="text-slate-500 font-normal normal-case tracking-normal">({items.length})</span>
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {items.map(r => (
                  <div key={r.id} className={`bg-gradient-to-br ${CATEGORY_COLORS[category] || CATEGORY_COLORS.General} rounded-xl border p-4 transition-all hover:scale-[1.01]`}>
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
                        <FileText className="w-5 h-5 text-white/70" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-white truncate text-sm">{r.title}</p>
                        {r.description && <p className="text-slate-400 text-xs mt-1 line-clamp-2">{r.description}</p>}
                        <p className="text-slate-500 text-xs mt-2">{format(new Date(r.created_date), 'MMM d, yyyy')}</p>
                      </div>
                    </div>
                    <div className="flex gap-2 mt-3 pt-3 border-t border-white/10">
                      <Button size="sm" variant="outline" onClick={() => window.open(r.file_url, '_blank')} className="flex-1 border-white/10 text-slate-300 hover:bg-white/10 text-xs h-8">
                        <Download className="w-3 h-3 mr-1" /> Open
                      </Button>
                      {isAdmin && (
                        <Button size="sm" variant="outline" onClick={() => deleteMutation.mutate(r.id)} className="border-red-500/30 text-red-400 hover:bg-red-500/10 h-8 px-2">
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <ResourceUploadModal isOpen={showUpload} onClose={() => setShowUpload(false)} />
    </div>
  );
}