import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FileText, Plus, Trash2, Download, FolderOpen, Search, ExternalLink, Play, Film, Link, ChevronDown, ChevronRight, Filter } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import GlassCard from '../ui/GlassCard';
import { format } from 'date-fns';
import { toast } from 'sonner';
import ResourceUploadModal from './ResourceUploadModal';
import { useResourceCategories } from './ResourceCategorySettings';

const TYPE_ICONS = {
  pdf: FileText,
  video: Play,
  document: FileText,
  link: Link,
  other: FileText,
};

const TYPE_COLORS = {
  pdf: 'text-red-400 bg-red-500/10',
  video: 'text-blue-400 bg-blue-500/10',
  document: 'text-slate-400 bg-slate-500/10',
  link: 'text-green-400 bg-green-500/10',
  other: 'text-slate-400 bg-slate-500/10',
};

const CAT_GRADIENT = {
  blue: 'from-blue-500/15 to-blue-600/5 border-blue-500/20',
  red: 'from-red-500/15 to-red-600/5 border-red-500/20',
  yellow: 'from-yellow-500/15 to-yellow-600/5 border-yellow-500/20',
  purple: 'from-purple-500/15 to-purple-600/5 border-purple-500/20',
  slate: 'from-slate-500/15 to-slate-600/5 border-slate-500/20',
  green: 'from-green-500/15 to-green-600/5 border-green-500/20',
  orange: 'from-orange-500/15 to-orange-600/5 border-orange-500/20',
  teal: 'from-teal-500/15 to-teal-600/5 border-teal-500/20',
};

const CAT_ACCENT = {
  blue: 'text-blue-300',
  red: 'text-red-300',
  yellow: 'text-yellow-300',
  purple: 'text-purple-300',
  slate: 'text-slate-300',
  green: 'text-green-300',
  orange: 'text-orange-300',
  teal: 'text-teal-300',
};

