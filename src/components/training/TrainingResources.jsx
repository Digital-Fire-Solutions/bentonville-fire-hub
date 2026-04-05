import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileText, Plus, Trash2, Download, FolderOpen, Search,
  ExternalLink, Play, Film, Link2, ChevronDown, ChevronRight,
  LayoutGrid, List, X, BookOpen
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import GlassCard from '../ui/GlassCard';
import { format } from 'date-fns';
import { toast } from 'sonner';
import ResourceUploadModal from './ResourceUploadModal';
import { useResourceCategories } from './ResourceCategorySettings';

// ─── helpers ────────────────────────────────────────────────────────────────

const CAT_COLORS = {
  blue:   { pill: 'bg-blue-500/15 text-blue-300 border-blue-500/25',   header: 'border-blue-500/30 from-blue-500/10', dot: 'bg-blue-400' },
  red:    { pill: 'bg-red-500/15 text-red-300 border-red-500/25',     header: 'border-red-500/30 from-red-500/10',   dot: 'bg-red-400' },
  yellow: { pill: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/25', header: 'border-yellow-500/30 from-yellow-500/10', dot: 'bg-yellow-400' },
  purple: { pill: 'bg-purple-500/15 text-purple-300 border-purple-500/25', header: 'border-purple-500/30 from-purple-500/10', dot: 'bg-purple-400' },
  slate:  { pill: 'bg-slate-500/15 text-slate-300 border-slate-500/25', header: 'border-slate-500/30 from-slate-500/10', dot: 'bg-slate-400' },
  green:  { pill: 'bg-green-500/15 text-green-300 border-green-500/25', header: 'border-green-500/30 from-green-500/10', dot: 'bg-green-400' },
  orange: { pill: 'bg-orange-500/15 text-orange-300 border-orange-500/25', header: 'border-orange-500/30 from-orange-500/10', dot: 'bg-orange-400' },
  teal:   { pill: 'bg-teal-500/15 text-teal-300 border-teal-500/25',   header: 'border-teal-500/30 from-teal-500/10', dot: 'bg-teal-400' },
};

function getYouTubeId(url = '') {
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\s]+)/);
  return match ? match[1] : null;
}

function getVimeoId(url = '') {
  const match = url.match(/vimeo\.com\/(\d+)/);
  return match ? match[1] : null;
}

// ─── Video Preview Modal ─────────────────────────────────────────────────────

