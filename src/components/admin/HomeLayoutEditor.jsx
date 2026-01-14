import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { 
  Layout, GripVertical, Eye, EyeOff, Save, RotateCcw, 
  Maximize2, Minimize2, Square, RectangleHorizontal,
  Palette, ChevronDown, ChevronRight, Loader2, Check, Upload, X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

const DEFAULT_WIDGETS = [
  { id: 'bulletin', name: 'Bulletin Board', enabled: true, size: 'full', order: 0, design: 'default' },
  { id: 'ems', name: 'EMS Protocols', enabled: true, size: 'medium', order: 1, design: 'default' },
  { id: 'fire', name: 'Fire SOGs', enabled: true, size: 'medium', order: 2, design: 'default' },
  { id: 'training', name: 'Training', enabled: true, size: 'full', order: 3, design: 'default' },
];

const SIZE_OPTIONS = [
  { value: 'small', label: 'Small', icon: Minimize2 },
  { value: 'medium', label: 'Medium', icon: Square },
  { value: 'large', label: 'Large', icon: Maximize2 },
  { value: 'full', label: 'Full Width', icon: RectangleHorizontal },
];

const DESIGN_OPTIONS = [
  { value: 'default', label: 'Default' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'compact', label: 'Compact' },
  { value: 'expanded', label: 'Expanded' },
];

function WidgetPreview({ widget }) {
  const sizeClasses = {
    small: 'w-16 h-12',
    medium: 'w-24 h-16',
    large: 'w-32 h-20',
    full: 'w-full h-16',
  };

  const designClasses = {
    default: 'bg-slate-700',
    minimal: 'bg-slate-800 border border-slate-600',
    compact: 'bg-slate-700/50',
    expanded: 'bg-gradient-to-br from-slate-700 to-slate-800',
  };

  return (
    <div className={`${sizeClasses[widget.size]} ${designClasses[widget.design]} rounded-lg flex items-center justify-center transition-all`}>
      <span className="text-xs text-slate-400 truncate px-2">{widget.name}</span>
    </div>
  );
}

function WidgetItem({ widget, index, onUpdate }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Draggable draggableId={widget.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          className={`bg-slate-800/80 border ${snapshot.isDragging ? 'border-blue-500 shadow-lg shadow-blue-500/20' : 'border-slate-700/50'} rounded-xl overflow-hidden transition-all`}
        >
          <div className="flex items-center gap-3 p-4">
            <div {...provided.dragHandleProps} className="cursor-grab active:cursor-grabbing">
              <GripVertical className="w-5 h-5 text-slate-500" />
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3">
                <span className="text-white font-medium">{widget.name}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${widget.enabled ? 'bg-green-600/20 text-green-400' : 'bg-slate-600/20 text-slate-400'}`}>
                  {widget.enabled ? 'Visible' : 'Hidden'}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                <span className="capitalize">{widget.size}</span>
                <span>•</span>
                <span className="capitalize">{widget.design}</span>
              </div>
            </div>

            <Switch
              checked={widget.enabled}
              onCheckedChange={(checked) => onUpdate({ ...widget, enabled: checked })}
            />

            <button
              onClick={() => setExpanded(!expanded)}
              className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
            >
              {expanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
            </button>
          </div>

          <AnimatePresence>
            {expanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="px-4 pb-4 pt-2 border-t border-slate-700/50 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm text-slate-400 mb-2 block">Size</label>
                      <Select value={widget.size} onValueChange={(value) => onUpdate({ ...widget, size: value })}>
                        <SelectTrigger className="bg-slate-700 border-slate-600">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-slate-800 border-slate-700 text-white">
                          {SIZE_OPTIONS.map(option => (
                            <SelectItem key={option.value} value={option.value} className="text-white">
                              <div className="flex items-center gap-2">
                                <option.icon className="w-4 h-4" />
                                {option.label}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-sm text-slate-400 mb-2 block">Design</label>
                      <Select value={widget.design} onValueChange={(value) => onUpdate({ ...widget, design: value })}>
                        <SelectTrigger className="bg-slate-700 border-slate-600">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-slate-800 border-slate-700 text-white">
                          {DESIGN_OPTIONS.map(option => (
                            <SelectItem key={option.value} value={option.value} className="text-white">
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <label className="text-sm text-slate-400 mb-2 block">Preview</label>
                    <div className="bg-slate-900 rounded-lg p-4 flex justify-center">
                      <WidgetPreview widget={widget} />
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </Draggable>
  );
}

export default function HomeLayoutEditor({ defaultCollapsed = true }) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [widgets, setWidgets] = useState(DEFAULT_WIDGETS);
  const [customization, setCustomization] = useState({
    header_text: 'Bentonville Fire Hub',
    header_subtitle: 'Fire & EMS Operations Center',
    logo_url: 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/155d70d43_CroptheBentonville.png',
    background_url: 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/0e38aa6fb_BFDStation.jpg',
    show_date_widget: true
  });
  const [hasChanges, setHasChanges] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const queryClient = useQueryClient();

  const { data: layoutConfig, isLoading } = useQuery({
    queryKey: ['home-layout-config'],
    queryFn: async () => {
      const configs = await base44.entities.HomeLayoutConfig.filter({ is_active: true });
      return configs[0] || null;
    }
  });

  const { data: appCustomization } = useQuery({
    queryKey: ['app-customization'],
    queryFn: async () => {
      const configs = await base44.entities.AppCustomization.filter({ is_active: true });
      return configs[0] || null;
    }
  });

  useEffect(() => {
    if (layoutConfig?.widgets) {
      setWidgets(layoutConfig.widgets);
    }
  }, [layoutConfig]);

  useEffect(() => {
    if (appCustomization) {
      setCustomization({
        header_text: appCustomization.header_text || 'Bentonville Fire Hub',
        header_subtitle: appCustomization.header_subtitle || 'Fire & EMS Operations Center',
        logo_url: appCustomization.logo_url,
        background_url: appCustomization.background_url,
        show_date_widget: appCustomization.show_date_widget !== false
      });
    }
  }, [appCustomization]);

  const saveMutation = useMutation({
    mutationFn: async ({ widgets: newWidgets, customization: newCustomization }) => {
      const promises = [];
      
      // Save widgets
      if (layoutConfig) {
        promises.push(base44.entities.HomeLayoutConfig.update(layoutConfig.id, { widgets: newWidgets }));
      } else {
        promises.push(base44.entities.HomeLayoutConfig.create({ widgets: newWidgets, is_active: true }));
      }
      
      // Save customization
      if (appCustomization) {
        promises.push(base44.entities.AppCustomization.update(appCustomization.id, newCustomization));
      } else {
        promises.push(base44.entities.AppCustomization.create({ ...newCustomization, is_active: true }));
      }
      
      return Promise.all(promises);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['home-layout-config']);
      queryClient.invalidateQueries(['app-customization']);
      setHasChanges(false);
      toast.success('Layout and customization saved successfully');
    }
  });

  const handleDragEnd = (result) => {
    if (!result.destination) return;

    const items = Array.from(widgets);
    const [reordered] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reordered);

    const updated = items.map((item, index) => ({ ...item, order: index }));
    setWidgets(updated);
    setHasChanges(true);
  };

  const handleWidgetUpdate = (updatedWidget) => {
    const updated = widgets.map(w => w.id === updatedWidget.id ? updatedWidget : w);
    setWidgets(updated);
    setHasChanges(true);
  };

  const handleReset = () => {
    setWidgets(DEFAULT_WIDGETS);
    setHasChanges(true);
  };

  const handleSave = () => {
    saveMutation.mutate({ widgets, customization });
  };

  const handleCustomizationChange = (field, value) => {
    setCustomization(prev => ({ ...prev, [field]: value }));
    setHasChanges(true);
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingLogo(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      handleCustomizationChange('logo_url', file_url);
      toast.success('Logo uploaded successfully');
    } catch (error) {
      console.error('Failed to upload logo:', error);
      toast.error('Failed to upload logo');
    }
    setUploadingLogo(false);
  };

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="w-full p-5 flex items-center justify-between hover:bg-slate-700/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-pink-500 to-rose-600 rounded-lg flex items-center justify-center">
            <Layout className="w-5 h-5 text-white" />
          </div>
          <div className="text-left">
            <h3 className="text-white font-semibold">Home Screen Layout</h3>
            <p className="text-slate-400 text-sm">Customize widget size, order, and design</p>
          </div>
        </div>
        {collapsed ? <ChevronRight className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
      </button>

      <AnimatePresence>
        {!collapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="p-5 pt-0 space-y-4">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
                </div>
              ) : (
                <>
                  <DragDropContext onDragEnd={handleDragEnd}>
                    <Droppable droppableId="widgets">
                      {(provided) => (
                        <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-3">
                          {widgets.sort((a, b) => a.order - b.order).map((widget, index) => (
                            <WidgetItem
                              key={widget.id}
                              widget={widget}
                              index={index}
                              onUpdate={handleWidgetUpdate}
                            />
                          ))}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </DragDropContext>

                  {/* App Customization Section */}
                  <div className="pt-6 mt-6 border-t border-slate-700/50 space-y-4">
                    <h4 className="text-white font-semibold mb-4">App Customization</h4>
                    
                    <div className="space-y-3">
                      <div>
                        <label className="text-sm text-slate-400 mb-2 block">Header Text</label>
                        <Input
                          value={customization.header_text}
                          onChange={(e) => handleCustomizationChange('header_text', e.target.value)}
                          className="bg-slate-700 border-slate-600"
                          placeholder="Bentonville Fire Hub"
                        />
                      </div>
                      
                      <div>
                        <label className="text-sm text-slate-400 mb-2 block">Header Subtitle</label>
                        <Input
                          value={customization.header_subtitle}
                          onChange={(e) => handleCustomizationChange('header_subtitle', e.target.value)}
                          className="bg-slate-700 border-slate-600"
                          placeholder="Fire & EMS Operations Center"
                        />
                      </div>
                      
                      <div>
                        <label className="text-sm text-slate-400 mb-2 block">Logo Image</label>
                        <div className="space-y-3">
                          {customization.logo_url && (
                            <div className="relative w-20 h-20 rounded-lg border-2 border-slate-600 bg-slate-700 flex items-center justify-center overflow-hidden">
                              <img src={customization.logo_url} alt="Logo" className="w-full h-full object-contain" />
                              <button
                                onClick={() => handleCustomizationChange('logo_url', '')}
                                className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
                              >
                                <X className="w-3 h-3 text-white" />
                              </button>
                            </div>
                          )}
                          <label className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg cursor-pointer transition-colors w-full">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleLogoUpload}
                              disabled={uploadingLogo}
                              className="hidden"
                            />
                            {uploadingLogo ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Upload className="w-4 h-4" />
                            )}
                            {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                          </label>
                        </div>
                      </div>
                      
                      <div>
                        <label className="text-sm text-slate-400 mb-2 block">Background Image URL</label>
                        <Input
                          value={customization.background_url}
                          onChange={(e) => handleCustomizationChange('background_url', e.target.value)}
                          className="bg-slate-700 border-slate-600"
                          placeholder="https://..."
                        />
                      </div>
                      
                      <div className="flex items-center justify-between px-3 py-2 bg-slate-700/50 rounded-lg">
                        <label className="text-sm text-white">Show Date Widget</label>
                        <Switch
                          checked={customization.show_date_widget}
                          onCheckedChange={(checked) => handleCustomizationChange('show_date_widget', checked)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-slate-700/50">
                    <Button
                      variant="outline"
                      onClick={handleReset}
                      className="border-slate-600 text-slate-300 hover:bg-slate-700"
                    >
                      <RotateCcw className="w-4 h-4 mr-2" />
                      Reset to Default
                    </Button>

                    <Button
                      onClick={handleSave}
                      disabled={!hasChanges || saveMutation.isPending}
                      className="bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700"
                    >
                      {saveMutation.isPending ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4 mr-2" />
                      )}
                      Save Layout
                    </Button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}