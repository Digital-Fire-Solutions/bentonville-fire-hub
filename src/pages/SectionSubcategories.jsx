import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, Activity, Flame, Search, Home, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Input } from '@/components/ui/input';
import FavoriteButton from '../components/protocols/FavoriteButton';

export default function SectionSubcategories() {
  const location = useLocation();
  const urlParams = new URLSearchParams(location.search);
  const type = urlParams.get('type') || 'EMS';
  const section = urlParams.get('section') || '';
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  // Fetch the section from the database
  const { data: sectionData, isLoading: sectionLoading } = useQuery({
    queryKey: ['section-detail', type, section],
    queryFn: async () => {
      const sections = await base44.entities.Section.filter({ type, name: section });
      if (sections.length > 0) {
        return sections[0];
      }
      return { icon: '📁', color: 'from-slate-600 to-slate-700', subcategories: [] };
    }
  });

  const { data: preferences } = useQuery({
    queryKey: ['user-preferences', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email
  });

  const favoriteSubcategories = preferences?.favorite_subcategories || [];

  const updateFavoritesMutation = useMutation({
    mutationFn: async (data) => {
      if (preferences?.id) {
        return base44.entities.UserPreferences.update(preferences.id, data);
      } else {
        return base44.entities.UserPreferences.create(data);
      }
    },
    onSuccess: () => queryClient.invalidateQueries(['user-preferences'])
  });

  const toggleSubcategoryFavorite = (subcategory) => {
    const subcategoryId = `${type}-${section}-${subcategory}`;
    const newFavorites = favoriteSubcategories.includes(subcategoryId)
      ? favoriteSubcategories.filter(id => id !== subcategoryId)
      : [...favoriteSubcategories, subcategoryId];
    updateFavoritesMutation.mutate({ favorite_subcategories: newFavorites });
  };
  
  const backUrl = type === 'EMS' ? createPageUrl('EMSProtocols') : createPageUrl('FireSOGs');
  const typeColor = type === 'EMS' ? 'red' : 'orange';

  const subcategories = sectionData?.subcategories || [];
  const filteredSubcategories = subcategories.filter(sub =>
    sub.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <div className="bg-slate-950/50 backdrop-blur-sm border-b border-slate-700/50 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <Link to={createPageUrl('Home')}>
                <button className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
                  <Home className="w-6 h-6 text-slate-400 hover:text-white" />
                </button>
              </Link>
              <Link to={backUrl}>
                <button className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
                  <ArrowLeft className="w-6 h-6 text-slate-400 hover:text-white" />
                </button>
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <div className={`w-12 h-12 bg-${typeColor}-600 rounded-lg flex items-center justify-center`}
                   style={{ backgroundColor: type === 'EMS' ? '#dc2626' : '#ea580c' }}>
                {type === 'EMS' ? (
                  <Activity className="w-7 h-7 text-white" />
                ) : (
                  <Flame className="w-7 h-7 text-white" />
                )}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">{section}</h1>
                <p className="text-slate-400 text-sm">{type} Protocols</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8"
        >
          <h2 className="text-3xl font-bold text-white mb-2">Select a Subcategory</h2>
          <p className="text-slate-400">Choose a subcategory to view protocols</p>
        </motion.div>

        {/* Search Bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="relative max-w-2xl">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <Input
              type="text"
              placeholder="Search subcategories..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12 bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-400 h-12 text-lg"
            />
          </div>
        </motion.div>

        {sectionLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
          </div>
        ) : filteredSubcategories.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-slate-400">No subcategories found for this section.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSubcategories.map((subcategory, index) => (
              <motion.div
                key={subcategory}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: index * 0.05 }}
              >
                <div className="group relative overflow-hidden rounded-xl bg-slate-800/50 border border-slate-700/50 hover:border-slate-600 transition-all duration-300 hover:shadow-xl hover:shadow-slate-900/50">
                  <div className={`absolute inset-0 bg-gradient-to-br ${sectionData?.color || 'from-slate-600 to-slate-700'} opacity-0 group-hover:opacity-10 transition-opacity duration-300`}></div>
                  
                  <div className="relative p-5">
                    <div className="flex items-center justify-between">
                      <Link 
                        to={`${createPageUrl('ProtocolSection')}?type=${type}&section=${encodeURIComponent(section)}&subcategory=${encodeURIComponent(subcategory)}`}
                        className="flex-1"
                      >
                        <h3 className="text-lg font-semibold text-white group-hover:text-white transition-colors">
                          {subcategory}
                        </h3>
                      </Link>
                      <div className="flex items-center gap-2">
                        <FavoriteButton
                          isFavorite={favoriteSubcategories.includes(`${type}-${section}-${subcategory}`)}
                          onToggle={() => toggleSubcategoryFavorite(subcategory)}
                          size="sm"
                        />
                        <Link to={`${createPageUrl('ProtocolSection')}?type=${type}&section=${encodeURIComponent(section)}&subcategory=${encodeURIComponent(subcategory)}`}>
                          <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-white group-hover:translate-x-1 transition-all duration-300" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}