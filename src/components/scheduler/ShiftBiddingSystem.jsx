import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TrendingUp, DollarSign, Clock, Award } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import GlassCard from '../ui/GlassCard';

export default function ShiftBiddingSystem({ openShifts = [], stations, currentUser }) {
  const [showBidModal, setShowBidModal] = useState(false);
  const [selectedShift, setSelectedShift] = useState(null);
  const [bidAmount, setBidAmount] = useState(0);
  const queryClient = useQueryClient();

  const { data: bids = [] } = useQuery({
    queryKey: ['shift-bids'],
    queryFn: () => base44.entities.ShiftBid.list('-bid_date', 100),
    staleTime: 2 * 60 * 1000
  });

  const placeBidMutation = useMutation({
    mutationFn: (data) => base44.entities.ShiftBid.create({
      ...data,
      bidder_email: currentUser.email,
      bidder_name: currentUser.full_name,
      bid_date: new Date().toISOString()
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['shift-bids']);
      toast.success('Bid placed successfully');
      setShowBidModal(false);
      setBidAmount(0);
    }
  });

  const acceptBidMutation = useMutation({
    mutationFn: async (bidId) => {
      const bid = bids.find(b => b.id === bidId);
      await base44.entities.ShiftBid.update(bidId, { status: 'accepted' });
      
      // Create the shift assignment
      await base44.entities.EmployeeShift.create({
        employee_email: bid.bidder_email,
        employee_name: bid.bidder_name,
        shift_type: bid.shift_type,
        station: bid.station,
        role: bid.role,
        start_date: bid.shift_date,
        end_date: bid.shift_date,
        start_time: '07:00',
        end_time: '07:00',
        is_overtime: true,
        status: 'scheduled'
      });
      
      // Reject other bids for same shift
      const sameshiftBids = bids.filter(b => 
        b.shift_date === bid.shift_date && 
        b.shift_type === bid.shift_type && 
        b.station === bid.station &&
        b.id !== bidId &&
        b.status === 'pending'
      );
      
      for (const otherBid of sameshiftBids) {
        await base44.entities.ShiftBid.update(otherBid.id, { status: 'rejected' });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['shift-bids']);
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Bid accepted and shift assigned');
    }
  });

  const myBids = bids.filter(b => b.bidder_email === currentUser?.email && b.status === 'pending');
  const pendingBids = bids.filter(b => b.status === 'pending');
  const isAdmin = currentUser?.role === 'admin';

  // Group bids by shift
  const bidsByShift = pendingBids.reduce((acc, bid) => {
    const key = `${bid.shift_date}-${bid.shift_type}-${bid.station}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(bid);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-white flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-emerald-400" />
          Shift Bidding
        </h3>
        <span className="text-xs text-slate-400">{myBids.length} active bids</span>
      </div>

      {!isAdmin && openShifts.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-slate-300">Available Shifts</h4>
          {openShifts.map((shift, idx) => {
            const station = stations.find(s => s.id === shift.station);
            const hasBid = myBids.some(b => 
              b.shift_date === shift.date && 
              b.shift_type === shift.type && 
              b.station === shift.station
            );
            
            return (
              <GlassCard key={idx} className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h5 className="text-white font-semibold text-sm">
                      {shift.role} - {shift.type} Shift
                    </h5>
                    <p className="text-xs text-slate-400 mt-1">
                      {format(new Date(shift.date), 'MMM d, yyyy')} • {station?.name} • {shift.hours}h
                    </p>
                  </div>
                  {!hasBid ? (
                    <Button size="sm" onClick={() => {
                      setSelectedShift(shift);
                      setShowBidModal(true);
                    }} className="bg-gradient-to-r from-emerald-500 to-teal-600 text-xs">
                      <DollarSign className="w-3 h-3 mr-1" />
                      Place Bid
                    </Button>
                  ) : (
                    <span className="text-xs text-emerald-400">Bid Placed</span>
                  )}
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      {isAdmin && Object.keys(bidsByShift).length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-slate-300">Pending Bids</h4>
          {Object.entries(bidsByShift).map(([key, shiftBids]) => {
            const topBid = shiftBids.sort((a, b) => b.bid_amount - a.bid_amount)[0];
            const station = stations.find(s => s.id === topBid.station);
            
            return (
              <GlassCard key={key} className="p-4">
                <div className="space-y-3">
                  <div>
                    <h5 className="text-white font-semibold text-sm">
                      {topBid.role} - {topBid.shift_type} Shift
                    </h5>
                    <p className="text-xs text-slate-400 mt-1">
                      {format(new Date(topBid.shift_date), 'MMM d, yyyy')} • {station?.name}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500">{shiftBids.length} bid(s):</p>
                    {shiftBids.sort((a, b) => b.bid_amount - a.bid_amount).map(bid => (
                      <div key={bid.id} className="flex items-center justify-between p-2 bg-slate-800/50 rounded">
                        <div className="flex items-center gap-2">
                          <Award className={`w-4 h-4 ${bid.id === topBid.id ? 'text-yellow-400' : 'text-slate-500'}`} />
                          <span className="text-xs text-white">{bid.bidder_name}</span>
                          <span className="text-xs text-slate-400">• Priority: {bid.bid_amount}</span>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => acceptBidMutation.mutate(bid.id)} className="text-xs h-7 border-green-500/50 text-green-400 hover:bg-green-500/10">
                          Accept
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      {!isAdmin && myBids.length === 0 && openShifts.length === 0 && (
        <GlassCard className="p-8">
          <p className="text-slate-400 text-center text-sm">No shifts available for bidding</p>
        </GlassCard>
      )}

      <Dialog open={showBidModal} onOpenChange={setShowBidModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-sm !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="text-sm sm:text-base">Place Bid</DialogTitle>
          </DialogHeader>
          {selectedShift && (
            <div className="space-y-3">
              <div className="p-3 bg-slate-800/50 rounded-lg">
                <p className="text-xs text-slate-400 mb-1">Shift Details</p>
                <p className="text-sm text-white font-medium">{selectedShift.role} - {selectedShift.type}</p>
                <p className="text-xs text-slate-400 mt-1">{format(new Date(selectedShift.date), 'MMM d, yyyy')}</p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Bid Priority (higher = better chance)</Label>
                <Input 
                  type="number" 
                  value={bidAmount} 
                  onChange={(e) => setBidAmount(parseInt(e.target.value) || 0)} 
                  className="bg-slate-800/50 border-slate-700/50 text-xs h-9"
                  placeholder="Enter priority score (e.g., 100)"
                />
                <p className="text-xs text-slate-500 mt-1">Based on seniority, availability, and preference</p>
              </div>
              <Button 
                onClick={() => placeBidMutation.mutate({
                  ...selectedShift,
                  shift_date: selectedShift.date,
                  shift_type: selectedShift.type,
                  bid_amount: bidAmount
                })} 
                disabled={bidAmount <= 0}
                className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 h-9 text-xs"
              >
                Place Bid
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}