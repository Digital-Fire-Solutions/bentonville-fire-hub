import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { BookOpen, FileText, Plus, Trash2, Download, FolderOpen, Calendar as CalendarIcon, ExternalLink, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import EventCalendar from '../components/calendar/EventCalendar';
import ResourceUploadModal from '../components/training/ResourceUploadModal';
import ScenarioGenerator from '../components/training/ScenarioGenerator';
import { format } from 'date-fns';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';

export default function Training() {
  const [currentUser, setCurrentUser] = useState(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showScenarioGen, setShowScenarioGen] = useState(false);
  const [activeCalendar, setActiveCalendar] = useState('bfd');
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const user = await base44.auth.me();
        setCurrentUser(user);
      } catch (error) {
        console.error('Failed to fetch user:', error);
      }
    };
    fetchUser();
  }, []);

  const isAdmin = currentUser?.role === 'admin';

  const { data: events = [] } = useQuery({
    queryKey: ['training-events'],
    queryFn: () => base44.entities.Event.filter({ type: 'training' }),
    staleTime: 5 * 60 * 1000
  });

  const { data: afaEvents = [] } = useQuery({
    queryKey: ['afa-events'],
    queryFn: () => base44.entities.Event.filter({ type: 'afa' }),
    staleTime: 5 * 60 * 1000
  });

  const { data: resources = [] } = useQuery({
    queryKey: ['training-resources'],
    queryFn: () => base44.entities.TrainingResource.list('-created_date'),
    staleTime: 5 * 60 * 1000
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
    <PageContainer>
      <PageHeader
        title="Training"
        subtitle="Resources & Schedule"
        icon={BookOpen}
        iconColor="bg-gradient-to-br from-emerald-500 to-teal-600"
        iconGlow="bg-emerald-500/40"
        rightContent={
          <a
            href="https://www.nwatoa.site/training-calendar/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all shadow-lg font-medium"
            >
              <CalendarIcon className="w-4 h-4" />
              <span className="hidden sm:inline">NWA TOA Calendar</span>
              <span className="sm:hidden">Calendar</span>
              <ExternalLink className="w-4 h-4" />
            </motion.button>
          </a>
        }
      />

      <ContentContainer className="space-y-8">
        {/* AI Scenario Generator */}
        <GlassCard className="bg-gradient-to-r from-purple-500/10 to-blue-500/10 border-purple-500/30">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-blue-600 rounded-xl flex items-center justify-center flex-shrink-0">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-white font-bold text-lg mb-1">AI Scenario Generator</h3>
                <p className="text-slate-300 text-sm">Generate custom EMS, Fire, and Rescue training scenarios with AI assistance</p>
              </div>
            </div>
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Button 
                onClick={() => setShowScenarioGen(true)}
                className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 shadow-lg shadow-purple-500/25"
              >
                <Sparkles className="w-4 h-4 mr-2" />
                Generate Scenario
              </Button>
            </motion.div>
          </div>
        </GlassCard>
        {/* Training Calendar */}
        <div>
          <div className="flex items-center gap-2 mb-4">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setActiveCalendar('bfd')}
              className={`px-4 py-2.5 rounded-xl font-medium transition-all shadow-lg ${
                activeCalendar === 'bfd'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-emerald-500/25'
                  : 'bg-slate-900/40 backdrop-blur-sm border border-white/10 text-slate-300 hover:border-white/20'
              }`}
            >
              BFD Training Schedule
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setActiveCalendar('afa')}
              className={`px-4 py-2.5 rounded-xl font-medium transition-all shadow-lg ${
                activeCalendar === 'afa'
                  ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-blue-500/25'
                  : 'bg-slate-900/40 backdrop-blur-sm border border-white/10 text-slate-300 hover:border-white/20'
              }`}
            >
              AFA/IFSTA Classes
            </motion.button>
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
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Button onClick={() => setShowUploadModal(true)} className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 shadow-lg shadow-emerald-500/25">
                  <Plus className="w-4 h-4 mr-2" /> Add Resource
                </Button>
              </motion.div>
            )}
          </div>

          {resources.length === 0 ? (
            <GlassCard className="text-center py-12">
              <FolderOpen className="w-16 h-16 text-slate-600 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-white mb-2">No resources yet</h3>
              <p className="text-slate-400 mb-4">Training resources will appear here</p>
              {isAdmin && (
                <Button onClick={() => setShowUploadModal(true)} className="bg-gradient-to-r from-emerald-500 to-teal-600">
                  <Plus className="w-4 h-4 mr-2" /> Upload First Resource
                </Button>
              )}
            </GlassCard>
          ) : (
            <div className="space-y-6">
              {Object.entries(groupedResources).map(([category, categoryResources]) => (
                <div key={category}>
                  <h3 className="text-lg font-semibold text-slate-300 mb-3">{category}</h3>
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {categoryResources.map((resource, index) => (
                      <GlassCard key={resource.id} delay={index * 0.03} padding="p-4">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center flex-shrink-0">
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
                        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => window.open(resource.file_url, '_blank')}
                            className="flex-1 border-white/10 text-slate-300 hover:bg-white/5 hover:border-white/20"
                          >
                            <Download className="w-4 h-4 mr-1" /> Download
                          </Button>
                          {isAdmin && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => deleteResourceMutation.mutate(resource.id)}
                              className="border-red-500/30 text-red-400 hover:bg-red-500/10"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </GlassCard>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </ContentContainer>

      <ResourceUploadModal isOpen={showUploadModal} onClose={() => setShowUploadModal(false)} />
      <ScenarioGenerator isOpen={showScenarioGen} onClose={() => setShowScenarioGen(false)} />
    </PageContainer>
  );
}