import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { CalendarPlus, Copy, Loader2, Check, ShieldAlert } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';

export default function CalendarSubscriptionCard({ currentUser }) {
  const { toast } = useToast();
  const [link, setLink] = useState('');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await base44.functions.invoke('syncCalendar', { action: 'feed' });
        if (active) setLink(res.data?.feed_url || '');
      } catch (error) {
        if (active) setLink('');
      } finally {
        if (active) setLoading(false);
      }
    };
    if (currentUser?.email) load();
    return () => {
      active = false;
    };
  }, [currentUser?.email]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({ title: 'Could not copy', description: 'Select the link and copy it manually.', variant: 'destructive' });
    }
  };

  const steps = [
    'iPhone / iPad: Settings → Calendar → Accounts → Add Account → Other → Add Subscribed Calendar, then paste the link.',
    'Mac: Calendar → File → New Calendar Subscription, then paste the link.',
    'Outlook: Calendar → Add calendar → Subscribe from web, then paste the link.',
    'Google Calendar: Other calendars → From URL, then paste the link.',
  ];

  return (
    <GlassCard className="border-indigo-500/20">
      <h3 className="text-lg font-semibold text-white flex items-center gap-2 mb-2">
        <CalendarPlus className="w-5 h-5 text-indigo-400" />
        Apple, Outlook &amp; other calendars
      </h3>
      <p className="text-slate-400 text-sm mb-4">
        Subscribe to your personal schedule link in any calendar app. Your shifts and approved time off show up as a
        read-only calendar and refresh on their own.
      </p>

      {loading ? (
        <div className="flex items-center gap-2 text-slate-400 text-sm py-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Preparing your link…
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
              className="flex-1 min-w-0 bg-slate-900/60 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 selectable"
            />
            <Button variant="secondary" size="sm" onClick={copy} disabled={!link}>
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied' : 'Copy link'}
            </Button>
          </div>

          <ul className="space-y-1.5 text-[11px] text-slate-400 list-disc list-inside">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>

          <p className="flex items-start gap-2 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
            <ShieldAlert className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
            Anyone with this link can see your schedule, so keep it private. Calendar apps refresh subscriptions on
            their own schedule, so a changed shift can take a few hours to appear there.
          </p>
        </div>
      )}
    </GlassCard>
  );
}