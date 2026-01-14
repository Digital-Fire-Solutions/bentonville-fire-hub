import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, CheckCircle2, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import CheckItemView from './CheckItemView';

export default function StationChecksView({ stations, currentUser }) {
  const [selectedStation, setSelectedStation] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);

  // Calculate the current shift cycle start date
  const getCurrentShiftCycleStart = () => {
    const baseDate = new Date('2025-12-10T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const daysDiff = Math.floor((today - baseDate) / (1000 * 60 * 60 * 24));
    const cycleDay = (daysDiff % 6 + 6) % 6;
    
    // Calculate how many days back to the start of current 48-hour cycle
    let daysToStart;
    if (cycleDay === 0 || cycleDay === 1) daysToStart = cycleDay; // C shift
    else if (cycleDay === 2 || cycleDay === 3) daysToStart = cycleDay - 2; // A shift
    else daysToStart = cycleDay - 4; // B shift
    
    const cycleStart = new Date(today);
    cycleStart.setDate(cycleStart.getDate() - daysToStart);
    return format(cycleStart, 'yyyy-MM-dd');
  };

  const cycleStartDate = getCurrentShiftCycleStart();
  const today = format(new Date(), 'yyyy-MM-dd');

  const isMonday = new Date().getDay() === 1;

  const { data: categories = [] } = useQuery({
    queryKey: ['check-categories', selectedStation?.id, isMonday],
    queryFn: async () => {
      const allCategories = await base44.entities.CheckCategory.filter({ 
        station_id: selectedStation.id, 
        is_active: true 
      }, 'order');
      
      // Filter based on day of week
      return allCategories.filter(cat => {
        if (isMonday) return true; // Show all categories on Monday
        return cat.check_frequency !== 'weekly'; // Show only daily categories on other days
      });
    },
    enabled: !!selectedStation,
    staleTime: 5 * 60 * 1000
  });

  const { data: items = [] } = useQuery({
    queryKey: ['check-items', selectedStation?.id, isMonday],
    queryFn: async () => {
      const allItems = await base44.entities.CheckItem.filter({ 
        station_id: selectedStation.id, 
        is_active: true 
      }, 'order');
      
      // Filter based on day of week
      return allItems.filter(item => {
        if (isMonday) return true; // Show all items on Monday
        return item.check_frequency !== 'weekly'; // Show only daily items on other days
      });
    },
    enabled: !!selectedStation,
    staleTime: 5 * 60 * 1000
  });

  const { data: lineItems = [] } = useQuery({
    queryKey: ['check-line-items', selectedStation?.id],
    queryFn: () => base44.entities.CheckLineItem.filter({ 
      station_id: selectedStation.id, 
      is_active: true 
    }, 'order'),
    enabled: !!selectedStation,
    staleTime: 5 * 60 * 1000
  });

  const { data: todayLogs = [] } = useQuery({
    queryKey: ['check-logs-cycle', selectedStation?.id, cycleStartDate],
    queryFn: async () => {
      const logs = await base44.entities.CheckLog.filter({ 
        station_id: selectedStation.id
      });
      // Filter logs to only include those from current 48-hour cycle
      return logs.filter(log => log.check_date >= cycleStartDate);
    },
    enabled: !!selectedStation,
    staleTime: 1 * 60 * 1000,
    refetchInterval: 30000 // Auto-refresh every 30 seconds
  });

  // Set initial category when station or categories change
  React.useEffect(() => {
    if (selectedStation && categories.length > 0 && !selectedCategory) {
      const stationCategories = categories.filter(c => c.station_id === selectedStation.id);
      if (stationCategories.length > 0) {
        setSelectedCategory(stationCategories[0].id);
      }
    }
  }, [selectedStation, categories, selectedCategory]);

  const calculateCompletion = (stationId) => {
    const stationLineItems = lineItems.filter(li => li.station_id === stationId);
    if (stationLineItems.length === 0) return 0;
    
    const completed = todayLogs.filter(log => 
      stationLineItems.some(li => li.id === log.line_item_id)
    ).length;
    
    return Math.round((completed / stationLineItems.length) * 100);
  };

  const getNextIncomplete = (stationId) => {
    const stationLineItems = lineItems.filter(li => li.station_id === stationId);
    const completedIds = todayLogs.map(log => log.line_item_id);
    
    const incompleteLineItem = stationLineItems.find(li => !completedIds.includes(li.id));
    if (!incompleteLineItem) return null;
    
    const item = items.find(i => i.id === incompleteLineItem.item_id);
    return { item, lineItem: incompleteLineItem };
  };

  const handlePercentageClick = (station) => {
    const next = getNextIncomplete(station.id);
    if (next) {
      setSelectedStation(station);
      setSelectedItem(next.item);
    }
  };

  const hasAlerts = todayLogs.some(log => log.status === 'alert');

  if (selectedItem) {
    return (
      <CheckItemView
        item={selectedItem}
        station={selectedStation}
        lineItems={lineItems.filter(li => li.item_id === selectedItem.id)}
        todayLogs={todayLogs}
        currentUser={currentUser}
        onBack={() => setSelectedItem(null)}
      />
    );
  }

  if (selectedStation) {
    const stationCategories = categories.filter(c => c.station_id === selectedStation.id);
    
    return (
      <div className="space-y-4">
            <div className="flex items-center justify-between mb-4 gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedStation(null)}
                className="border-slate-700/50 text-xs sm:text-sm"
              >
                ← Back
              </Button>
              <div className="text-right">
                <div className="text-xl sm:text-2xl font-bold text-white">
                  {calculateCompletion(selectedStation.id)}%
                </div>
                <div className="text-xs text-slate-400">
                  {isMonday ? '📅 Monday - All Checks' : 'Daily Checks'}
                </div>
              </div>
            </div>

        {/* Category Navigation */}
        {stationCategories.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
            {stationCategories.map(category => {
              const categoryItems = items.filter(i => i.category_id === category.id);
              const categoryLineItems = lineItems.filter(li => 
                categoryItems.some(item => item.id === li.item_id)
              );
              const categoryLogs = todayLogs.filter(log => 
                categoryItems.some(item => item.id === log.item_id)
              );
              const categoryCompletion = categoryLineItems.length > 0
                ? Math.round((categoryLogs.length / categoryLineItems.length) * 100)
                : 0;
              const isActive = selectedCategory === category.id;

              return (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`flex-shrink-0 px-4 py-3 rounded-xl border-2 transition-all ${
                    isActive
                      ? 'bg-indigo-500/20 border-indigo-500 shadow-lg shadow-indigo-500/20'
                      : 'bg-slate-800/30 border-slate-700/50 hover:border-slate-600 hover:bg-slate-800/50'
                  }`}
                >
                  <div className="text-left">
                    <div className={`text-sm font-semibold ${isActive ? 'text-indigo-300' : 'text-white'}`}>
                      {category.name}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <div className={`text-xs ${isActive ? 'text-indigo-400' : 'text-slate-400'}`}>
                        {categoryCompletion}% complete
                      </div>
                      {categoryCompletion === 100 && (
                        <CheckCircle2 className="w-3 h-3 text-green-400" />
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {stationCategories.filter(c => !selectedCategory || c.id === selectedCategory).map(category => {
          const categoryItems = items.filter(i => i.category_id === category.id);
          
          return (
            <GlassCard key={category.id} className="p-3 sm:p-4">
              <h3 className="text-base sm:text-lg font-semibold text-white mb-3 sm:mb-4">{category.name}</h3>
              <div className="space-y-2">
                {categoryItems.map(item => {
                  const itemLineItems = lineItems.filter(li => li.item_id === item.id);
                  const itemLogs = todayLogs.filter(log => log.item_id === item.id);
                  const itemCompletion = itemLineItems.length > 0 
                    ? Math.round((itemLogs.length / itemLineItems.length) * 100)
                    : 0;
                  const hasItemAlerts = itemLogs.some(log => log.status === 'alert');
                  const allPass = itemLogs.length === itemLineItems.length && itemLogs.every(log => log.status === 'pass');

                  return (
                    <button
                      key={item.id}
                      onClick={() => setSelectedItem(item)}
                      className="w-full p-3 sm:p-4 bg-slate-700/30 hover:bg-slate-700/50 border border-slate-600/50 rounded-lg transition-all text-left group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm sm:text-base text-white font-medium">{item.name}</span>
                            {allPass && (
                              <CheckCircle2 className="w-3 h-3 sm:w-4 sm:h-4 text-green-400 flex-shrink-0" />
                            )}
                            {hasItemAlerts && (
                              <AlertTriangle className="w-3 h-3 sm:w-4 sm:h-4 text-amber-400 animate-pulse flex-shrink-0" />
                            )}
                          </div>
                          {item.description && (
                            <p className="text-xs text-slate-400 mt-1 line-clamp-1">{item.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
                          <div className="text-right">
                            <div className="text-xs sm:text-sm font-bold text-white">{itemCompletion}%</div>
                            <div className="text-[10px] sm:text-xs text-slate-400">
                              {itemLogs.length}/{itemLineItems.length}
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 group-hover:text-white transition-colors" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </GlassCard>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
      {stations.map(station => {
        const completion = calculateCompletion(station.id);
        const stationHasAlerts = todayLogs.some(log => 
          log.station_id === station.id && log.status === 'alert'
        );

        return (
          <GlassCard key={station.id} className="p-4 sm:p-6 hover:scale-105 transition-transform cursor-pointer">
            <div onClick={() => setSelectedStation(station)}>
              <div className="flex items-start justify-between mb-3 sm:mb-4">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-white">Station {station.number}</h3>
                  {station.name && (
                    <p className="text-xs sm:text-sm text-slate-400 mt-1">{station.name}</p>
                  )}
                </div>
                {stationHasAlerts && (
                  <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400 animate-pulse flex-shrink-0" />
                )}
              </div>

              <div 
                className="mt-4 sm:mt-6 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePercentageClick(station);
                }}
              >
                <div className="relative h-2.5 sm:h-3 bg-slate-700/50 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      completion === 100 
                        ? 'bg-gradient-to-r from-green-500 to-emerald-600' 
                        : 'bg-gradient-to-r from-blue-500 to-indigo-600'
                    }`}
                    style={{ width: `${completion}%` }}
                  />
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs sm:text-sm text-slate-400">Progress</span>
                  <span className="text-base sm:text-lg font-bold text-white">{completion}%</span>
                </div>
              </div>
            </div>
          </GlassCard>
        );
      })}
    </div>
  );
}