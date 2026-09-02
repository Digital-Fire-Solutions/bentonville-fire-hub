import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Flame, Calendar, Cloud, Settings, Loader2, User, Shield, Menu } from 'lucide-react';
import NotificationBell from '../notifications/NotificationBell';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';

export default function HomeHeader({ isAdmin, currentUser, appCustomization, burnStatus, hasActiveAlert, currentTemp, weatherPhrase, isHoliday, decorations }) {
  const headerText = appCustomization?.header_text || 'Bentonville Fire Hub';
  const headerSubtitle = appCustomization?.header_subtitle || 'Fire & EMS Operations Center';
  const logoUrl = appCustomization?.logo_url || 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/155d70d43_CroptheBentonville.png';

  const burnTone = burnStatus.canBurn === null
    ? 'border-slate-600/40 text-slate-400'
    : burnStatus.canBurn
      ? 'border-emerald-500/30 text-emerald-400'
      : 'border-red-500/30 text-red-400';

  const btnBase = 'flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-all duration-200';

  return (
    <div
      id="home-header"
      className={`sticky top-0 z-[10000] backdrop-blur-xl border-b border-white/10 shadow-lg shadow-black/20 ${isHoliday ? decorations.headerOverlay : ''} bg-gradient-to-r ${decorations.headerBg || 'from-slate-950/70 to-slate-900/70'}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 sm:py-3">
        <div className="flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative flex-shrink-0">
              <div className="absolute inset-0 bg-gradient-to-br from-amber-500/30 to-orange-500/30 rounded-lg blur-md" />
              <img src={logoUrl} alt="Logo" loading="eager" className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-lg object-contain border border-white/10" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-xl font-bold text-white tracking-tight leading-tight">{headerText}</h1>
              <p className="text-slate-400 text-xs font-medium truncate hidden sm:block">{headerSubtitle}</p>
            </div>
          </div>

          {/* Status + Actions */}
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Desktop status + quick links */}
            <div className="hidden sm:flex items-center gap-2">
              <a
                href="https://gis.bentonvillear.com/portal/apps/webappviewer/index.html?id=4089e936c5ad4e93a9c1af0f46adfc28"
                target="_blank" rel="noopener noreferrer"
                className={`${btnBase} px-2.5 py-1.5 ${burnTone}`}
                title="Open burn map"
              >
                <Flame className="w-4 h-4 flex-shrink-0" />
                {burnStatus.loading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : burnStatus.canBurn === null ? (
                  <span className="text-xs font-bold">--</span>
                ) : (
                  <span className="text-xs font-bold">{burnStatus.canBurn ? 'Yes' : 'No'}</span>
                )}
              </a>
              <Link to={createPageUrl('Weather')} className={`${btnBase} px-2.5 py-1.5 relative`} title={weatherPhrase || 'Weather'}>
                <Cloud className="w-4 h-4 text-sky-400 flex-shrink-0" />
                {currentTemp != null && <span className="text-xs font-semibold text-slate-200">{currentTemp}°</span>}
                {hasActiveAlert && (
                  <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
                  </span>
                )}
              </Link>
              <div className="w-px h-7 bg-white/10" />
              <Link to={createPageUrl('Events')} className={`${btnBase} p-2`} title="Events">
                <Calendar className="w-4 h-4 text-amber-400" />
              </Link>
            </div>

            {currentUser && <NotificationBell userEmail={currentUser.email} />}

            {/* Mobile burn button — visible in the header, not buried in the menu */}
            <a
              href="https://gis.bentonvillear.com/portal/apps/webappviewer/index.html?id=4089e936c5ad4e93a9c1af0f46adfc28"
              target="_blank" rel="noopener noreferrer"
              className={`sm:hidden ${btnBase} px-2.5 py-1.5 ${burnTone}`}
              title="Open burn map"
            >
              <Flame className="w-4 h-4 flex-shrink-0" />
              {burnStatus.loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : burnStatus.canBurn === null ? (
                <span className="text-xs font-bold">--</span>
              ) : (
                <span className="text-xs font-bold">{burnStatus.canBurn ? 'Yes' : 'No'}</span>
              )}
            </a>

            {/* Desktop settings / profile */}
            <div className="hidden sm:block">
              {isAdmin ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className={`${btnBase} p-2`} title="Settings">
                      <Settings className="w-4 h-4 text-slate-300" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="bg-slate-800 border-slate-700 text-white z-[10001]">
                    <DropdownMenuItem asChild>
                      <Link to={createPageUrl('Profile')} className="flex items-center gap-2 cursor-pointer">
                        <User className="w-4 h-4 text-slate-400" /> Profile
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to={createPageUrl('AdminDashboard')} className="flex items-center gap-2 cursor-pointer">
                        <Shield className="w-4 h-4 text-purple-400" /> Admin Dashboard
                      </Link>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Link to={createPageUrl('Profile')} className={`${btnBase} p-2`} title="Profile">
                  <Settings className="w-4 h-4 text-slate-300" />
                </Link>
              )}
            </div>

            {/* Mobile overflow */}
            <div className="sm:hidden">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className={`${btnBase} p-2`} title="Menu">
                    <Menu className="w-4 h-4 text-slate-300" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-slate-800 border-slate-700 text-white z-[10001]">
                  <DropdownMenuItem asChild>
                    <Link to={createPageUrl('Weather')} className="flex items-center gap-2 cursor-pointer">
                      <Cloud className="w-4 h-4 text-sky-400" /> Weather{currentTemp != null ? ` · ${currentTemp}°` : ''}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to={createPageUrl('Events')} className="flex items-center gap-2 cursor-pointer">
                      <Calendar className="w-4 h-4 text-amber-400" /> Events
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to={createPageUrl('Profile')} className="flex items-center gap-2 cursor-pointer">
                      <User className="w-4 h-4 text-slate-400" /> Profile
                    </Link>
                  </DropdownMenuItem>
                  {isAdmin && (
                    <DropdownMenuItem asChild>
                      <Link to={createPageUrl('AdminDashboard')} className="flex items-center gap-2 cursor-pointer">
                        <Shield className="w-4 h-4 text-purple-400" /> Admin Dashboard
                      </Link>
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}