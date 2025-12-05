import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Activity, Flame, Search, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Input } from '@/components/ui/input';
import FavoriteButton from '../components/protocols/FavoriteButton';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';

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
    <PageContainer>
      <PageHeader
        title={section}
        subtitle={`${type} Protocols`}
        icon={type === 'EMS' ? Activity : Flame}
        iconColor={type === 'EMS' ? 'bg-gradient-to-br from-blue-500 to-blue-700' : 'bg-gradient-to-br from-orange-500 to-red-600'}
        iconGlow={type === 'EMS' ? 'bg-blue-500/40' : 'bg-orange-500/40'}
        showBack={true}
        backUrl={backUrl}
      />

      <ContentContainer>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8"
        >
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">Select a Subcategory</h2>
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
              className="pl-12 bg-slate-900/40 backdrop-blur-sm border-white/10 text-white placeholder:text-slate-400 h-12 text-lg rounded-xl focus:border-white/20"
            />
          </div>
        </motion.div>

        {sectionLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
          </div>
        ) : filteredSubcategories.length === 0 ? (
          <GlassCard className="text-center py-16">
            <p className="text-slate-400">No subcategories found for this section.</p>
          </GlassCard>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSubcategories.map((subcategory, index) => (
              <GlassCard key={subcategory} delay={index * 0.03} padding="p-5">
                <div className="flex items-center justify-between">
                  <Link 
                    to={`${createPageUrl('ProtocolSection')}?type=${type}&section=${encodeURIComponent(section)}&subcategory=${encodeURIComponent(subcategory)}`}
                    className="flex-1"
                  >
                    <h3 className="text-lg font-semibold text-white hover:text-slate-200 transition-colors">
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
                      <ChevronRight className="w-5 h-5 text-slate-500 hover:text-white hover:translate-x-1 transition-all duration-300" />
                    </Link>
                  </div>
                </div>
              </GlassCard>
            ))}
          </div>
        )}
      </ContentContainer>
    </PageContainer>
  );
}