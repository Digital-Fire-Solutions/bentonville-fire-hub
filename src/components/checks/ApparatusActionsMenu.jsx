import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { MoreVertical, ArrowRightLeft, Pencil } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { APPARATUS_STATUSES, normalizeStatus } from '@/utils/checkStatus';

const STATUS_DOT = {
  'In Service': 'bg-green-500',
  'Reserve': 'bg-amber-500',
  'Out of Service': 'bg-red-500',
};

export default function ApparatusActionsMenu({ apparatus, stations, currentUser, onUpdated, triggerClassName }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [showMove, setShowMove] = useState(false);
  const [targetStation, setTargetStation] = useState('');
  const [busy, setBusy] = useState(false);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['apparatus-shared'] });
    queryClient.invalidateQueries({ queryKey: ['apparatus-history-shared'] });
    queryClient.invalidateQueries({ queryKey: ['apparatus-list'] });
    queryClient.invalidateQueries({ queryKey: ['stations'] });
    if (onUpdated) onUpdated();
  };

  const changeStatus = async (newStatus) => {
    const current = normalizeStatus(apparatus.current_status);
    if (newStatus === current) return;
    setBusy(true);
    try {
      await base44.entities.CheckCategory.update(apparatus.id, { current_status: newStatus });
      await base44.entities.CheckCategoryHistory.create({
        category_id: apparatus.id,
        category_name: apparatus.name,
        old_status: current,
        new_status: newStatus,
        reason: 'Status updated via apparatus menu',
        changed_by: currentUser?.email,
        changed_by_name: currentUser?.full_name,
      });
      if (newStatus === 'Out of Service' || newStatus === 'Reserve') {
        try {
          const allUsers = await base44.entities.User.list();
          const stationName = stations.find((s) => s.id === apparatus.station_id)?.name || '';
          const title =
            newStatus === 'Out of Service'
              ? `🚨 ${apparatus.name} — Out of Service`
              : `📦 ${apparatus.name} — Placed in Reserve`;
          const msg = `${apparatus.name}${stationName ? ` (${stationName})` : ''} has been placed ${
            newStatus === 'Out of Service' ? 'out of service' : 'in reserve'
          }. Updated by ${currentUser?.full_name || currentUser?.email || 'a user'}.`;
          await Promise.all(
            allUsers.map((u) =>
              base44.entities.Notification.create({
                user_email: u.email,
                type: 'system',
                title: title,
                message: msg,
                priority: newStatus === 'Out of Service' ? 'high' : 'normal',
                is_read: false,
              })
            )
          );
        } catch {
          // notifications are non-critical
        }
      }
      toast.success(`${apparatus.name} → ${newStatus}`);
      invalidate();
    } catch (e) {
      toast.error('Failed to update status');
    } finally {
      setBusy(false);
    }
  };

  const confirmMove = async () => {
    if (!targetStation) return;
    setBusy(true);
    try {
      await base44.entities.CheckCategory.update(apparatus.id, { station_id: targetStation });
      // keep the linked Apparatus entity in sync if one exists
      try {
        const linked = await base44.entities.Apparatus.filter({ check_category_id: apparatus.id });
        if (linked.length > 0) {
          await base44.entities.Apparatus.update(linked[0].id, { station_id: targetStation });
        }
      } catch {
        // non-critical
      }
      const stationName = stations.find((s) => s.id === targetStation)?.name || 'new station';
      toast.success(`${apparatus.name} moved to ${stationName}`);
      setShowMove(false);
      setTargetStation('');
      invalidate();
    } catch (e) {
      toast.error('Failed to move apparatus');
    } finally {
      setBusy(false);
    }
  };

  const editChecks = () => {
    navigate(createPageUrl('CategoryDetail'), { state: { categoryId: apparatus.id } });
  };

  const currentStatus = normalizeStatus(apparatus.current_status);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            onClick={(e) => e.stopPropagation()}
            className={`p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors ${triggerClassName || ''}`}
            title="Apparatus actions"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="bg-slate-800 border-slate-700 text-white z-[10010]">
          <DropdownMenuLabel className="text-slate-400 text-xs uppercase tracking-wider">Set Status</DropdownMenuLabel>
          {APPARATUS_STATUSES.map((status) => (
            <DropdownMenuItem
              key={status}
              onClick={(e) => {
                e.stopPropagation();
                changeStatus(status);
              }}
              className="cursor-pointer flex items-center gap-2"
            >
              <span className={`w-2 h-2 rounded-full ${STATUS_DOT[status]}`} />
              <span className={currentStatus === status ? 'font-semibold text-white' : ''}>{status}</span>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator className="bg-slate-700" />
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              setShowMove(true);
            }}
            className="cursor-pointer flex items-center gap-2"
          >
            <ArrowRightLeft className="w-4 h-4 text-blue-400" />
            Move to Station…
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              editChecks();
            }}
            className="cursor-pointer flex items-center gap-2"
          >
            <Pencil className="w-4 h-4 text-slate-300" />
            Edit Checks
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={showMove} onOpenChange={setShowMove}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-sm">
          <DialogHeader>
            <DialogTitle>Move {apparatus.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-slate-300 text-sm">New Station</Label>
              <Select value={targetStation} onValueChange={setTargetStation}>
                <SelectTrigger className="w-full bg-slate-800 border-slate-700 text-white mt-1.5">
                  <SelectValue placeholder="Select station…" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white z-[10010]">
                  {stations.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowMove(false)} className="bg-slate-800 border-slate-700 text-white hover:bg-slate-700">
              Cancel
            </Button>
            <Button onClick={confirmMove} disabled={!targetStation || busy} className="bg-blue-600 hover:bg-blue-700">
              {busy ? 'Moving…' : 'Move'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}