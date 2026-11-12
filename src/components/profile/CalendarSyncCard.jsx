import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { CalendarDays, CheckCircle2, Loader2, RefreshCw, Unplug, AlertTriangle } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/use-toast';
import { format } from 'date-fns';

const CONNECTOR_ID = '6af5f0b8f9913d94dcb6c3ec';

export default function CalendarSyncCard({ currentUser }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [busy, setBusy] = useState('');
  const [connecting, setConnecting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['calendar-sync-status', currentUser?.email],
    queryFn: async () => (await base44.functions.invoke('syncCalendar', { action: 'status' })).data,
    enabled: !!currentUser?.email,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['calendar-sync-status'] });

  const run = async (action, label) => {
    setBusy(label);
    try {
      const res = await base44.functions.invoke('syncCalendar', { action });
      await refresh();
      return res.data;
    } finally {
      setBusy('');
    }
  };

  const handleConnect = async () => {
    setConnecting(true);
    try {
      const url = await base44.connectors.connectAppUser(CONNECTOR_ID);
      const popup = window.open(url, '_blank');
      const timer = setInterval(async () => {
        if (popup && !popup.closed) return;
        clearInterval(timer);
        setConnecting(false);
        const result = await run('enable', 'connect');
        if (result?.connected) {
          toast({
            title: 'Calendar connected',
            description: `${result.event_count || 0} event(s) are now on your calendar.`,
          });
        } else {
          toast({ title: 'Connection not completed', description: 'Try connecting again when you are ready.', variant: 'destructive' });
        }
      }, 700);
    } catch (error) {
      setConnecting(false);
      toast({ title: 'Could not open Google', description: error.message, variant: 'destructive' });
    }
  };

  const handleToggle = async (next) => {
    const result = await run(next ? 'enable' : 'disable', 'toggle');
    if (next && result?.connected) {
      toast({ title: 'Shifts are syncing', description: result.event_count ? `${result.event_count} event(s) on your calendar.` : 'Your upcoming shifts will appear shortly.' });
    }
  };

  const handleSyncNow = async () => {
    const result = await run('sync', 'sync');
    const stats = result?.result;
    toast({
      title: stats ? 'Calendar updated' : 'Nothing to sync',
      description: stats
        ? `${stats.created} added · ${stats.updated} updated · ${stats.removed} removed`
        : 'Connect your Google Calendar first.',
    });
  };

  const handleDisconnect = async () => {
    setBusy('disconnect');
    try {
      await base44.functions.invoke('syncCalendar', { action: 'disable' });
      await base44.connectors.disconnectAppUser(CONNECTOR_ID);
      await refresh();
      toast({ title: 'Calendar disconnected' });
    } finally {
      setBusy('');
    }
  };

  const connected = !!data?.connected;
  const enabled = !!data?.enabled;
  const settings = data?.settings || null;

  return (
    <GlassCard className="border-sky-500/20">
      <div className="flex items-start justify-between gap-3 mb-4">
        <h3 className="text-lg font-semibold text-white flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-sky-400" />
          Personal Calendar Sync
        </h3>
        {connected && (
          <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded-full px-2 py-0.5">
            <CheckCircle2 className="w-3 h-3" /> Connected
          </span>
        )}
      </div>

      <p className="text-slate-400 text-sm mb-4">
        Link your Google Calendar and your scheduled shifts, overtime, trades, and approved time off appear on it automatically.
        Changes update while you are signed in to the app.
      </p>

      {isLoading ? (
        <div className="flex items-center gap-2 text-slate-400 text-sm py-4">
          <Loader2 className="w-4 h-4 animate-spin" /> Checking your calendar connection…
        </div>
      ) : !connected ? (
        <Button
          onClick={handleConnect}
          disabled={connecting}
          className="w-full sm:w-auto bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white"
        >
          {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarDays className="w-4 h-4" />}
          {connecting ? 'Waiting for Google…' : 'Connect Google Calendar'}
        </Button>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 bg-slate-800/40 border border-white/10 rounded-lg p-3">
            <div className="min-w-0">
              <p className="text-white text-sm font-medium">Sync my shifts</p>
              <p className="text-slate-400 text-xs">
                {settings?.last_synced_at
                  ? `Last sync ${format(new Date(settings.last_synced_at), 'MMM d, h:mm a')}`
                  : 'Not synced yet'}
                {typeof data?.event_count === 'number' ? ` · ${data.event_count} event(s)` : ''}
              </p>
            </div>
            <Switch checked={enabled} onCheckedChange={handleToggle} disabled={busy === 'toggle'} />
          </div>

          {settings?.last_error && (
            <p className="flex items-center gap-2 text-amber-300 text-xs bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
              <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" /> {settings.last_error}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={handleSyncNow} disabled={!!busy}>
              {busy === 'sync' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              Sync now
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDisconnect}
              disabled={!!busy}
              className="text-slate-400 hover:text-red-300 hover:bg-red-500/10"
            >
              {busy === 'disconnect' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Unplug className="w-4 h-4" />}
              Disconnect
            </Button>
          </div>

          <p className="text-[11px] text-slate-500">
            Events already on your calendar stay there if you disconnect. Shift sync runs through the app, so it catches up whenever you open it.
          </p>
        </div>
      )}
    </GlassCard>
  );
}