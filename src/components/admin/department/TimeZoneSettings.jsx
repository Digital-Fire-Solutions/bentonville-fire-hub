import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Globe2, Clock } from 'lucide-react';
import { toast } from 'sonner';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { DEFAULT_TIME_ZONE, TIME_ZONE_OPTIONS, formatZoneNow } from '@/constants/timeZones';

/**
 * The department's time zone. Shift times, the personal calendar sync and the
 * schedule's "today" boundary all follow this, so a department outside Central
 * time is set up by picking its zone here instead of editing code.
 */
export default function TimeZoneSettings() {
  const queryClient = useQueryClient();
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const { data: config } = useQuery({
    queryKey: ['department-config'],
    queryFn: async () => {
      const rows = await base44.entities.DepartmentConfig.list();
      return rows[0] || null;
    },
    staleTime: 10 * 60 * 1000,
  });

  const timeZone = config?.time_zone || DEFAULT_TIME_ZONE;

  const save = useMutation({
    mutationFn: async (value) => {
      if (config?.id) return base44.entities.DepartmentConfig.update(config.id, { time_zone: value });
      return base44.entities.DepartmentConfig.create({ time_zone: value, is_active: true });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['department-config'] });
      toast.success('Time zone saved');
    },
  });

  return (
    <div className="bg-slate-800/50 border border-white/10 rounded-xl p-4 space-y-3">
      <div>
        <p className="text-white font-semibold text-sm flex items-center gap-2">
          <Globe2 className="w-4 h-4 text-cyan-400" />
          Department Time Zone
        </p>
        <p className="text-slate-400 text-xs mt-0.5">
          Every shift time, calendar event, and day boundary in the app follows this zone.
        </p>
      </div>

      <Select value={timeZone} onValueChange={(value) => save.mutate(value)}>
        <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
          <SelectValue placeholder="Select a time zone" />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {TIME_ZONE_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
        <Clock className="w-3.5 h-3.5 text-slate-500" />
        Department time now: <span className="text-slate-200 font-medium">{formatZoneNow(timeZone, now)}</span>
      </p>
    </div>
  );
}