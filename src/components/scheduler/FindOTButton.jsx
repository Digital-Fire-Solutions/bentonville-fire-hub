import React, { useState } from 'react';
import { Zap, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { format, parseISO, isWithinInterval } from 'date-fns';

export default function FindOTButton({ shifts, stations, currentUser }) {
  const [showOTModal, setShowOTModal] = useState(false);
  const [availableOT, setAvailableOT] = useState([]);

  const findOT = () => {
    if (!currentUser?.email) return;

    const userShifts = shifts.filter(s => s.employee_email === currentUser.email);
    const userShiftDates = new Set(userShifts.map(s => s.start_date));

    // Find shifts where user isn't scheduled but others are
    const potentialOT = shifts
      .filter(s => !userShiftDates.has(s.start_date)) // User not on this shift
      .reduce((acc, shift) => {
        const existing = acc.find(item => item.date === shift.start_date);
        if (existing) {
          existing.count += 1;
          existing.employees.push(shift.employee_name);
        } else {
          acc.push({
            date: shift.start_date,
            count: 1,
            employees: [shift.employee_name],
            shifts: [shift]
          });
        }
        return acc;
      }, [])
      .filter(item => item.count >= 2) // At least 2 people scheduled = coverage exists
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .slice(0, 5); // Top 5 options

    setAvailableOT(potentialOT);
    setShowOTModal(true);
  };

  return (
    <>
      <Button
        onClick={findOT}
        size="sm"
        className="gap-2 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700"
      >
        <Zap className="w-4 h-4" />
        Find OT
      </Button>

      <Dialog open={showOTModal} onOpenChange={setShowOTModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-400" />
              Available OT Opportunities
            </DialogTitle>
          </DialogHeader>
          
          {availableOT.length === 0 ? (
            <div className="py-8 text-center">
              <AlertCircle className="w-10 h-10 text-slate-500 mx-auto mb-2" />
              <p className="text-slate-400 text-sm">No OT shifts available right now</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[50vh] overflow-y-auto">
              {availableOT.map((ot) => (
                <div
                  key={ot.date}
                  className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg hover:bg-amber-500/15 transition-colors cursor-pointer"
                  onClick={() => {
                    setShowOTModal(false);
                    // User can contact these people to pick up shift
                  }}
                >
                  <div className="flex items-start justify-between mb-1">
                    <span className="font-semibold text-white">
                      {format(parseISO(ot.date), 'EEE, MMM d, yyyy')}
                    </span>
                    <span className="text-xs bg-amber-500/30 text-amber-200 px-2 py-1 rounded">
                      {ot.count} on shift
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    {ot.employees.slice(0, 2).join(', ')}{ot.employees.length > 2 ? ` +${ot.employees.length - 2}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}