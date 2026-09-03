import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Pencil, Save, X, GripVertical, ExternalLink, Loader2, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { toast } from 'sonner';

const COLOR_PRESETS = [
  { color: 'from-blue-400 to-blue-600', iconBg: 'bg-blue-500/20', label: 'Blue' },
  { color: 'from-emerald-400 to-emerald-600', iconBg: 'bg-emerald-500/20', label: 'Green' },
  { color: 'from-purple-400 to-purple-600', iconBg: 'bg-purple-500/20', label: 'Purple' },
  { color: 'from-orange-400 to-orange-600', iconBg: 'bg-orange-500/20', label: 'Orange' },
  { color: 'from-indigo-400 to-indigo-600', iconBg: 'bg-indigo-500/20', label: 'Indigo' },
  { color: 'from-rose-400 to-rose-600', iconBg: 'bg-rose-500/20', label: 'Rose' },
  { color: 'from-cyan-400 to-cyan-600', iconBg: 'bg-cyan-500/20', label: 'Cyan' },
  { color: 'from-amber-400 to-amber-600', iconBg: 'bg-amber-500/20', label: 'Amber' },
];

const DEFAULT_QUICK_LINKS = [
  { name: 'ESO', url: 'https://www.esosuite.net/login/?ReturnUrl=%2Fehr%2F#/search?template=1', color: 'from-blue-400 to-blue-600', iconBg: 'bg-blue-500/20', enabled: true },
  { name: 'PS Trax', url: 'https://app1.pstrax.com/', color: 'from-emerald-400 to-emerald-600', iconBg: 'bg-emerald-500/20', enabled: true },
  { name: 'Vector', url: 'https://www.crewsense.com/Application/login/', color: 'from-purple-400 to-purple-600', iconBg: 'bg-purple-500/20', enabled: true },
  { name: 'I Drive', url: 'https://www.idrivearkansas.com/', color: 'from-orange-400 to-orange-600', iconBg: 'bg-orange-500/20', enabled: true },
  { name: 'Executime', url: 'https://executimetemp.bentonvillear.com:7120/ExecuTime/Login_mobile.action?bmark=Index_mobile_employee.action', color: 'from-indigo-400 to-indigo-600', iconBg: 'bg-indigo-500/20', enabled: true },
  { name: 'Munis', url: 'https://selfservice.bentonvillear.com/ess/login.aspx', color: 'from-rose-400 to-rose-600', iconBg: 'bg-rose-500/20', enabled: true },
];

