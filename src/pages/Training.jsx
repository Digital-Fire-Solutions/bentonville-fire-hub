import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, FileText, Plus, Trash2, Download, FolderOpen, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import EventCalendar from '../components/calendar/EventCalendar';
import ResourceUploadModal from '../components/training/ResourceUploadModal';
import { format } from 'date-fns';

export default function Training() {
  const [currentUser, setCurrentUser] = useState(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [activeCalendar, setActiveCalendar] = useState('bfd');
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const isAdmin = currentUser?.role === 'admin';

  const { data: events = [] } = useQuery({
    queryKey: ['training-events'],
    queryFn: () => base44.entities.Event.filter({ type: 'training' })
  });

  const { data: afaEvents = [] } = useQuery({
    queryKey: ['afa-events'],
    queryFn: () => base44.entities.Event.filter({ type: 'afa' })
  });

  const { data: resources = [] } = useQuery({
    queryKey: ['training-resources'],
    queryFn: () => base44.entities.TrainingResource.list('-created_date')
  });

  const addEventMutation = useMutation({
    mutationFn: (eventData) => base44.entities.Event.create({ ...eventData, type: 'training' }),
    onSuccess: () => queryClient.invalidateQueries(['training-events'])
  });

  const deleteEventMutation = useMutation({
    mutationFn: (id) => base44.entities.Event.delete(id),
    onSuccess: () => queryClient.invalidateQueries(['training-events'])
  });

  const addAfaEventMutation = useMutation({
    mutationFn: (eventData) => base44.entities.Event.create({ ...eventData, type: 'afa' }),
    onSuccess: () => queryClient.invalidateQueries(['afa-events'])
  });

  const deleteAfaEventMutation = useMutation({
    mutationFn: (id) => base44.entities.Event.delete(id),
    onSuccess: () => queryClient.invalidateQueries(['afa-events'])
  });

  const deleteResourceMutation = useMutation({
    mutationFn: (id) => base44.entities.TrainingResource.delete(id),
    onSuccess: () => queryClient.invalidateQueries(['training-resources'])
  });

  // Group resources by category
  const groupedResources = resources.reduce((acc, resource) => {
    const cat = resource.category || 'General';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(resource);
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="bg-slate-950/50 backdrop-blur-sm border-b border-slate-700/50 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <Link to={createPageUrl('Home')}>
                <button className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
                  <Home className="w-6 h-6 text-slate-400 hover:text-white" />
                </button>
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-emerald-600 rounded-lg flex items-center justify-center">
                <BookOpen className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Training</h1>
                <p className="text-slate-400 text-sm">Resources & Schedule</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Training Calendar */}
        <div>
          <div className="flex items-center gap-2 mb-4">
            <button
              onClick={() => setActiveCalendar('bfd')}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                activeCalendar === 'bfd'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-700/50 text-slate-300 hover:bg-slate-700'
              }`}
            >
              BFD Training Schedule
            </button>
            <button
              onClick={() => setActiveCalendar('afa')}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                activeCalendar === 'afa'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-700/50 text-slate-300 hover:bg-slate-700'
              }`}
            >
              AFA/IFSTA Classes
            </button>
          </div>
          {!isAdmin && (
            <p className="text-slate-400 text-sm mb-4">Only administrators can add or remove training events.</p>
          )}
          {activeCalendar === 'bfd' ? (
            <EventCalendar
              events={events}
              isAdmin={isAdmin}
              onAddEvent={(data) => addEventMutation.mutate(data)}
              onDeleteEvent={(id) => deleteEventMutation.mutate(id)}
              eventType="training"
            />
          ) : (
            <EventCalendar
              events={afaEvents}
              isAdmin={isAdmin}
              onAddEvent={(data) => addAfaEventMutation.mutate(data)}
              onDeleteEvent={(id) => deleteAfaEventMutation.mutate(id)}
              eventType="afa"
            />
          )}
        </div>

        {/* Resources Section */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-white">Training Resources</h2>
            {isAdmin && (
              <Button onClick={() => setShowUploadModal(true)} className="bg-emerald-600 hover:bg-emerald-700">
                <Plus className="w-4 h-4 mr-2" /> Add Resource
              </Button>
            )}
          </div>

          {resources.length === 0 ? (
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-8 text-center">
              <FolderOpen className="w-16 h-16 text-slate-600 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-white mb-2">No resources yet</h3>
              <p className="text-slate-400 mb-4">Training resources will appear here</p>
              {isAdmin && (
                <Button onClick={() => setShowUploadModal(true)} className="bg-emerald-600 hover:bg-emerald-700">
                  <Plus className="w-4 h-4 mr-2" /> Upload First Resource
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(groupedResources).map(([category, categoryResources]) => (
                <div key={category}>
                  <h3 className="text-lg font-semibold text-slate-300 mb-3">{category}</h3>
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {categoryResources.map((resource, index) => (
                      <motion.div
                        key={resource.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-4 hover:border-slate-600 transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-lg bg-emerald-600/20 flex items-center justify-center flex-shrink-0">
                            <FileText className="w-5 h-5 text-emerald-400" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="text-white font-medium truncate">{resource.title}</h4>
                            {resource.description && (
                              <p className="text-slate-400 text-sm line-clamp-2 mt-1">{resource.description}</p>
                            )}
                            <p className="text-slate-500 text-xs mt-2">
                              {format(new Date(resource.created_date), 'MMM d, yyyy')}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-700/50">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => window.open(resource.file_url, '_blank')}
                            className="flex-1 border-slate-600 text-slate-300 hover:bg-slate-700"
                          >
                            <Download className="w-4 h-4 mr-1" /> Download
                          </Button>
                          {isAdmin && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => deleteResourceMutation.mutate(resource.id)}
                              className="border-red-600/50 text-red-400 hover:bg-red-600/20"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ResourceUploadModal isOpen={showUploadModal} onClose={() => setShowUploadModal(false)} />
    </div>
  );
}