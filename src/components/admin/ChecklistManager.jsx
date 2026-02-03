import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Plus, Trash2, Download, Eye, Building2, Truck, Wrench, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { motion } from 'framer-motion';

export default function ChecklistManager({ collapsed, onToggle }) {
  const [showSectionDialog, setShowSectionDialog] = useState(false);
  const [showItemDialog, setShowItemDialog] = useState(false);
  const [showLogsDialog, setShowLogsDialog] = useState(null);
  const [selectedSection, setSelectedSection] = useState(null);
  const [newSection, setNewSection] = useState({ name: '', category: 'Station' });
  const [newItem, setNewItem] = useState({ name: '', description: '' });
  const queryClient = useQueryClient();

  const { data: sections = [] } = useQuery({
    queryKey: ['checklist-sections-admin'],
    queryFn: () => base44.entities.ChecklistSection.list('order')
  });

  const { data: items = [] } = useQuery({
    queryKey: ['checklist-items-admin'],
    queryFn: () => base44.entities.ChecklistItem.list('order')
  });

  const { data: logs = [] } = useQuery({
    queryKey: ['checklist-logs', showLogsDialog?.section?.id, showLogsDialog?.item?.id],
    queryFn: async () => {
      if (!showLogsDialog?.section?.id) return [];
      const query = { section_id: showLogsDialog.section.id };
      if (showLogsDialog.item?.id) {
        query.item_id = showLogsDialog.item.id;
      }
      return await base44.entities.ChecklistLog.filter(query, '-created_date');
    },
    enabled: !!showLogsDialog?.section?.id,
    retry: 1
  });

  const createSectionMutation = useMutation({
    mutationFn: (data) => base44.entities.ChecklistSection.create({ ...data, order: sections.length }),
    onSuccess: () => {
      queryClient.invalidateQueries(['checklist-sections-admin']);
      setShowSectionDialog(false);
      setNewSection({ name: '', category: 'Station' });
      toast.success('Section created');
    }
  });

  const deleteSectionMutation = useMutation({
    mutationFn: (id) => base44.entities.ChecklistSection.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['checklist-sections-admin']);
      toast.success('Section deleted');
    }
  });

  const createItemMutation = useMutation({
    mutationFn: (data) => {
      const sectionItems = items.filter(i => i.section_id === selectedSection.id);
      return base44.entities.ChecklistItem.create({ ...data, section_id: selectedSection.id, order: sectionItems.length });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['checklist-items-admin']);
      setShowItemDialog(false);
      setNewItem({ name: '', description: '' });
      toast.success('Item created');
    }
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id) => base44.entities.ChecklistItem.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['checklist-items-admin']);
      toast.success('Item deleted');
    }
  });

  const downloadLogs = () => {
    if (!logs.length) return;
    const csv = [
      ['Date', 'Time', 'Section', 'Item', 'Checked By', 'Shift', 'Status', 'Notes'],
      ...logs.map(log => [
        format(new Date(log.created_date), 'yyyy-MM-dd'),
        format(new Date(log.created_date), 'HH:mm:ss'),
        showLogsDialog.section.name,
        showLogsDialog.item ? showLogsDialog.item.name : 'All Items',
        log.checked_by_name,
        log.shift,
        log.status,
        log.notes || ''
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `checklist-logs-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  const CATEGORY_ICONS = {
    Station: Building2,
    Apparatus: Truck,
    Equipment: Wrench
  };

  return (
    <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full px-6 py-4 flex items-center justify-between hover:bg-slate-700/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div className="text-left">
            <h3 className="text-lg font-semibold text-white">Checklist Manager</h3>
            <p className="text-slate-400 text-sm">Manage department check sections and items</p>
          </div>
        </div>
        {collapsed ? <ChevronRight className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
      </button>

      {!collapsed && (
        <div className="p-6 border-t border-slate-700/50 space-y-6">
          <div className="flex justify-between items-center">
            <h4 className="text-white font-medium">Sections & Items</h4>
            <Button onClick={() => setShowSectionDialog(true)} size="sm" className="bg-blue-600 hover:bg-blue-700">
              <Plus className="w-4 h-4 mr-2" />
              Add Section
            </Button>
          </div>

          <div className="space-y-3">
            {['Station', 'Apparatus', 'Equipment'].map(category => {
              const categorySections = sections.filter(s => s.category === category);
              const Icon = CATEGORY_ICONS[category];
              
              return (
                <div key={category} className="bg-slate-700/30 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Icon className="w-5 h-5 text-blue-400" />
                    <h5 className="text-white font-medium">{category}</h5>
                    <span className="text-slate-500 text-sm">({categorySections.length})</span>
                  </div>
                  <div className="space-y-2">
                    {categorySections.map(section => {
                      const sectionItems = items.filter(i => i.section_id === section.id);
                      return (
                        <div key={section.id} className="bg-slate-800/50 rounded-lg p-3">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-white font-medium">{section.name}</span>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setShowLogsDialog({ section, item: null })}
                                className="h-8 w-8 p-0"
                              >
                                <Eye className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => { setSelectedSection(section); setShowItemDialog(true); }}
                                className="h-8 w-8 p-0"
                              >
                                <Plus className="w-4 h-4" />
                                </Button>
                                <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => deleteSectionMutation.mutate(section.id)}
                                className="h-8 w-8 p-0 text-red-400"
                                >
                                <Trash2 className="w-4 h-4" />
                                </Button>
                                </div>
                                </div>
                                {sectionItems.length === 0 && (
                                <p className="text-slate-500 text-sm ml-4 mb-2">No items yet - click + to add</p>
                                )}
                                {sectionItems.length > 0 && (
                            <div className="space-y-1 ml-4">
                              {sectionItems.map(item => (
                                <div key={item.id} className="flex items-center justify-between text-sm py-1">
                                  <span className="text-slate-400">{item.name}</span>
                                  <div className="flex gap-1">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => setShowLogsDialog({ section, item })}
                                      className="h-6 w-6 p-0"
                                    >
                                      <Eye className="w-3 h-3" />
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => deleteItemMutation.mutate(item.id)}
                                      className="h-6 w-6 p-0 text-red-400"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </Button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add Section Dialog */}
      <Dialog open={showSectionDialog} onOpenChange={setShowSectionDialog}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Add New Section</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm text-slate-400 mb-2 block">Section Name</label>
              <Input
                value={newSection.name}
                onChange={(e) => setNewSection({ ...newSection, name: e.target.value })}
                placeholder="e.g., Engine Bay, Medical Equipment"
                className="bg-slate-800 border-slate-700"
              />
            </div>
            <div>
              <label className="text-sm text-slate-400 mb-2 block">Category</label>
              <Select value={newSection.category} onValueChange={(value) => setNewSection({ ...newSection, category: value })}>
                <SelectTrigger className="bg-slate-800 border-slate-700">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  <SelectItem value="Station">Station</SelectItem>
                  <SelectItem value="Apparatus">Apparatus</SelectItem>
                  <SelectItem value="Equipment">Equipment</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={() => createSectionMutation.mutate(newSection)} className="w-full">
              Create Section
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Item Dialog */}
      <Dialog open={showItemDialog} onOpenChange={setShowItemDialog}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Add Item to {selectedSection?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm text-slate-400 mb-2 block">Item Name</label>
              <Input
                value={newItem.name}
                onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                placeholder="e.g., Fire Extinguisher, First Aid Kit"
                className="bg-slate-800 border-slate-700"
              />
            </div>
            <div>
              <label className="text-sm text-slate-400 mb-2 block">Description (optional)</label>
              <Textarea
                value={newItem.description}
                onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
                placeholder="Instructions or details..."
                className="bg-slate-800 border-slate-700"
              />
            </div>
            <Button onClick={() => createItemMutation.mutate(newItem)} className="w-full">
              Add Item
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Logs Dialog */}
      <Dialog open={showLogsDialog !== null} onOpenChange={() => setShowLogsDialog(null)}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-4xl max-h-[80vh] !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>
                Logs: {showLogsDialog?.section?.name}
                {showLogsDialog?.item && ` - ${showLogsDialog.item.name}`}
              </span>
              <Button size="sm" onClick={downloadLogs} variant="outline">
                <Download className="w-4 h-4 mr-2" />
                Download CSV
              </Button>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {logs.length === 0 ? (
              <p className="text-slate-400 text-center py-8">No logs yet</p>
            ) : (
              logs.map(log => (
                <div key={log.id} className="bg-slate-800/50 rounded-lg p-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                          log.status === 'pass' ? 'bg-green-500/20 text-green-400' :
                          log.status === 'needs_attention' ? 'bg-amber-500/20 text-amber-400' :
                          'bg-red-500/20 text-red-400'
                        }`}>
                          {log.status}
                        </span>
                        <span className="text-slate-400 text-sm">{log.checked_by_name}</span>
                        <span className="text-slate-500 text-xs">({log.shift}-Shift)</span>
                      </div>
                      {log.notes && (
                        <p className="text-slate-300 text-sm mt-2">{log.notes}</p>
                      )}
                      {log.file_urls && log.file_urls.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {log.file_urls.map((url, idx) => (
                            <a
                              key={idx}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group relative"
                            >
                              {url.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                                <img src={url} alt="attachment" className="w-16 h-16 object-cover rounded border border-white/10 hover:border-white/30 transition-colors" />
                              ) : (
                                <div className="w-16 h-16 bg-slate-700 rounded border border-white/10 hover:border-white/30 transition-colors flex flex-col items-center justify-center">
                                  <FileText className="w-5 h-5 text-slate-400" />
                                  <span className="text-xs text-slate-500 mt-0.5">PDF</span>
                                </div>
                              )}
                              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity rounded flex items-center justify-center">
                                <Download className="w-5 h-5 text-white" />
                              </div>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className="text-slate-500 text-xs whitespace-nowrap">
                      {format(new Date(log.created_date), 'MMM d, yyyy h:mm a')}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}