export default function QuickLinksManager() {
  const [links, setLinks] = useState([]);
  const [editingIndex, setEditingIndex] = useState(null);
  const [draft, setDraft] = useState(null);
  const [hasChanges, setHasChanges] = useState(false);
  const queryClient = useQueryClient();

  const { data: appCustomization } = useQuery({
    queryKey: ['app-customization'],
    queryFn: async () => {
      const configs = await base44.entities.AppCustomization.filter({ is_active: true });
      return configs[0] || null;
    },
  });

  useEffect(() => {
    const global = appCustomization?.quick_links?.length ? appCustomization.quick_links : DEFAULT_QUICK_LINKS;
    setLinks(global.map(l => ({ ...l })));
    setHasChanges(false);
  }, [appCustomization]);

  const saveMutation = useMutation({
    mutationFn: async (newLinks) => {
      if (appCustomization) {
        return base44.entities.AppCustomization.update(appCustomization.id, { quick_links: newLinks });
      }
      return base44.entities.AppCustomization.create({ quick_links: newLinks, is_active: true, header_text: 'Bentonville Fire Hub' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['app-customization'] });
      setHasChanges(false);
      toast.success('Quick links saved');
    },
  });

  const handleDragEnd = (result) => {
    if (!result.destination) return;
    const items = Array.from(links);
    const [moved] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, moved);
    setLinks(items);
    setHasChanges(true);
  };

  const startAdd = () => {
    setEditingIndex('new');
    setDraft({ name: '', url: '', color: 'from-blue-400 to-blue-600', iconBg: 'bg-blue-500/20', enabled: true });
  };

  const startEdit = (index) => {
    setEditingIndex(index);
    setDraft({ ...links[index] });
  };

  const commitDraft = () => {
    if (!draft?.name?.trim() || !draft?.url?.trim()) {
      toast.error('Name and URL are required');
      return;
    }
    if (editingIndex === 'new') {
      setLinks([...links, draft]);
    } else {
      setLinks(links.map((l, i) => (i === editingIndex ? draft : l)));
    }
    setEditingIndex(null);
    setDraft(null);
    setHasChanges(true);
  };

  const removeLink = (index) => {
    setLinks(links.filter((_, i) => i !== index));
    setHasChanges(true);
  };

  const toggleEnabled = (index) => {
    setLinks(links.map((l, i) => (i === index ? { ...l, enabled: !l.enabled } : l)));
    setHasChanges(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-slate-400 text-sm">
          Manage the quick links shown on the home screen. Users can still hide individual links for themselves.
        </p>
        <div className="flex gap-2">
          <Button onClick={startAdd} size="sm" className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4 mr-1.5" />
            Add Link
          </Button>
          <Button
            onClick={() => saveMutation.mutate(links)}
            disabled={!hasChanges || saveMutation.isPending}
            size="sm"
            className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700"
          >
            {saveMutation.isPending ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
            Save
          </Button>
        </div>
      </div>

      {editingIndex !== null && draft && (
        <div className="bg-slate-900/60 border border-blue-500/40 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-white font-medium text-sm">
              {editingIndex === 'new' ? 'New Quick Link' : 'Edit Quick Link'}
            </h4>
            <button onClick={() => { setEditingIndex(null); setDraft(null); }} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Name</label>
              <Input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="e.g., ESO"
                className="bg-slate-800 border-slate-700"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">URL</label>
              <Input
                value={draft.url}
                onChange={(e) => setDraft({ ...draft, url: e.target.value })}
                placeholder="https://..."
                className="bg-slate-800 border-slate-700"
              />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-2 block">Color</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  onClick={() => setDraft({ ...draft, color: preset.color, iconBg: preset.iconBg })}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs transition-all ${
                    draft.color === preset.color
                      ? 'border-white/60 bg-white/10 text-white'
                      : 'border-white/5 text-slate-400 hover:bg-white/5'
                  }`}
                >
                  <span className={`w-4 h-4 rounded-full bg-gradient-to-br ${preset.color}`} />
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between bg-slate-800/50 rounded-lg px-3 py-2">
            <span className="text-sm text-white">Shown to users by default</span>
            <Switch checked={draft.enabled} onCheckedChange={(checked) => setDraft({ ...draft, enabled: checked })} />
          </div>
          <Button onClick={commitDraft} size="sm" className="w-full bg-blue-600 hover:bg-blue-700">
            {editingIndex === 'new' ? 'Add Link' : 'Save Changes'}
          </Button>
        </div>
      )}

      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="quick-links">
          {(provided) => (
            <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-2">
              {links.map((link, index) => (
                <Draggable key={`${link.name}-${index}`} draggableId={`${link.name}-${index}`} index={index}>
                  {(prov) => (
                    <div
                      ref={prov.innerRef}
                      {...prov.draggableProps}
                      className="bg-slate-800/50 border border-slate-700/50 rounded-xl flex items-center gap-3 px-3 py-2.5"
                    >
                      <div {...prov.dragHandleProps} className="cursor-grab active:cursor-grabbing">
                        <GripVertical className="w-4 h-4 text-slate-500" />
                      </div>
                      <div className={`w-8 h-8 rounded-lg ${link.iconBg} flex items-center justify-center flex-shrink-0`}>
                        <div className={`w-2.5 h-2.5 rounded-full bg-gradient-to-br ${link.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-white font-medium text-sm">{link.name}</span>
                          {!link.enabled && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-600/30 text-slate-400">Hidden by default</span>
                          )}
                        </div>
                        <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-xs text-slate-500 hover:text-sky-400 truncate flex items-center gap-1">
                          <ExternalLink className="w-3 h-3 flex-shrink-0" />
                          <span className="truncate">{link.url}</span>
                        </a>
                      </div>
                      <button onClick={() => toggleEnabled(index)} className="px-2 py-1 rounded-lg hover:bg-slate-700/50">
                        <Switch checked={link.enabled} />
                      </button>
                      <button onClick={() => startEdit(index)} className="p-2 rounded-lg hover:bg-slate-700/50 text-slate-400 hover:text-white">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => removeLink(index)} className="p-2 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>

      {links.length === 0 && (
        <div className="text-center py-8 text-slate-500">
          <Link2 className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p className="text-sm">No quick links yet. Click "Add Link" to create one.</p>
        </div>
      )}
    </div>
  );
}