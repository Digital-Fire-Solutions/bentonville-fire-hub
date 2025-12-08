import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, GripVertical, X, Save, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'framer-motion';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

const DEFAULT_COLORS = [
  'from-blue-600 to-blue-700',
  'from-cyan-600 to-cyan-700',
  'from-red-600 to-red-700',
  'from-green-600 to-green-700',
  'from-purple-600 to-purple-700',
  'from-orange-600 to-orange-700',
  'from-pink-600 to-pink-700',
  'from-indigo-600 to-indigo-700',
  'from-emerald-600 to-emerald-700',
  'from-amber-600 to-amber-700',
  'from-teal-600 to-teal-700',
  'from-rose-600 to-rose-700',
];

const COMMON_EMOJIS = ['📋', '🫁', '❤️', '🏥', '🧠', '🩹', '🤰', '🧸', '💊', '📚', '🔥', '🚒', '⚠️', '🏠', '🛡️', '🔧', '📝', '🎯', '⭐', '🔍'];

export default function SectionManager({ type = 'EMS', entityType = 'Section' }) {
  const queryClient = useQueryClient();
  const [editingSection, setEditingSection] = useState(null);
  const [isAdding, setIsAdding] = useState(false);
  const [expandedSection, setExpandedSection] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState({ open: false, id: null, name: '' });
  const [newSection, setNewSection] = useState({
    name: '',
    icon: '📋',
    color: DEFAULT_COLORS[0],
    type: type,
    subcategories: [],
    order: 0
  });

  const { data: sections = [], isLoading } = useQuery({
    queryKey: [entityType === 'ChecklistSection' ? 'checklist-sections' : 'sections', type],
    queryFn: async () => {
      if (entityType === 'ChecklistSection') {
        const all = await base44.entities.ChecklistSection.filter({ category: type, is_active: true });
        return all.sort((a, b) => (a.order || 0) - (b.order || 0));
      } else {
        const all = await base44.entities.Section.filter({ type });
        return all.sort((a, b) => (a.order || 0) - (b.order || 0));
      }
    }
  });

  const createMutation = useMutation({
    mutationFn: (data) => {
      if (entityType === 'ChecklistSection') {
        return base44.entities.ChecklistSection.create({ 
          name: data.name, 
          category: type,
          order: data.order,
          is_active: true
        });
      } else {
        return base44.entities.Section.create(data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries([entityType === 'ChecklistSection' ? 'checklist-sections' : 'sections', type]);
      setIsAdding(false);
      setNewSection({ name: '', icon: '📋', color: DEFAULT_COLORS[0], type, subcategories: [], order: sections.length });
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => {
      if (entityType === 'ChecklistSection') {
        return base44.entities.ChecklistSection.update(id, { name: data.name, order: data.order });
      } else {
        return base44.entities.Section.update(id, data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries([entityType === 'ChecklistSection' ? 'checklist-sections' : 'sections']);
      setEditingSection(null);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => {
      if (entityType === 'ChecklistSection') {
        return base44.entities.ChecklistSection.delete(id);
      } else {
        return base44.entities.Section.delete(id);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries([entityType === 'ChecklistSection' ? 'checklist-sections' : 'sections', type]);
      setDeleteConfirm({ open: false, id: null, name: '' });
    }
  });

  const handleSaveNew = () => {
    if (!newSection.name.trim()) return;
    createMutation.mutate({ ...newSection, order: sections.length });
  };

  const handleUpdate = (section) => {
    const { id, created_date, updated_date, created_by, ...data } = section;
    updateMutation.mutate({ id: section.id, data });
  };

  const handleAddSubcategory = (section, newSub) => {
    if (!newSub.trim()) return;
    const newSubcategories = [...(section.subcategories || []), newSub.trim()];
    updateMutation.mutate({ id: section.id, data: { subcategories: newSubcategories } });
  };

  const handleRemoveSubcategory = (section, index) => {
    const newSubcategories = section.subcategories.filter((_, i) => i !== index);
    updateMutation.mutate({ id: section.id, data: { subcategories: newSubcategories } });
  };

  const handleDragEnd = async (result) => {
    if (!result.destination) return;
    
    const sourceIndex = result.source.index;
    const destIndex = result.destination.index;
    
    if (sourceIndex === destIndex) return;
    
    const reordered = Array.from(sections);
    const [removed] = reordered.splice(sourceIndex, 1);
    reordered.splice(destIndex, 0, removed);
    
    // Update all affected sections with new order
    const updates = reordered.map((section, index) => {
      if (entityType === 'ChecklistSection') {
        return base44.entities.ChecklistSection.update(section.id, { order: index });
      } else {
        return base44.entities.Section.update(section.id, { order: index });
      }
    });
    
    await Promise.all(updates);
    queryClient.invalidateQueries([entityType === 'ChecklistSection' ? 'checklist-sections' : 'sections', type]);
  };

  const typeColor = type === 'EMS' ? 'blue' : 'orange';

  const isChecklistType = entityType === 'ChecklistSection';

  return (
    <div className="space-y-4 overflow-x-hidden">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
        <h3 className="text-lg font-semibold text-white">{type} {isChecklistType ? 'Checklist Sections' : 'Sections'}</h3>
        <Button
          onClick={() => setIsAdding(true)}
          size="sm"
          className={`bg-${typeColor}-600 hover:bg-${typeColor}-700`}
        >
          <Plus className="w-4 h-4 mr-2" /> Add Section
        </Button>
      </div>

      {/* Add New Section Form */}
      <AnimatePresence>
        {isAdding && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-slate-800 border border-slate-700 rounded-xl p-4 mb-4"
          >
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-medium text-white">New Section</h4>
              <button onClick={() => setIsAdding(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="grid gap-4">
              <div>
                <label className="text-sm text-slate-400 mb-1 block">Name</label>
                <Input
                  value={newSection.name}
                  onChange={(e) => setNewSection({ ...newSection, name: e.target.value })}
                  placeholder="Section name"
                  className="bg-slate-700 border-slate-600 text-white"
                />
              </div>
              
              {!isChecklistType && (
                <>
                  <div>
                    <label className="text-sm text-slate-400 mb-1 block">Icon</label>
                    <div className="flex flex-wrap gap-2">
                      {COMMON_EMOJIS.map(emoji => (
                        <button
                          key={emoji}
                          onClick={() => setNewSection({ ...newSection, icon: emoji })}
                          className={`w-10 h-10 rounded-lg text-xl flex items-center justify-center transition-all ${
                            newSection.icon === emoji ? 'bg-blue-600 ring-2 ring-blue-400' : 'bg-slate-700 hover:bg-slate-600'
                          }`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  <div>
                    <label className="text-sm text-slate-400 mb-1 block">Color</label>
                    <div className="flex flex-wrap gap-2">
                      {DEFAULT_COLORS.map(color => (
                        <button
                          key={color}
                          onClick={() => setNewSection({ ...newSection, color })}
                          className={`w-10 h-10 rounded-lg bg-gradient-to-br ${color} transition-all ${
                            newSection.color === color ? 'ring-2 ring-white scale-110' : 'hover:scale-105'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </>
              )}
              
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsAdding(false)}>Cancel</Button>
                <Button onClick={handleSaveNew} disabled={!newSection.name.trim()}>
                  <Save className="w-4 h-4 mr-2" /> Create Section
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sections List */}
      {isLoading ? (
        <div className="text-center py-8 text-slate-400">Loading sections...</div>
      ) : sections.length === 0 ? (
        <div className="text-center py-8 text-slate-400">
          No custom sections yet. Add your first section above.
        </div>
      ) : (
        <DragDropContext onDragEnd={handleDragEnd}>
          <Droppable droppableId={`sections-${type}`}>
            {(provided) => (
              <div 
                className="space-y-2"
                {...provided.droppableProps}
                ref={provided.innerRef}
              >
                {sections.map((section, index) => (
                  <Draggable key={section.id} draggableId={section.id} index={index}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        className={`bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden ${
                          snapshot.isDragging ? 'shadow-lg ring-2 ring-blue-500' : ''
                        }`}
                      >
                        {editingSection?.id === section.id ? (
                          <div className="p-4">
                            <div className="grid gap-4">
                              <Input
                                value={editingSection.name}
                                onChange={(e) => setEditingSection({ ...editingSection, name: e.target.value })}
                                className="bg-slate-700 border-slate-600 text-white"
                              />
                              {!isChecklistType && (
                                <>
                                  <div className="flex flex-wrap gap-2">
                                    {COMMON_EMOJIS.map(emoji => (
                                      <button
                                        key={emoji}
                                        onClick={() => setEditingSection({ ...editingSection, icon: emoji })}
                                        className={`w-8 h-8 rounded text-lg flex items-center justify-center ${
                                          editingSection.icon === emoji ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600'
                                        }`}
                                      >
                                        {emoji}
                                      </button>
                                    ))}
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    {DEFAULT_COLORS.map(color => (
                                      <button
                                        key={color}
                                        onClick={() => setEditingSection({ ...editingSection, color })}
                                        className={`w-8 h-8 rounded bg-gradient-to-br ${color} ${
                                          editingSection.color === color ? 'ring-2 ring-white' : ''
                                        }`}
                                      />
                                    ))}
                                  </div>
                                </>
                              )}
                              <div className="flex justify-end gap-2">
                                <Button variant="outline" size="sm" onClick={() => setEditingSection(null)}>Cancel</Button>
                                <Button size="sm" onClick={() => handleUpdate(editingSection)}>Save</Button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="p-4 flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div
                                  {...provided.dragHandleProps}
                                  className="p-1 text-slate-500 hover:text-slate-300 cursor-grab active:cursor-grabbing"
                                >
                                  <GripVertical className="w-5 h-5" />
                                </div>
                                {!isChecklistType && (
                                  <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${section.color} flex items-center justify-center text-xl`}>
                                    {section.icon}
                                  </div>
                                )}
                                <div>
                                  <h4 className="font-medium text-white">{section.name}</h4>
                                  {!isChecklistType && (
                                    <p className="text-xs text-slate-400">{section.subcategories?.length || 0} subcategories</p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {!isChecklistType && (
                                  <button
                                    onClick={() => setExpandedSection(expandedSection === section.id ? null : section.id)}
                                    className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg"
                                  >
                                    {expandedSection === section.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                  </button>
                                )}
                                <button
                                  onClick={() => setEditingSection(section)}
                                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setDeleteConfirm({ open: true, id: section.id, name: section.name })}
                                  className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-600/20 rounded-lg"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            
                            {/* Subcategories */}
                            {!isChecklistType && (
                              <AnimatePresence>
                                {expandedSection === section.id && (
                                  <motion.div
                                    initial={{ height: 0 }}
                                    animate={{ height: 'auto' }}
                                    exit={{ height: 0 }}
                                    className="overflow-hidden border-t border-slate-700"
                                  >
                                    <div className="p-4 bg-slate-900/50">
                                      <SubcategoryManager
                                        section={section}
                                        onAdd={(sub) => handleAddSubcategory(section, sub)}
                                        onRemove={(index) => handleRemoveSubcategory(section, index)}
                                      />
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteConfirm.open} onOpenChange={(open) => setDeleteConfirm({ ...deleteConfirm, open })}>
        <AlertDialogContent className="bg-slate-900 border-slate-700">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Delete Section</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              Are you sure you want to delete "{deleteConfirm.name}"? This action cannot be undone and will remove the section along with its subcategories.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-slate-800 border-slate-700 text-white hover:bg-slate-700">Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => deleteMutation.mutate(deleteConfirm.id)}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SubcategoryManager({ section, onAdd, onRemove }) {
  const [newSub, setNewSub] = useState('');
  const [dragOverSub, setDragOverSub] = useState(null);
  const [uploading, setUploading] = useState(null);
  const [deleteSubConfirm, setDeleteSubConfirm] = useState({ open: false, index: null, name: '' });
  const queryClient = useQueryClient();

  const handleDrop = async (e, subcategory) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverSub(null);
    
    const files = Array.from(e.dataTransfer.files).filter(f => f.type === 'application/pdf');
    if (files.length === 0) return;
    
    setUploading(subcategory);
    
    for (const file of files) {
      try {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        const title = file.name.replace('.pdf', '').replace(/_/g, ' ').replace(/-/g, ' ');
        
        await base44.entities.Protocol.create({
          title,
          file_url,
          file_name: file.name,
          type: section.type,
          section: section.name,
          subcategory: subcategory,
          order: 0
        });
      } catch (error) {
        console.error('Upload failed:', error);
      }
    }
    
    setUploading(null);
    queryClient.invalidateQueries(['protocols']);
  };

  const handleDragOver = (e, subcategory) => {
    e.preventDefault();
    setDragOverSub(subcategory);
  };

  const handleDragLeave = () => {
    setDragOverSub(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          value={newSub}
          onChange={(e) => setNewSub(e.target.value)}
          placeholder="Add subcategory..."
          className="bg-slate-700 border-slate-600 text-white text-sm"
          onKeyPress={(e) => {
            if (e.key === 'Enter') {
              onAdd(newSub);
              setNewSub('');
            }
          }}
        />
        <Button size="sm" onClick={() => { 
          if (newSub.trim()) {
            onAdd(newSub.trim()); 
            setNewSub(''); 
          }
        }} disabled={!newSub.trim()}>
          <Plus className="w-4 h-4" />
        </Button>
      </div>
      <p className="text-xs text-slate-500">Drop PDF files onto subcategories to upload protocols</p>
      <div className="flex flex-wrap gap-2">
        {(section.subcategories || []).map((sub, index) => (
          <div
            key={index}
            onDrop={(e) => handleDrop(e, sub)}
            onDragOver={(e) => handleDragOver(e, sub)}
            onDragLeave={handleDragLeave}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm transition-all ${
              dragOverSub === sub 
                ? 'bg-blue-600 ring-2 ring-blue-400 text-white' 
                : uploading === sub
                ? 'bg-green-600/50 text-green-200'
                : 'bg-slate-700 text-slate-200'
            }`}
          >
            {uploading === sub ? (
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 border-2 border-green-300 border-t-transparent rounded-full animate-spin" />
                Uploading...
              </span>
            ) : (
              <>
                {sub}
                <button onClick={() => setDeleteSubConfirm({ open: true, index, name: sub })} className="text-slate-400 hover:text-red-400 ml-1">
                  <X className="w-3 h-3" />
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      {/* Delete Subcategory Confirmation Dialog */}
      <AlertDialog open={deleteSubConfirm.open} onOpenChange={(open) => setDeleteSubConfirm({ ...deleteSubConfirm, open })}>
        <AlertDialogContent className="bg-slate-900 border-slate-700">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Delete Subcategory</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              Are you sure you want to delete "{deleteSubConfirm.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-slate-800 border-slate-700 text-white hover:bg-slate-700">Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => {
                onRemove(deleteSubConfirm.index);
                setDeleteSubConfirm({ open: false, index: null, name: '' });
              }}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}