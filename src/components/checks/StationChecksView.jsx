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

  const today = format(new Date(), 'yyyy-MM-dd');

  const { data: categories = [] } = useQuery({
    queryKey: ['check-categories', selectedStation?.id],
    queryFn: () => base44.entities.CheckCategory.filter({ 
      station_id: selectedStation.id, 
      is_active: true 
    }, 'order'),
    enabled: !!selectedStation,
    staleTime: 5 * 60 * 1000
  });

  const { data: items = [] } = useQuery({
    queryKey: ['check-items', selectedStation?.id],
    queryFn: () => base44.entities.CheckItem.filter({ 
      station_id: selectedStation.id, 
      is_active: true 
    }, 'order'),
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
    queryKey: ['check-logs-today', selectedStation?.id, today],
    queryFn: () => base44.entities.CheckLog.filter({ 
      station_id: selectedStation.id,
      check_date: today
    }),
    enabled: !!selectedStation,
    staleTime: 1 * 60 * 1000
  });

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
        <div className="flex items-center justify-between mb-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedStation(null)}
            className="border-slate-700/50"
          >
            ← Back to Stations
          </Button>
          <div className="text-right">
            <div className="text-2xl font-bold text-white">
              {calculateCompletion(selectedStation.id)}%
            </div>
            <div className="text-xs text-slate-400">Complete</div>
          </div>
        </div>

        {stationCategories.map(category => {
          const categoryItems = items.filter(i => i.category_id === category.id);
          
          return (
            <GlassCard key={category.id} className="p-4">
              <h3 className="text-lg font-semibold text-white mb-4">{category.name}</h3>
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
                      className="w-full p-4 bg-slate-700/30 hover:bg-slate-700/50 border border-slate-600/50 rounded-lg transition-all text-left group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3">
                            <span className="text-white font-medium">{item.name}</span>
                            {allPass && (
                              <CheckCircle2 className="w-4 h-4 text-green-400" />
                            )}
                            {hasItemAlerts && (
                              <AlertTriangle className="w-4 h-4 text-amber-400 animate-pulse" />
                            )}
                          </div>
                          {item.description && (
                            <p className="text-xs text-slate-400 mt-1">{item.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className="text-sm font-bold text-white">{itemCompletion}%</div>
                            <div className="text-xs text-slate-400">
                              {itemLogs.length}/{itemLineItems.length}
                            </div>
                          </div>
                          <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-white transition-colors" />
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
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
      {stations.map(station => {
        const completion = calculateCompletion(station.id);
        const stationHasAlerts = todayLogs.some(log => 
          log.station_id === station.id && log.status === 'alert'
        );

        return (
          <GlassCard key={station.id} className="p-6 hover:scale-105 transition-transform cursor-pointer">
            <div onClick={() => setSelectedStation(station)}>
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="text-xl font-bold text-white">Station {station.number}</h3>
                  {station.name && (
                    <p className="text-sm text-slate-400 mt-1">{station.name}</p>
                  )}
                </div>
                {stationHasAlerts && (
                  <AlertTriangle className="w-6 h-6 text-amber-400 animate-pulse" />
                )}
              </div>

              <div 
                className="mt-6 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePercentageClick(station);
                }}
              >
                <div className="relative h-3 bg-slate-700/50 rounded-full overflow-hidden">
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
                  <span className="text-sm text-slate-400">Progress</span>
                  <span className="text-lg font-bold text-white">{completion}%</span>
                </div>
              </div>
            </div>
          </GlassCard>
        );
      })}
    </div>
  );
}