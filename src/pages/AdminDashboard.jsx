import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { 
  ArrowLeft, FileText, Users, MessageCircle, Lightbulb, 
  Activity, Clock, TrendingUp, AlertTriangle, Bell,
  Flame, Plus, Settings, Calendar, BookOpen
} from 'lucide-react';
import { format, subDays, isAfter } from 'date-fns';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import PendingSuggestionsWidget from '../components/admin/PendingSuggestionsWidget';
import RecentActivityWidget from '../components/admin/RecentActivityWidget';

export default function AdminDashboard() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const { data: protocols = [] } = useQuery({
    queryKey: ['all-protocols'],
    queryFn: () => base44.entities.Protocol.list()
  });

  const { data: users = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: () => base44.entities.User.list()
  });

  const { data: suggestions = [] } = useQuery({
    queryKey: ['all-suggestions'],
    queryFn: () => base44.entities.ProtocolSuggestion.list('-created_date')
  });

  const { data: comments = [] } = useQuery({
    queryKey: ['all-comments'],
    queryFn: () => base44.entities.ProtocolComment.list('-created_date')
  });

  const { data: bulletins = [] } = useQuery({
    queryKey: ['all-bulletins'],
    queryFn: () => base44.entities.Bulletin.filter({ is_active: true })
  });

  const { data: events = [] } = useQuery({
    queryKey: ['all-events'],
    queryFn: () => base44.entities.Event.list()
  });

  const { data: trainingResources = [] } = useQuery({
    queryKey: ['all-training'],
    queryFn: () => base44.entities.TrainingResource.list()
  });

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      if (user?.role !== 'admin') {
        window.location.href = createPageUrl('Home');
        return;
      }
      setCurrentUser(user);
      setIsLoading(false);
    };
    fetchUser();
  }, []);

  // Calculate metrics
  const emsProtocols = protocols.filter(p => p.type === 'EMS');
  const fireProtocols = protocols.filter(p => p.type === 'Fire');
  const pendingSuggestions = suggestions.filter(s => s.status === 'pending');
  const recentComments = comments.filter(c => isAfter(new Date(c.created_date), subDays(new Date(), 7)));
  const recentSuggestions = suggestions.filter(s => isAfter(new Date(s.created_date), subDays(new Date(), 7)));

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-white">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <div className="bg-slate-950/50 backdrop-blur-sm border-b border-slate-700/50 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link to={createPageUrl('Home')}>
                <button className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
                  <ArrowLeft className="w-6 h-6 text-slate-400 hover:text-white" />
                </button>
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-white">Admin Dashboard</h1>
                <p className="text-slate-400 text-sm">Overview & Management</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Link to={createPageUrl('Settings')}>
                <Button variant="outline" className="border-slate-600 text-slate-300 hover:bg-slate-700">
                  <Settings className="w-4 h-4 mr-2" /> Settings
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <Card className="bg-slate-800/50 border-slate-700/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-600/20 flex items-center justify-center">
                    <Activity className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{emsProtocols.length}</p>
                    <p className="text-slate-400 text-sm">EMS Protocols</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
            <Card className="bg-slate-800/50 border-slate-700/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-orange-600/20 flex items-center justify-center">
                    <Flame className="w-5 h-5 text-orange-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{fireProtocols.length}</p>
                    <p className="text-slate-400 text-sm">Fire SOGs</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Card className="bg-slate-800/50 border-slate-700/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-green-600/20 flex items-center justify-center">
                    <Users className="w-5 h-5 text-green-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{users.length}</p>
                    <p className="text-slate-400 text-sm">Users</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
            <Card className="bg-slate-800/50 border-slate-700/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-600/20 flex items-center justify-center">
                    <Lightbulb className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{pendingSuggestions.length}</p>
                    <p className="text-slate-400 text-sm">Pending Reviews</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Quick Actions */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ delay: 0.3 }}
          className="mb-8"
        >
          <h2 className="text-lg font-semibold text-white mb-4">Quick Actions</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Link to={createPageUrl('EMSProtocols')}>
              <Button className="w-full bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-600/30">
                <Plus className="w-4 h-4 mr-2" /> Add EMS Protocol
              </Button>
            </Link>
            <Link to={createPageUrl('FireSOGs')}>
              <Button className="w-full bg-orange-600/20 hover:bg-orange-600/30 text-orange-400 border border-orange-600/30">
                <Plus className="w-4 h-4 mr-2" /> Add Fire SOG
              </Button>
            </Link>
            <Link to={createPageUrl('Events')}>
              <Button className="w-full bg-purple-600/20 hover:bg-purple-600/30 text-purple-400 border border-purple-600/30">
                <Calendar className="w-4 h-4 mr-2" /> Manage Events
              </Button>
            </Link>
            <Link to={createPageUrl('Training')}>
              <Button className="w-full bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-600/30">
                <BookOpen className="w-4 h-4 mr-2" /> Training Resources
              </Button>
            </Link>
          </div>
        </motion.div>

        {/* Main Content Grid */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Pending Suggestions */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
            <PendingSuggestionsWidget suggestions={pendingSuggestions} currentUser={currentUser} />
          </motion.div>

          {/* Recent Activity */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
            <RecentActivityWidget comments={recentComments} suggestions={recentSuggestions} />
          </motion.div>
        </div>

        {/* Additional Stats */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ delay: 0.45 }}
          className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4"
        >
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-4 text-center">
              <MessageCircle className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              <p className="text-xl font-bold text-white">{recentComments.length}</p>
              <p className="text-slate-400 text-xs">Comments (7 days)</p>
            </CardContent>
          </Card>
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-4 text-center">
              <Bell className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              <p className="text-xl font-bold text-white">{bulletins.length}</p>
              <p className="text-slate-400 text-xs">Active Bulletins</p>
            </CardContent>
          </Card>
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-4 text-center">
              <Calendar className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              <p className="text-xl font-bold text-white">{events.length}</p>
              <p className="text-slate-400 text-xs">Events</p>
            </CardContent>
          </Card>
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-4 text-center">
              <BookOpen className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              <p className="text-xl font-bold text-white">{trainingResources.length}</p>
              <p className="text-slate-400 text-xs">Training Resources</p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}