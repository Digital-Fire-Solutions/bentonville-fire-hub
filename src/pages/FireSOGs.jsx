import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { ArrowLeft, Flame } from 'lucide-react';
import { motion } from 'framer-motion';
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

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FIRE_SECTIONS.map((section, index) => (
            <SectionCard
              key={section.name}
              section={section}
              type="Fire"
              index={index}
            />
          ))}
        </div>
      </div>
    </div>
  );
}