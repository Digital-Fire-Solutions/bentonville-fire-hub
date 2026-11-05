import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TrendingUp, DollarSign, Award, ChevronDown } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import GlassCard from '../ui/GlassCard';
import { parseDateOnly } from '../../utils/dateUtils';
import { fetchAll } from '@/utils/fetchAll';
import { getStationName, getRoleLabel, canFillRole } from '../../constants/scheduler';
import { getUserDisplayName } from '../utils/userUtils';

const SELECT_CLASS = 'h-8 rounded-md bg-slate-800/60 border border-slate-700/60 text-xs text-white px-2 max-w-[45%]';

const PREVIEW_COUNT = 4;

const formatShiftDate = (d) => {
  const parsed = parseDateOnly(d);
  return parsed ? format(parsed, 'EEE, MMM d, yyyy') : '';
};

export default function ShiftBiddingSystem({ openShifts = [], stations = [], currentUser, isAdmin = false }) {
  const [showBidModal, setShowBidModal] = useState(false);
  const [selectedShift, setSelectedShift] = useState(null);
  const [bidAmount, setBidAmount] = useState(0);
  // The 14-day gap list is long — start folded so it doesn't flood the tab.
  const [expanded, setExpanded] = useState(false);
  const [stationFilter, setStationFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [showAll, setShowAll] = useState(false);
  const queryClient = useQueryClient();

  const { data: bids = [] } = useQuery({
    queryKey: ['shift-bids'],
    queryFn: () => base44.entities.ShiftBid.list('-bid_date', 100),
    staleTime: 2 * 60 * 1000
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list(),
    staleTime: 5 * 60 * 1000,
    enabled: isAdmin,
  });

  const { data: otShifts = [] } = useQuery({
    queryKey: ['ot-shifts-equity'],
    queryFn: () => fetchAll(base44.entities.EmployeeShift, { is_overtime: true }, { sort: '-created_date' }),
    staleTime: 5 * 60 * 1000,
    enabled: isAdmin,
  });

  const otCountByEmail = useMemo(() => {
    const map = {};
    otShifts.filter(s => s.status !== 'cancelled').forEach(s => {
      map[s.employee_email] = (map[s.employee_email] || 0) + 1;
    });
    return map;
  }, [otShifts]);

  const placeBidMutation = useMutation({
    mutationFn: (data) => base44.entities.ShiftBid.create({
      shift_date: data.shift_date,
      shift_type: data.shift_type,
      station: data.station,
      role: data.role,
      hours: data.hours,
      bid_amount: data.bid_amount,
      bidder_email: currentUser.email,
      bidder_name: getUserDisplayName(currentUser),
      bid_date: new Date().toISOString(),
      status: 'pending'
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shift-bids'] });
      toast.success('Bid placed successfully');
      setShowBidModal(false);
      setBidAmount(0);
    },
    onError: () => toast.error('Could not place your bid. Please try again.')
  });

  const acceptBidMutation = useMutation({
    mutationFn: async (bidId) => {
      const bid = bids.find(b => b.id === bidId);
      if (!bid) throw new Error('Bid not found');

      // Qualification gate — the bidder must hold a role that can fill the shift.
      const bidder = users.find(u => u.email === bid.bidder_email);
      if (!canFillRole(bidder?.assigned_role, bid.role)) {
        throw new Error(`${bid.bidder_name} is not qualified for the ${getRoleLabel(bid.role)} role`);
      }

      // Fatigue-check the bidder before committing them to an OT shift.
      const fatigue = await base44.functions.invoke('checkFatigueLimits', {
        employeeEmail: bid.bidder_email,
        proposedStartDate: bid.shift_date,
        proposedEndDate: bid.shift_date,
        proposedStartTime: '07:00',
        proposedEndTime: '07:00',
      });
      if (fatigue?.data?.hasFatigueViolations) {
        throw new Error('Fatigue violation: ' + (fatigue.data.violations || []).map(v => v.message).join('; '));
      }

      await base44.entities.ShiftBid.update(bidId, { status: 'accepted' });

      await base44.entities.EmployeeShift.create({
        employee_email: bid.bidder_email,
        employee_name: bid.bidder_name,
        shift_type: bid.shift_type,
        station: bid.station,
        // 'any' means the gap was a station head-count shortfall with no specific role.
        role: bid.role === 'any' ? 'other' : bid.role,
        start_date: bid.shift_date,
        end_date: bid.shift_date,
        start_time: '07:00',
        end_time: '07:00',
        is_overtime: true,
        status: 'scheduled',
        notes: 'Assigned from shift bid'
      });

      // Close out the losing bids for the same slot
      const losing = bids.filter(b =>
        b.shift_date === bid.shift_date &&
        b.shift_type === bid.shift_type &&
        b.station === bid.station &&
        b.role === bid.role &&
        b.id !== bidId &&
        b.status === 'pending'
      );
      for (const other of losing) {
        await base44.entities.ShiftBid.update(other.id, { status: 'rejected' });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shift-bids'] });
      queryClient.invalidateQueries({ queryKey: ['employee-shifts'] });
      toast.success('Bid accepted and shift assigned');
    },
    onError: (e) => toast.error(e?.message || 'Could not assign the shift. Please try again.')
  });

  const myBids = useMemo(
    () => bids.filter(b => b.bidder_email === currentUser?.email && b.status === 'pending'),
    [bids, currentUser]
  );

  const bidsByShift = useMemo(() => {
    return bids.filter(b => b.status === 'pending').reduce((acc, bid) => {
      const key = `${bid.shift_date}-${bid.shift_type}-${bid.station}-${bid.role}`;
      if (!acc[key]) acc[key] = [];
      acc[key].push(bid);
      return acc;
    }, {});
  }, [bids]);

  const roleOptions = useMemo(() => [...new Set(openShifts.map(s => s.role))].sort(), [openShifts]);
  const typeOptions = useMemo(() => [...new Set(openShifts.map(s => s.type))].sort(), [openShifts]);

  const filteredShifts = useMemo(() => [
    ...openShifts
      .filter(s => (stationFilter === 'all' || s.station === stationFilter))
      .filter(s => (typeFilter === 'all' || s.type === typeFilter))
      .filter(s => (roleFilter === 'all' || s.role === roleFilter))
  ].sort((a, b) => a.date.localeCompare(b.date)), [openShifts, stationFilter, typeFilter, roleFilter]);

  const visibleShifts = showAll ? filteredShifts : filteredShifts.slice(0, PREVIEW_COUNT);

  return (
    <div className="space-y-4">
      <button onClick={() => setExpanded(v => !v)} className="w-full flex items-center justify-between gap-2 text-left">
        <h3 className="text-base font-semibold text-white flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-400" />
          Open Shifts
          {openShifts.length > 0 && (
            <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">{openShifts.length}</span>
          )}
        </h3>
        <span className="flex items-center gap-1.5 text-xs text-slate-400 flex-shrink-0">
          {expanded ? 'Hide' : `${myBids.length} active bid${myBids.length === 1 ? '' : 's'}`}
          <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {!expanded && openShifts.length > 0 && (
        <p className="text-xs text-slate-500">
          {openShifts.length} coverage gap{openShifts.length === 1 ? '' : 's'} over the next 14 days
        </p>
      )}

      {expanded && openShifts.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <select
              value={stationFilter}
              onChange={(e) => { setStationFilter(e.target.value); setShowAll(false); }}
              className={SELECT_CLASS}
              aria-label="Filter by station"
            >
              <option value="all">All stations</option>
              {stations.map(s => <option key={s.id} value={s.id}>{getStationName(stations, s.id)}</option>)}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => { setTypeFilter(e.target.value); setShowAll(false); }}
              className={SELECT_CLASS}
              aria-label="Filter by shift"
            >
              <option value="all">All shifts</option>
              {typeOptions.map(t => <option key={t} value={t}>{t}-Shift</option>)}
            </select>
            <select
              value={roleFilter}
              onChange={(e) => { setRoleFilter(e.target.value); setShowAll(false); }}
              className={SELECT_CLASS}
              aria-label="Filter by role"
            >
              <option value="all">All roles</option>
              {roleOptions.map(r => <option key={r} value={r}>{getRoleLabel(r)}</option>)}
            </select>
          </div>
          {visibleShifts.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">No open shifts match these filters</p>
          )}
          {visibleShifts.map((shift) => {
            const hasBid = myBids.some(b =>
              b.shift_date === shift.date &&
              b.station === shift.station &&
              b.role === shift.role
            );

            return (
              <GlassCard key={shift.id} className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h5 className="text-white font-semibold text-sm">
                      {getRoleLabel(shift.role)} · {shift.type}-Shift
                    </h5>
                    <p className="text-xs text-slate-400 mt-1">
                      {formatShiftDate(shift.date)} • {getStationName(stations, shift.station)} • {shift.hours}h
                    </p>
                  </div>
                  {!hasBid ? (
                    <Button size="sm" onClick={() => {
                      setSelectedShift(shift);
                      setBidAmount(0);
                      setShowBidModal(true);
                    }} className="bg-gradient-to-r from-emerald-500 to-teal-600 text-xs flex-shrink-0">
                      <DollarSign className="w-3 h-3 mr-1" />
                      Place Bid
                    </Button>
                  ) : (
                    <span className="text-xs text-emerald-400 flex-shrink-0">Bid Placed</span>
                  )}
                </div>
              </GlassCard>
            );
          })}
          {filteredShifts.length > visibleShifts.length && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowAll(true)}
              className="w-full border-slate-600 text-slate-300 hover:bg-slate-800 text-xs"
            >
              Show {filteredShifts.length - visibleShifts.length} more
            </Button>
          )}
        </div>
      )}

      {expanded && openShifts.length === 0 && (
        <GlassCard className="p-6">
          <p className="text-slate-400 text-center text-sm">
            All stations meet minimum staffing for the next 14 days
          </p>
        </GlassCard>
      )}

      {isAdmin && Object.keys(bidsByShift).length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-slate-300">Pending Bids</h4>
          {Object.entries(bidsByShift).map(([key, shiftBids]) => {
            const sorted = [...shiftBids].sort((a, b) => {
              const aOt = otCountByEmail[a.bidder_email] || 0;
              const bOt = otCountByEmail[b.bidder_email] || 0;
              if (aOt !== bOt) return aOt - bOt; // fewest OT shifts first (equity)
              return (b.bid_amount || 0) - (a.bid_amount || 0); // then priority
            });
            const topBid = sorted[0];

            return (
              <GlassCard key={key} className="p-4">
                <div className="space-y-3">
                  <div>
                    <h5 className="text-white font-semibold text-sm">
                      {getRoleLabel(topBid.role)} · {topBid.shift_type}-Shift
                    </h5>
                    <p className="text-xs text-slate-400 mt-1">
                      {formatShiftDate(topBid.shift_date)} • {getStationName(stations, topBid.station)}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500">{sorted.length} bid(s):</p>
                    {sorted.map(bid => {
                      const otCount = otCountByEmail[bid.bidder_email] || 0;
                      const bidder = users.find(u => u.email === bid.bidder_email);
                      const qualified = canFillRole(bidder?.assigned_role, bid.role);
                      const isRecommended = bid.id === topBid.id;
                      return (
                        <div key={bid.id} className={`flex items-center justify-between p-2 rounded gap-2 ${isRecommended ? 'bg-emerald-900/30 border border-emerald-500/40' : 'bg-slate-800/50'}`}>
                          <div className="flex items-center gap-2 min-w-0 flex-wrap">
                            <Award className={`w-4 h-4 flex-shrink-0 ${isRecommended ? 'text-yellow-400' : 'text-slate-500'}`} />
                            <span className="text-xs text-white truncate">{bid.bidder_name}</span>
                            <span className="text-xs text-slate-400 flex-shrink-0">• OT: {otCount}</span>
                            {!qualified && <span className="text-xs text-red-400 flex-shrink-0">• Unqualified</span>}
                            {isRecommended && <span className="text-xs text-emerald-400 flex-shrink-0 font-semibold">• Recommended</span>}
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={acceptBidMutation.isPending || !qualified}
                            onClick={() => acceptBidMutation.mutate(bid.id)}
                            className="text-xs h-7 border-green-500/50 text-green-400 hover:bg-green-500/10 flex-shrink-0"
                          >
                            Accept
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      <Dialog open={showBidModal} onOpenChange={setShowBidModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-sm !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
          <DialogHeader>
            <DialogTitle className="text-sm sm:text-base">Place Bid</DialogTitle>
          </DialogHeader>
          {selectedShift && (
            <div className="space-y-3">
              <div className="p-3 bg-slate-800/50 rounded-lg">
                <p className="text-xs text-slate-400 mb-1">Shift Details</p>
                <p className="text-sm text-white font-medium">
                  {getRoleLabel(selectedShift.role)} · {selectedShift.type}-Shift
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {formatShiftDate(selectedShift.date)} • {getStationName(stations, selectedShift.station)}
                </p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Bid Priority (higher = better chance)</Label>
                <Input
                  type="number"
                  min="1"
                  value={bidAmount}
                  onChange={(e) => setBidAmount(parseInt(e.target.value) || 0)}
                  className="bg-slate-800/50 border-slate-700/50 text-xs h-9"
                  placeholder="Enter priority score (e.g., 100)"
                />
                <p className="text-xs text-slate-500 mt-1">Based on seniority, availability, and preference</p>
              </div>
              <Button
                onClick={() => placeBidMutation.mutate({
                  shift_date: selectedShift.date,
                  shift_type: selectedShift.type,
                  station: selectedShift.station,
                  role: selectedShift.role,
                  hours: selectedShift.hours,
                  bid_amount: bidAmount
                })}
                disabled={bidAmount <= 0 || placeBidMutation.isPending}
                className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 h-9 text-xs"
              >
                {placeBidMutation.isPending ? 'Placing…' : 'Place Bid'}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}