import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { ArrowLeft, Flame, Search } from 'lucide-react';
import { motion } from 'framer-motion';
import { Input } from '@/components/ui/input';
import SectionCard from '../components/protocols/SectionCard';

const FIRE_SECTIONS = [
  { name: 'Operations', icon: '🚒', color: 'from-orange-600 to-orange-700' },
  { name: 'Safety', icon: '⚠️', color: 'from-yellow-600 to-yellow-700' },
  { name: 'Equipment', icon: '🔧', color: 'from-slate-600 to-slate-700' },
  { name: 'Training', icon: '📖', color: 'from-blue-600 to-blue-700' },
  { name: 'Administration', icon: '📁', color: 'from-indigo-600 to-indigo-700' },
  { name: 'Incident Command', icon: '👨‍🚒', color: 'from-red-600 to-red-700' }
];

export default function FireSOGs() {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredSections = FIRE_SECTIONS.filter(section =>
    section.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <div className="bg-slate-950/50 backdrop-blur-sm border-b border-slate-700/50 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link to={createPageUrl('Home')}>
                <button className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
                  <ArrowLeft className="w-6 h-6 text-slate-400 hover:text-white" />
                </button>
              </Link>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-orange-600 rounded-lg flex items-center justify-center">
                  <Flame className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-white tracking-tight">Fire SOGs</h1>
                  <p className="text-slate-400 text-sm">Standard Operating Guidelines</p>
                </div>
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
          <h2 className="text-3xl font-bold text-white mb-2">Select a Section</h2>
          <p className="text-slate-400">Choose an SOG category to view documents</p>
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
              placeholder="Search sections..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12 bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-400 h-12 text-lg"
            />
          </div>
        </motion.div>

        {filteredSections.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredSections.map((section, index) => (
              <SectionCard
                key={section.name}
                section={section}
                type="Fire"
                index={index}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <Search className="w-16 h-16 text-slate-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">No results found</h3>
            <p className="text-slate-400">Try a different search term</p>
          </div>
        )}
      </div>
    </div>
  );
}