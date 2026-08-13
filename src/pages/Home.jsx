import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Flame, BookOpen } from 'lucide-react';
import { useTheme } from '../components/theme/ThemeDecorations';
import PageContainer from '../components/layout/PageContainer';
import ChatBubble from '../components/chat/ChatBubble';
import NewsTicker from '../components/home/NewsTicker';
import WidgetCatalog from '../components/dashboard/WidgetCatalog';
import HomeHeader from '../components/home/HomeHeader';
import NavCard from '../components/home/NavCard';
import CADBoardWidget from '../components/home/CADBoardWidget';

const DEFAULT_WIDGETS = [
  { id: 'bulletin', name: 'Bulletin Board', enabled: true, size: 'full', order: 0, design: 'default' },
  { id: 'ems', name: 'EMS Protocols', enabled: true, size: 'medium', order: 1, design: 'default' },
  { id: 'fire', name: 'Fire SOGs', enabled: true, size: 'medium', order: 2, design: 'default' },
  { id: 'training', name: 'Training', enabled: true, size: 'medium', order: 3, design: 'default' },
];

export default function Home() {
  const [showCatalog, setShowCatalog] = useState(false);
  const [dragOverZone, setDragOverZone] = useState(false);
  const { themeId, decorations, isHoliday } = useTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: currentUser = null } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => base44.auth.me(),
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: 1,
  });
  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    if (searchParams.get('editDashboard') === 'true') { setShowCatalog(true); setSearchParams({}); }
  }, [searchParams, setSearchParams]);

  const { data: preferences } = useQuery({
    queryKey: ['user-preferences', currentUser?.email],
    queryFn: async () => { if (!currentUser?.email) return null; const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email }); return prefs[0] || null; },
    enabled: !!currentUser?.email, staleTime: 60 * 60 * 1000, refetchOnWindowFocus: false, retry: 2
  });

  useEffect(() => { if (preferences?.default_page && preferences.default_page !== 'Home') window.location.href = createPageUrl(preferences.default_page); }, [preferences?.default_page]);

  const burnThreshold = preferences?.burn_threshold || 10;

  const { data: alerts = [] } = useQuery({ queryKey: ['weather-alerts'], queryFn: () => base44.entities.WeatherAlert.filter({ is_active: true }), refetchInterval: 30 * 60 * 1000, staleTime: 25 * 60 * 1000, refetchOnWindowFocus: false, retry: 1 });
  const { data: layoutConfig } = useQuery({ queryKey: ['home-layout-config'], queryFn: async () => { const c = await base44.entities.HomeLayoutConfig.filter({ is_active: true }); return c[0] || null; }, staleTime: 120 * 60 * 1000, gcTime: 240 * 60 * 1000, refetchOnWindowFocus: false, retry: 1 });
  const { data: featureToggles = [] } = useQuery({ queryKey: ['feature-toggles'], queryFn: () => base44.entities.FeatureToggle.list(), staleTime: 30 * 60 * 1000, gcTime: 60 * 60 * 1000, refetchOnWindowFocus: false, initialData: [] });
  const { data: appCustomization } = useQuery({ queryKey: ['app-customization'], queryFn: async () => { const c = await base44.entities.AppCustomization.filter({ is_active: true }); return c[0] || null; }, staleTime: 120 * 60 * 1000, gcTime: 240 * 60 * 1000, refetchOnWindowFocus: false, retry: 1 });
  const { data: hourlyWeather } = useQuery({ queryKey: ['hourly-weather'], queryFn: async () => { const r = await base44.functions.invoke('getHourlyWeather'); return r.data; }, staleTime: 6 * 60 * 60 * 1000, gcTime: 12 * 60 * 60 * 1000, refetchInterval: 6 * 60 * 60 * 1000, refetchOnWindowFocus: false });
  const { data: burnStatusData } = useQuery({ queryKey: ['burn-status'], queryFn: async () => { const s = await base44.entities.BurnStatus.list(); return s[0] || null; }, staleTime: 30 * 60 * 1000, gcTime: 60 * 60 * 1000, refetchOnWindowFocus: false });



  const burnStatus = useMemo(() => {
    if (burnStatusData?.override_status !== undefined && burnStatusData?.override_status !== null) return { canBurn: burnStatusData.override_status, loading: false };
    if (!hourlyWeather?.forecast) return { canBurn: null, loading: !hourlyWeather };
    return { canBurn: !hourlyWeather.forecast.some(h => h.wind_speed > burnThreshold || h.wind_gust_speed > burnThreshold), loading: false };
  }, [hourlyWeather, burnThreshold, burnStatusData]);

  const widgets = useMemo(() => {
    const config = layoutConfig?.widgets || DEFAULT_WIDGETS;
    const getToggle = (name) => { const t = featureToggles.find(t => t.feature_name === name && t.feature_category === 'general'); return t !== undefined ? t.is_enabled : true; };
    return config.map(w => {
      if (w.id === 'ems') return { ...w, enabled: getToggle('EMS Protocols Button') };
      if (w.id === 'fire') return { ...w, enabled: getToggle('Fire SOGs Button') };
      if (w.id === 'training') return { ...w, enabled: getToggle('Training Button') };
      if (w.id === 'bulletin') return { ...w, enabled: getToggle('Bulletin Board') };
      return w;
    }).sort((a, b) => a.order - b.order);
  }, [layoutConfig, featureToggles]);

  const getWidget = (id) => widgets.find(w => w.id === id) || DEFAULT_WIDGETS.find(w => w.id === id);

  const handleAddWidget = (widget) => {
    const current = layoutConfig?.widgets || DEFAULT_WIDGETS;
    if (current.some(w => w.id === widget.id)) return;
    const newOrder = Math.max(...current.map(w => w.order), -1) + 1;
    base44.entities.HomeLayoutConfig.update(layoutConfig.id, { widgets: [...current, { ...widget, order: newOrder, enabled: true }] })
      .then(() => queryClient.invalidateQueries({ queryKey: ['home-layout-config'] }));
    setShowCatalog(false);
  };

  const handleDrop = (e) => {
    e.preventDefault(); setDragOverZone(false);
    try { handleAddWidget(JSON.parse(e.dataTransfer.getData('application/json'))); } catch {}
  };

  // Keep the news ticker pinned to the bottom of the header by measuring the
  // header's actual height and exposing it as a CSS variable.
  useEffect(() => {
    const header = document.getElementById('home-header');
    if (!header) return;
    const apply = () => document.documentElement.style.setProperty('--header-height', `${header.offsetHeight}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(header);
    return () => ro.disconnect();
  }, []);

  const hasActiveAlert = alerts.some(a => new Date(a.expires_at) > new Date());
  const backgroundUrl = appCustomization?.background_url || 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/0e38aa6fb_BFDStation.jpg';

  const emsWidget = getWidget('ems');
  const fireWidget = getWidget('fire');
  const trainingWidget = getWidget('training');
  const showRowLayout = emsWidget?.size === 'medium' && fireWidget?.size === 'medium' && trainingWidget?.size === 'medium' && emsWidget?.enabled && fireWidget?.enabled && trainingWidget?.enabled;

  const currentTemp = hourlyWeather?.forecast?.[0]?.temperature ?? null;
  const weatherPhrase = hourlyWeather?.forecast?.[0]?.icon_phrase ?? null;

  return (
    <PageContainer className="bg-cover bg-center bg-no-repeat bg-fixed relative" style={{ backgroundImage: `url('${backgroundUrl}')`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
      <div className="fixed inset-0 bg-gradient-to-b from-slate-950/85 via-slate-900/75 to-slate-950/95 pointer-events-none" />

      <HomeHeader
        isAdmin={isAdmin} currentUser={currentUser} appCustomization={appCustomization}
        burnStatus={burnStatus} hasActiveAlert={hasActiveAlert}
        currentTemp={currentTemp} weatherPhrase={weatherPhrase}
        isHoliday={isHoliday} decorations={decorations}
      />

      <NewsTicker userIsAdmin={isAdmin} />

      <div
        className={`relative max-w-7xl mx-auto px-4 md:px-6 pt-4 pb-8 mb-8 transition-all duration-200 ${dragOverZone ? 'ring-2 ring-emerald-500/50 bg-emerald-500/5 rounded-2xl' : ''}`}
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setDragOverZone(true); }}
        onDragLeave={() => setDragOverZone(false)}
        onDrop={handleDrop}
      >
        <div className="flex flex-col gap-3 md:gap-4 max-w-6xl mx-auto w-full">

          {/* CAD Board — always shown */}
          <CADBoardWidget />

          {/* EMS + Fire + Training */}
          {showRowLayout ? (
            <div key="nav-row" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
              <NavCard to="EMSProtocols" gradient="from-blue-400 via-blue-500 to-indigo-600" icon={Activity} title="EMS" subtitle="Protocols" size={emsWidget.size} isHoliday={isHoliday} decorations={decorations} holidayGradient={decorations.primaryColor} particle={decorations.particles?.[0]} designClass={emsWidget.design === 'minimal' ? 'opacity-90' : ''} />
              <NavCard to="FireSOGs" gradient="from-orange-400 via-orange-500 to-red-600" icon={Flame} title="Fire" subtitle="SOGs" size={fireWidget.size} isHoliday={isHoliday} decorations={decorations} holidayGradient={decorations.secondaryColor} particle={decorations.particles?.[1]} designClass={fireWidget.design === 'minimal' ? 'opacity-90' : ''} />
              <NavCard to="Training" gradient="from-emerald-400 via-emerald-500 to-teal-600" icon={BookOpen} title="Training" subtitle="Resources & Schedule" size={trainingWidget.size} isHoliday={isHoliday} decorations={decorations} holidayGradient={decorations.accentColor} particle={decorations.particles?.[2]} />
            </div>
          ) : (
            <>
              {emsWidget?.enabled && <NavCard to="EMSProtocols" gradient="from-blue-400 via-blue-500 to-indigo-600" icon={Activity} title="EMS" subtitle="Protocols" size={emsWidget.size} isHoliday={isHoliday} decorations={decorations} holidayGradient={decorations.primaryColor} particle={decorations.particles?.[0]} />}
              {fireWidget?.enabled && <NavCard to="FireSOGs" gradient="from-orange-400 via-orange-500 to-red-600" icon={Flame} title="Fire" subtitle="SOGs" size={fireWidget.size} isHoliday={isHoliday} decorations={decorations} holidayGradient={decorations.secondaryColor} particle={decorations.particles?.[1]} />}
              {trainingWidget?.enabled && (
                <NavCard to="Training" gradient="from-emerald-400 via-emerald-500 to-teal-600" icon={BookOpen} title="Training" subtitle="Resources & Schedule" size={trainingWidget.size} isHoliday={isHoliday} decorations={decorations} holidayGradient={decorations.accentColor} particle={decorations.particles?.[2]} />
              )}
            </>
          )}
        </div>
      </div>

      <WidgetCatalog isOpen={showCatalog} onClose={() => setShowCatalog(false)} onAddWidget={handleAddWidget} addedWidgetIds={preferences?.dashboard_widgets?.map(w => w.id) || DEFAULT_WIDGETS.map(w => w.id)} />

      {dragOverZone && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none z-50">
          <div className="bg-emerald-500/90 text-white px-6 py-3 rounded-xl font-semibold shadow-2xl">Release to add widget</div>
        </div>
      )}

      <ChatBubble />
    </PageContainer>
  );
}