function VideoModal({ resource, onClose }) {
  const ytId = getYouTubeId(resource.video_url);
  const vimeoId = getVimeoId(resource.video_url);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={onClose}>
      <div className="relative w-full max-w-3xl bg-slate-900 rounded-2xl overflow-hidden border border-white/10 shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <p className="text-white font-semibold truncate">{resource.title}</p>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="aspect-video w-full bg-black">
          {ytId && (
            <iframe
              src={`https://www.youtube.com/embed/${ytId}?autoplay=1`}
              className="w-full h-full"
              allow="autoplay; fullscreen"
              allowFullScreen
            />
          )}
          {vimeoId && (
            <iframe
              src={`https://player.vimeo.com/video/${vimeoId}?autoplay=1`}
              className="w-full h-full"
              allow="autoplay; fullscreen"
              allowFullScreen
            />
          )}
          {!ytId && !vimeoId && (
            <div className="w-full h-full flex flex-col items-center justify-center gap-4">
              <Film className="w-12 h-12 text-slate-600" />
              <a href={resource.video_url} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-colors">
                <ExternalLink className="w-4 h-4" /> Open Video
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Resource Card (Grid) ────────────────────────────────────────────────────

function ResourceCardGrid({ resource, isAdmin, onDelete, onPlayVideo }) {
  const isVideo = resource.resource_type === 'video';
  const isLink = resource.resource_type === 'link';
  const ytId = isVideo ? getYouTubeId(resource.video_url) : null;
  const thumb = ytId ? `https://img.youtube.com/vi/${ytId}/mqdefault.jpg` : null;

  return (
    <div className="group relative flex flex-col rounded-xl bg-slate-800/40 border border-white/5 hover:border-white/15 hover:bg-slate-800/70 transition-all overflow-hidden">
      {/* Thumbnail / Icon area */}
      {isVideo ? (
        <div className="relative aspect-video bg-slate-900 cursor-pointer" onClick={() => onPlayVideo(resource)}>
          {thumb
            ? <img src={thumb} alt={resource.title} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
            : <div className="w-full h-full flex items-center justify-center bg-slate-800"><Film className="w-10 h-10 text-slate-600" /></div>
          }
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/10 transition-colors">
            <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur flex items-center justify-center border border-white/30">
              <Play className="w-5 h-5 text-white ml-0.5" />
            </div>
          </div>
        </div>
      ) : (
        <div className="aspect-video bg-gradient-to-br from-slate-800 to-slate-900 flex flex-col items-center justify-center gap-2">
          {isLink ? <Link2 className="w-10 h-10 text-green-400/60" /> : <FileText className="w-10 h-10 text-red-400/60" />}
          <span className="text-xs text-slate-500 uppercase tracking-widest font-semibold">
            {resource.resource_type || 'pdf'}
          </span>
        </div>
      )}

      {/* Body */}
      <div className="flex flex-col flex-1 p-3 gap-1">
        <p className="font-semibold text-white text-sm line-clamp-2 leading-snug">{resource.title}</p>
        {resource.description && (
          <p className="text-slate-400 text-xs line-clamp-2">{resource.description}</p>
        )}
        <p className="text-slate-600 text-[10px] mt-auto pt-1">{format(new Date(resource.created_date), 'MMM d, yyyy')}</p>
      </div>

      {/* Actions */}
      <div className="flex border-t border-white/5 divide-x divide-white/5">
        {isVideo && (
          <button onClick={() => onPlayVideo(resource)} className="flex-1 py-2 text-xs text-slate-400 hover:text-blue-300 hover:bg-white/5 transition-colors flex items-center justify-center gap-1">
            <Play className="w-3.5 h-3.5" /> Watch
          </button>
        )}
        {!isVideo && resource.file_url && (
          <a href={resource.file_url} target="_blank" rel="noopener noreferrer" className="flex-1 py-2 text-xs text-slate-400 hover:text-emerald-300 hover:bg-white/5 transition-colors flex items-center justify-center gap-1">
            <ExternalLink className="w-3.5 h-3.5" /> Open
          </a>
        )}
        {!isVideo && resource.file_url && resource.resource_type !== 'link' && (
          <a href={resource.file_url} download className="flex-1 py-2 text-xs text-slate-400 hover:text-white hover:bg-white/5 transition-colors flex items-center justify-center gap-1">
            <Download className="w-3.5 h-3.5" /> Save
          </a>
        )}
        {isAdmin && (
          <button onClick={() => onDelete(resource.id)} className="px-3 py-2 text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-colors">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Resource Row (List) ─────────────────────────────────────────────────────

function ResourceRowList({ resource, isAdmin, onDelete, onPlayVideo }) {
  const isVideo = resource.resource_type === 'video';
  const isLink = resource.resource_type === 'link';

  return (
    <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-800/30 hover:bg-slate-800/60 border border-white/5 hover:border-white/10 transition-all group">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${isVideo ? 'bg-blue-500/15' : isLink ? 'bg-green-500/15' : 'bg-red-500/15'}`}>
        {isVideo ? <Play className="w-3.5 h-3.5 text-blue-400" /> : isLink ? <Link2 className="w-3.5 h-3.5 text-green-400" /> : <FileText className="w-3.5 h-3.5 text-red-400" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-white text-sm font-medium truncate">{resource.title}</p>
        {resource.description && <p className="text-slate-400 text-xs truncate">{resource.description}</p>}
      </div>
      <span className="text-slate-600 text-[10px] hidden sm:block flex-shrink-0">{format(new Date(resource.created_date), 'MMM d')}</span>
      <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
        {isVideo
          ? <button onClick={() => onPlayVideo(resource)} className="p-1.5 text-slate-400 hover:text-blue-300 hover:bg-blue-500/10 rounded-lg transition-colors"><Play className="w-3.5 h-3.5" /></button>
          : resource.file_url && <a href={resource.file_url} target="_blank" rel="noopener noreferrer" className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"><ExternalLink className="w-3.5 h-3.5" /></a>
        }
        {!isVideo && resource.file_url && resource.resource_type !== 'link' && (
          <a href={resource.file_url} download className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"><Download className="w-3.5 h-3.5" /></a>
        )}
        {isAdmin && (
          <button onClick={() => onDelete(resource.id)} className="p-1.5 text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
        )}
      </div>
    </div>
  );
}

// ─── Subcategory group ───────────────────────────────────────────────────────

function SubcategoryGroup({ name, resources, isAdmin, onDelete, onPlayVideo, viewMode }) {
  const [open, setOpen] = useState(true);
  return (
    <div>
      <button onClick={() => setOpen(o => !o)} className="flex items-center gap-2 mb-2 group w-full text-left">
        {open ? <ChevronDown className="w-3 h-3 text-slate-500 group-hover:text-slate-300 transition-colors" /> : <ChevronRight className="w-3 h-3 text-slate-500 group-hover:text-slate-300 transition-colors" />}
        <span className="text-xs text-slate-400 uppercase tracking-widest font-semibold group-hover:text-slate-200 transition-colors">{name}</span>
        <span className="text-[10px] text-slate-600">({resources.length})</span>
      </button>
      {open && (
        viewMode === 'grid'
          ? <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {resources.map(r => <ResourceCardGrid key={r.id} resource={r} isAdmin={isAdmin} onDelete={onDelete} onPlayVideo={onPlayVideo} />)}
            </div>
          : <div className="space-y-1.5">
              {resources.map(r => <ResourceRowList key={r.id} resource={r} isAdmin={isAdmin} onDelete={onDelete} onPlayVideo={onPlayVideo} />)}
            </div>
      )}
    </div>
  );
}

// ─── Category Section ────────────────────────────────────────────────────────

function CategorySection({ catConfig, resources, isAdmin, onDelete, onPlayVideo, viewMode, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen ?? true);
  const colors = CAT_COLORS[catConfig?.color] || CAT_COLORS.slate;

  // Group by subcategory
  const noSub = resources.filter(r => !r.subcategory);
  const subcatMap = {};
  resources.filter(r => r.subcategory).forEach(r => {
    if (!subcatMap[r.subcategory]) subcatMap[r.subcategory] = [];
    subcatMap[r.subcategory].push(r);
  });

  return (
    <div className={`rounded-2xl border bg-gradient-to-br ${colors.header} to-transparent overflow-hidden`}>
      {/* Category header */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/3 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className={`w-2.5 h-2.5 rounded-full ${colors.dot} flex-shrink-0`} />
          <span className="font-bold text-white">{catConfig?.name || 'Uncategorized'}</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${colors.pill}`}>{resources.length}</span>
        </div>
        {open ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-5 border-t border-white/5 pt-3">
          {/* Resources without a subcategory */}
          {noSub.length > 0 && (
            viewMode === 'grid'
              ? <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {noSub.map(r => <ResourceCardGrid key={r.id} resource={r} isAdmin={isAdmin} onDelete={onDelete} onPlayVideo={onPlayVideo} />)}
                </div>
              : <div className="space-y-1.5">
                  {noSub.map(r => <ResourceRowList key={r.id} resource={r} isAdmin={isAdmin} onDelete={onDelete} onPlayVideo={onPlayVideo} />)}
                </div>
          )}

          {/* Subcategory groups */}
          {Object.entries(subcatMap).map(([sub, items]) => (
            <SubcategoryGroup
              key={sub}
              name={sub}
              resources={items}
              isAdmin={isAdmin}
              onDelete={onDelete}
              onPlayVideo={onPlayVideo}
              viewMode={viewMode}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────



export default function TrainingResources({ isAdmin }) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [subFilter, setSubFilter] = useState('all');
  const [viewMode, setViewMode] = useState('grid');
  const [showUpload, setShowUpload] = useState(false);
  const [playingVideo, setPlayingVideo] = useState(null);
  const queryClient = useQueryClient();
  const { categories } = useResourceCategories();

  const { data: resources = [], isLoading } = useQuery({
    queryKey: ['training-resources'],
    queryFn: () => base44.entities.TrainingResource.list('-created_date')
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.TrainingResource.delete(id),
    onSuccess: () => { queryClient.invalidateQueries(['training-resources']); toast.success('Resource deleted'); }
  });

  const handleDelete = (id) => {
    if (window.confirm('Delete this resource?')) deleteMutation.mutate(id);
  };

  const selectedCatConfig = categories.find(c => c.name === catFilter);
  const availableSubcats = selectedCatConfig?.subcategories || [];

  const filtered = useMemo(() => resources.filter(r => {
    const q = search.toLowerCase();
    if (q && ![r.title, r.description, r.category, r.subcategory, ...(r.tags || [])].some(v => v?.toLowerCase().includes(q))) return false;
    if (catFilter !== 'all' && r.category !== catFilter) return false;
    if (subFilter !== 'all' && r.subcategory !== subFilter) return false;
    return true;
  }), [resources, search, catFilter, subFilter]);

  // Build ordered category groups
  const grouped = useMemo(() => {
    const map = {};
    filtered.forEach(r => {
      const cat = r.category || 'General';
      if (!map[cat]) map[cat] = [];
      map[cat].push(r);
    });
    return map;
  }, [filtered]);

  const configuredNames = categories.map(c => c.name);
  const orderedCatNames = [
    ...configuredNames.filter(n => grouped[n]),
    ...Object.keys(grouped).filter(n => !configuredNames.includes(n)),
  ];

  // Stats
  const totalCount = resources.length;
  const videoCount = resources.filter(r => r.resource_type === 'video').length;
  const pdfCount = resources.filter(r => !r.resource_type || r.resource_type === 'pdf').length;

  return (
    <div className="space-y-5">
      {/* Stats bar */}
      {totalCount > 0 && (
        <div className="flex flex-wrap gap-2">
          {[
            { icon: BookOpen, color: 'text-emerald-400', label: `${totalCount} Resources` },
            { icon: FileText, color: 'text-red-400', label: `${pdfCount} PDFs` },
            { icon: Film, color: 'text-blue-400', label: `${videoCount} Videos` },
            { icon: FolderOpen, color: 'text-amber-400', label: `${orderedCatNames.length} Categories` },
          ].map(s => (
            <div key={s.label} className="flex items-center gap-1.5 text-xs text-slate-400 bg-slate-800/40 rounded-lg px-3 py-1.5 border border-white/5">
              <s.icon className={`w-3.5 h-3.5 ${s.color}`} /> {s.label}
            </div>
          ))}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search resources…"
            className="bg-slate-800/50 border-slate-700 text-white pl-10"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Category filter */}
        <div className="flex items-center bg-slate-800/50 rounded-lg border border-white/5 p-0.5 gap-0.5 overflow-x-auto max-w-full">
          <button
            onClick={() => { setCatFilter('all'); setSubFilter('all'); }}
            className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 ${catFilter === 'all' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            All
          </button>
          {categories.map(c => (
            <button
              key={c.name}
              onClick={() => { setCatFilter(c.name); setSubFilter('all'); }}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 ${catFilter === c.name ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Subcategory filter — only shown when a category is selected */}
        {catFilter !== 'all' && availableSubcats.length > 0 && (
          <div className="flex items-center bg-slate-800/40 rounded-lg border border-white/5 p-0.5 gap-0.5 overflow-x-auto">
            <button
              onClick={() => setSubFilter('all')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 ${subFilter === 'all' ? 'bg-slate-600 text-white' : 'text-slate-500 hover:text-white'}`}
            >
              All
            </button>
            {availableSubcats.map(s => (
              <button
                key={s}
                onClick={() => setSubFilter(s)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 ${subFilter === s ? 'bg-slate-600 text-white' : 'text-slate-500 hover:text-white'}`}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* View toggle */}
        <div className="flex items-center bg-slate-800/50 rounded-lg border border-white/5 p-0.5">
          <button onClick={() => setViewMode('grid')} className={`p-1.5 rounded-md transition-all ${viewMode === 'grid' ? 'bg-slate-600 text-white' : 'text-slate-500 hover:text-white'}`}>
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button onClick={() => setViewMode('list')} className={`p-1.5 rounded-md transition-all ${viewMode === 'list' ? 'bg-slate-600 text-white' : 'text-slate-500 hover:text-white'}`}>
            <List className="w-4 h-4" />
          </button>
        </div>

        {isAdmin && (
          <Button onClick={() => setShowUpload(true)} className="bg-emerald-600 hover:bg-emerald-700 flex-shrink-0">
            <Plus className="w-4 h-4 mr-1" /> Add
          </Button>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <div key={i} className="h-20 bg-slate-800/40 rounded-2xl animate-pulse" />)}
        </div>
      ) : orderedCatNames.length === 0 ? (
        <GlassCard padding="p-12">
          <div className="text-center">
            <FolderOpen className="w-14 h-14 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-300 font-semibold mb-1">{search ? 'No results found' : 'No resources yet'}</p>
            <p className="text-slate-500 text-sm mb-4">{search ? 'Try a different search term' : 'Upload PDFs, videos, or links for the team'}</p>
            {isAdmin && !search && (
              <Button onClick={() => setShowUpload(true)} className="bg-emerald-600 hover:bg-emerald-700">
                <Plus className="w-4 h-4 mr-2" /> Add First Resource
              </Button>
            )}
          </div>
        </GlassCard>
      ) : (
        <div className="space-y-4">
          {orderedCatNames.map((catName, idx) => {
            const catConfig = categories.find(c => c.name === catName) || { name: catName, color: 'slate' };
            return (
              <CategorySection
                key={catName}
                catConfig={catConfig}
                resources={grouped[catName]}
                isAdmin={isAdmin}
                onDelete={handleDelete}
                onPlayVideo={setPlayingVideo}
                viewMode={viewMode}
                defaultOpen={idx < 4}
              />
            );
          })}
        </div>
      )}

      {/* Modals */}
      <ResourceUploadModal isOpen={showUpload} onClose={() => setShowUpload(false)} />
      {playingVideo && <VideoModal resource={playingVideo} onClose={() => setPlayingVideo(null)} />}
    </div>
  );
}