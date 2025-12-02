import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Activity, Flame, BookOpen } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <div className="bg-slate-950/50 backdrop-blur-sm border-b border-slate-700/50">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-red-600 rounded-lg flex items-center justify-center">
              <Flame className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">Protocol Access</h1>
              <p className="text-slate-400 text-sm">Fire & EMS Department</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-3 md:px-4 py-4 md:py-16 h-[calc(100vh-88px)] flex flex-col justify-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-6 md:mb-12"
        >
          <h2 className="text-2xl md:text-5xl font-bold text-white mb-2 md:mb-4">
            Select Division
          </h2>
          <p className="text-slate-400 text-sm md:text-lg">
            Quick access to protocols and SOGs
          </p>
        </motion.div>

        <div className="grid grid-cols-2 gap-2 md:gap-8 max-w-5xl mx-auto flex-1 max-h-[50vh] md:max-h-none md:flex-none">
          {/* EMS Button */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <Link to={createPageUrl('EMSProtocols')}>
              <div className="group relative overflow-hidden rounded-xl md:rounded-2xl bg-gradient-to-br from-blue-600 to-blue-700 p-0.5 md:p-1 hover:shadow-2xl hover:shadow-blue-600/30 transition-all duration-300 h-full">
                <div className="relative bg-slate-900/90 rounded-xl p-4 md:p-12 h-full backdrop-blur-sm flex items-center justify-center">
                  <div className="absolute inset-0 bg-gradient-to-br from-blue-600/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                  <div className="relative z-10 flex flex-col items-center text-center">
                    <div className="w-16 h-16 md:w-24 md:h-24 mb-3 md:mb-6 rounded-xl md:rounded-2xl bg-blue-600/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                      <Activity className="w-8 h-8 md:w-12 md:h-12 text-blue-500" />
                    </div>
                    <h3 className="text-3xl md:text-4xl font-bold text-white mb-1 md:mb-3">EMS</h3>
                    <p className="text-slate-400 text-sm md:text-lg">Protocols</p>
                  </div>
                </div>
              </div>
            </Link>
          </motion.div>

          {/* Fire Button */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <Link to={createPageUrl('FireSOGs')}>
              <div className="group relative overflow-hidden rounded-xl md:rounded-2xl bg-gradient-to-br from-red-600 to-red-700 p-0.5 md:p-1 hover:shadow-2xl hover:shadow-red-600/30 transition-all duration-300 h-full">
                <div className="relative bg-slate-900/90 rounded-xl p-4 md:p-12 h-full backdrop-blur-sm flex items-center justify-center">
                  <div className="absolute inset-0 bg-gradient-to-br from-red-600/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                  <div className="relative z-10 flex flex-col items-center text-center">
                    <div className="w-16 h-16 md:w-24 md:h-24 mb-3 md:mb-6 rounded-xl md:rounded-2xl bg-red-600/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                      <Flame className="w-8 h-8 md:w-12 md:h-12 text-red-500" />
                    </div>
                    <h3 className="text-3xl md:text-4xl font-bold text-white mb-1 md:mb-3">Fire</h3>
                    <p className="text-slate-400 text-sm md:text-lg">SOGs</p>
                  </div>
                </div>
              </div>
            </Link>
          </motion.div>
        </div>

        {/* Training Button */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="max-w-5xl mx-auto mt-2 md:mt-8 w-full"
        >
          <Link to={createPageUrl('Training')} className="block">
            <div className="group relative overflow-hidden rounded-xl md:rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-700 p-0.5 md:p-1 hover:shadow-2xl hover:shadow-emerald-600/30 transition-all duration-300">
              <div className="relative bg-slate-900/90 rounded-xl p-4 md:p-6 backdrop-blur-sm">
                <div className="absolute inset-0 bg-gradient-to-br from-emerald-600/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                <div className="relative z-10 flex items-center justify-center gap-3 md:gap-4">
                  <div className="w-12 h-12 md:w-14 md:h-14 rounded-xl bg-emerald-600/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                    <BookOpen className="w-6 h-6 md:w-7 md:h-7 text-emerald-500" />
                  </div>
                  <div className="text-left">
                    <h3 className="text-2xl md:text-2xl font-bold text-white">Training</h3>
                    <p className="text-slate-400 text-sm md:text-sm">Resources & Materials</p>
                  </div>
                </div>
              </div>
            </div>
          </Link>
        </motion.div>
      </div>
    </div>
  );
}