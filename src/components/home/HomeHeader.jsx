import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { motion } from 'framer-motion';
import { Flame, Calendar, Cloud, Settings, Loader2 } from 'lucide-react';
import NotificationBell from '../notifications/NotificationBell';

export default function HomeHeader({ isAdmin, currentUser, appCustomization, burnStatus, hasActiveAlert, isHoliday, decorations }) {
  const headerText = appCustomization?.header_text || 'Bentonville Fire Hub';
  const headerSubtitle = appCustomization?.header_subtitle || 'Fire & EMS Operations Center';
  const logoUrl = appCustomization?.logo_url || 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/155d70d43_CroptheBentonville.png';

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className={`sticky top-0 z-[10000] backdrop-blur-xl border-b border-white/10 shadow-2xl shadow-black/20 ${isHoliday ? decorations.headerOverlay : ''} bg-gradient-to-r ${decorations.headerBg || 'from-slate-950/60 to-slate-900/60'}`}
    >
      <div className="max-w-7xl mx-auto px-6 py-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex flex-col items-center gap-1.5">
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-br from-amber-500/30 to-orange-500/30 rounded-xl blur-lg" />
                <img src={logoUrl} alt="Logo" loading="eager" className="relative w-14 h-14 rounded-xl object-contain border border-white/10 shadow-lg" />
              </div>
              {isAdmin && (
                <Link to={createPageUrl('AdminDashboard')}>
                  <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="px-2.5 py-1 bg-gradient-to-r from-purple-600/30 to-indigo-600/30 hover:from-purple-600/40 hover:to-indigo-600/40 rounded-md text-xs font-medium text-purple-300 border border-purple-500/30 transition-all duration-300 shadow-lg shadow-purple-500/10">
                    Admin
                  </motion.button>
                </Link>
              )}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">{headerText}</h1>
              <p className="text-slate-400 text-sm font-medium">{headerSubtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-2 flex-wrap justify-end">
            <motion.a
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
              href="https://gis.bentonvillear.com/portal/apps/webappviewer/index.html?id=4089e936c5ad4e93a9c1af0f46adfc28"
              target="_blank" rel="noopener noreferrer"
              className={`flex items-center gap-1 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl border transition-all duration-300 cursor-pointer shadow-lg ${
                burnStatus.canBurn === null ? 'bg-slate-800/60 border-slate-600/50' :
                burnStatus.canBurn ? 'bg-emerald-500/10 border-emerald-500/30 shadow-emerald-500/10' :
                'bg-red-500/10 border-red-500/30 shadow-red-500/10'
              }`}
            >
              <Flame className={`w-4 h-4 ${burnStatus.canBurn ? 'text-emerald-400' : burnStatus.canBurn === false ? 'text-red-400' : 'text-slate-400'}`} />
              <span className="hidden sm:inline text-slate-300 text-xs sm:text-sm font-medium">Burn</span>
              {burnStatus.loading ? (
                <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />
              ) : burnStatus.canBurn === null ? (
                <span className="text-slate-400 text-xs sm:text-sm font-bold">--</span>
              ) : burnStatus.canBurn ? (
                <span className="text-emerald-400 text-xs sm:text-sm font-bold">Yes</span>
              ) : (
                <span className="text-red-400 text-xs sm:text-sm font-bold">No</span>
              )}
            </motion.a>

            <Link to={createPageUrl('Events')}>
              <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="relative p-2 sm:p-2.5 bg-slate-800/50 hover:bg-amber-500/10 hover:border-amber-500/30 rounded-xl transition-all duration-300 border border-white/10 shadow-lg">
                <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
              </motion.button>
            </Link>

            <Link to={createPageUrl('Weather')}>
              <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="relative p-2 sm:p-2.5 bg-slate-800/50 hover:bg-sky-500/10 hover:border-sky-500/30 rounded-xl transition-all duration-300 border border-white/10 shadow-lg">
                <Cloud className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400" />
                {hasActiveAlert && (
                  <span className="absolute -top-1 -right-1 flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                  </span>
                )}
              </motion.button>
            </Link>

            {currentUser && <NotificationBell userEmail={currentUser.email} />}

            <Link to={createPageUrl('Profile')}>
              <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="p-2 sm:p-2.5 bg-slate-800/50 hover:bg-slate-700/50 rounded-xl transition-all duration-300 border border-white/10 shadow-lg">
                <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
              </motion.button>
            </Link>
          </div>
        </div>
      </div>
    </motion.div>
  );
}