function ResourceCard({ resource, isAdmin, onDelete }) {
  const Icon = TYPE_ICONS[resource.resource_type] || FileText;
  const typeColor = TYPE_COLORS[resource.resource_type] || TYPE_COLORS.other;
  const isVideo = resource.resource_type === 'video';
  const url = isVideo ? resource.video_url : resource.file_url;

  return (
    <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-800/40 hover:bg-slate-800/70 border border-white/5 hover:border-white/10 transition-all group">
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${typeColor}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-white text-sm truncate">{resource.title}</p>
        {resource.description && (
          <p className="text-slate-400 text-xs mt-0.5 line-clamp-1">{resource.description}</p>
        )}
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <span className="text-[10px] text-slate-500">{format(new Date(resource.created_date), 'MMM d, yyyy')}</span>
          {resource.resource_type && resource.resource_type !== 'pdf' && (
            <span className={`text-[10px] px-1.5 py-0.5 rounded capitalize ${typeColor}`}>{resource.resource_type}</span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
        {url && (
          <button
            onClick={() => window.open(url, '_blank')}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            title={isVideo ? 'Watch' : 'Open'}
          >
            {isVideo ? <Play className="w-3.5 h-3.5" /> : <ExternalLink className="w-3.5 h-3.5" />}
          </button>
        )}
        {!isVideo && resource.file_url && (
          <a
            href={resource.file_url}
            download
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            title="Download"
          >
            <Download className="w-3.5 h-3.5" />
          </a>
        )}
        {isAdmin && (
          <button
            onClick={() => onDelete(resource.id)}
            className="p-1.5 text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

function CategorySection({ catConfig, resources, isAdmin, onDelete, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen ?? true);
  const gradient = CAT_GRADIENT[catConfig?.color] || CAT_GRADIENT.slate;
  const accent = CAT_ACCENT[catConfig?.color] || CAT_ACCENT.slate;

  // Group by subcategory
  const subcats = {};
  resources.forEach(r => {
    const sub = r.subcategory || '';
    if (!subcats[sub]) subcats[sub] = [];
    subcats[sub].push(r);
  });

  // Resources without subcategory first, then grouped
  const noSub = subcats[''] || [];
  const withSub = Object.entries(subcats).filter(([k]) => k !== '');

  return (
    <div className={`rounded-2xl border bg-gradient-to-br ${gradient} overflow-hidden`}>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/3 transition-colors"
      >
        <div className="flex items-center gap-2">
          <FolderOpen className={`w-4 h-4 ${accent}`} />
          <span className={`font-semibold text-sm ${accent}`}>{catConfig?.name || 'Uncategorized'}</span>
          <span className="text-xs text-slate-500 font-normal">({resources.length})</span>
        </div>
        {open ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
      </button>

      {open && (
        <div className="px-3 pb-3 space-y-3">
          {/* Resources without subcategory */}
          {noSub.length > 0 && (
            <div className="space-y-1.5">
              {noSub.map(r => <ResourceCard key={r.id} resource={r} isAdmin={isAdmin} onDelete={onDelete} />)}
            </div>
          )}
          {/* Subcategory groups */}
          {withSub.map(([subName, items]) => (
            <div key={subName}>
              <p className="text-xs text-slate-500 uppercase tracking-widest font-semibold mb-1.5 px-1">{subName}</p>
              <div className="space-y-1.5">
                {items.map(r => <ResourceCard key={r.id} resource={r} isAdmin={isAdmin} onDelete={onDelete} />)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function TrainingResources({ isAdmin }) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [showUpload, setShowUpload] = useState(false);
  const queryClient = useQueryClient();
  const { categories } = useResourceCategories();

  const { data: resources = [] } = useQuery({
    queryKey: ['training-resources'],
    queryFn: () => base44.entities.TrainingResource.list('-created_date')
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.TrainingResource.delete(id),
    onSuccess: () => { queryClient.invalidateQueries(['training-resources']); toast.success('Resource deleted'); }
  });

  const filtered = useMemo(() => resources.filter(r => {
    const q = search.toLowerCase();
    const matchSearch = !q ||
      r.title?.toLowerCase().includes(q) ||
      (r.description || '').toLowerCase().includes(q) ||
      (r.category || '').toLowerCase().includes(q) ||
      (r.subcategory || '').toLowerCase().includes(q) ||
      (r.tags || []).some(t => t.toLowerCase().includes(q));
    const matchType = typeFilter === 'all' || r.resource_type === typeFilter;
    return matchSearch && matchType;
  }), [resources, search, typeFilter]);

  // Group by category using configured category order
  const grouped = useMemo(() => {
    const map = {};
    filtered.forEach(r => {
      const cat = r.category || 'General';
      if (!map[cat]) map[cat] = [];
      map[cat].push(r);
    });
    return map;
  }, [filtered]);

  // Order by configured categories first, then any unconfigured
  const configuredNames = categories.map(c => c.name);
  const orderedCatNames = [
    ...configuredNames.filter(n => grouped[n]),
    ...Object.keys(grouped).filter(n => !configuredNames.includes(n)),
  ];

  const totalCount = resources.length;
  const videoCount = resources.filter(r => r.resource_type === 'video').length;
  const pdfCount = resources.filter(r => !r.resource_type || r.resource_type === 'pdf').length;

  return (
    <div className="space-y-4">
      {/* Stats row */}
      {totalCount > 0 && (
        <div className="flex gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 bg-slate-800/40 rounded-lg px-3 py-1.5 border border-white/5">
            <FileText className="w-3.5 h-3.5 text-red-400" /> {pdfCount} PDFs/Docs
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400 bg-slate-800/40 rounded-lg px-3 py-1.5 border border-white/5">
            <Film className="w-3.5 h-3.5 text-blue-400" /> {videoCount} Videos
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400 bg-slate-800/40 rounded-lg px-3 py-1.5 border border-white/5">
            <FolderOpen className="w-3.5 h-3.5 text-emerald-400" /> {orderedCatNames.length} Categories
          </div>
        </div>
      )}

      {/* Search + Filter + Add */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search resources, categories, tags…" className="bg-slate-800/50 border-slate-700 text-white pl-10" />
        </div>
        <select
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
          className="bg-slate-800 border border-slate-700 text-slate-300 rounded-lg px-2 py-2 text-sm"
        >
          <option value="all">All Types</option>
          <option value="pdf">PDFs</option>
          <option value="video">Videos</option>
          <option value="document">Documents</option>
          <option value="link">Links</option>
        </select>
        {isAdmin && (
          <Button onClick={() => setShowUpload(true)} className="bg-emerald-600 hover:bg-emerald-700 flex-shrink-0">
            <Plus className="w-4 h-4 mr-1" /> Add
          </Button>
        )}
      </div>

      {/* Content */}
      {orderedCatNames.length === 0 ? (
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
        <div className="space-y-3">
          {orderedCatNames.map((catName, idx) => {
            const catConfig = categories.find(c => c.name === catName) || { name: catName, color: 'slate' };
            return (
              <CategorySection
                key={catName}
                catConfig={catConfig}
                resources={grouped[catName]}
                isAdmin={isAdmin}
                onDelete={(id) => { if (window.confirm('Delete this resource?')) deleteMutation.mutate(id); }}
                defaultOpen={idx < 3}
              />
            );
          })}
        </div>
      )}

      <ResourceUploadModal isOpen={showUpload} onClose={() => setShowUpload(false)} />
    </div>
  );
}