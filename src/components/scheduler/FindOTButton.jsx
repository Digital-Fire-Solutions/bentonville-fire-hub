import React, { useState, useMemo } from 'react';
import { Zap, AlertCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { format, parseISO } from 'date-fns';

export default function FindOTButton({ shifts, stations, currentUser, onOTSelected }) {
  const [showOTModal, setShowOTModal] = useState(false);
  const [availableOT, setAvailableOT] = useState([]);
  const [selectedShifts, setSelectedShifts] = useState(['A', 'B', 'C']);
  const [selectedType, setSelectedType] = useState(['shift']);

  const filteredOT = useMemo(() => {
    return availableOT.filter(ot => {
      const matchesShift = ot.shifts.some(s => selectedShifts.includes(s.shift_type));
      const matchesType = ot.shifts.some(s => {
        const type = s.shift_type === 'Kelly Day' || s.shift_type === 'Training' ? 'special' : 'shift';
        return selectedType.includes(type);
      });
      return matchesShift && matchesType;
    });
  }, [availableOT, selectedShifts, selectedType]);

  const findOT = () => {
    if (!currentUser?.email) return;

    const userShifts = shifts.filter(s => s.employee_email === currentUser.email);
    const userShiftDates = new Set(userShifts.map(s => s.start_date));

    const potentialOT = shifts
      .filter(s => !userShiftDates.has(s.start_date))
      .reduce((acc, shift) => {
        const existing = acc.find(item => item.date === shift.start_date);
        if (existing) {
          existing.count += 1;
          existing.employees.push(shift.employee_name);
          existing.shifts.push(shift);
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
      .filter(item => item.count >= 2)
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .slice(0, 10);

    setAvailableOT(potentialOT);
    setShowOTModal(true);
  };

  const toggleShift = (shift) => {
    setSelectedShifts(prev => 
      prev.includes(shift) ? prev.filter(s => s !== shift) : [...prev, shift]
    );
  };

  const toggleType = (type) => {
    setSelectedType(prev => 
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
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
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-2xl max-h-[85vh] overflow-y-auto !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Zap className="w-5 h-5 text-amber-400" />
              Available OT Opportunities
            </DialogTitle>
          </DialogHeader>

          {/* Filters */}
          <div className="space-y-3 pb-4 border-b border-slate-700/50">
            <div>
              <p className="text-xs font-semibold text-slate-300 mb-2">Shift Type</p>
              <div className="flex gap-2 flex-wrap">
                {['A', 'B', 'C'].map(shift => (
                  <button
                    key={shift}
                    onClick={() => toggleShift(shift)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                      selectedShifts.includes(shift)
                        ? 'bg-blue-500/30 border border-blue-500/50 text-blue-200'
                        : 'bg-slate-700/30 border border-slate-600/50 text-slate-400 hover:bg-slate-700/50'
                    }`}
                  >
                    {shift}-Shift
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-300 mb-2">Shift Category</p>
              <div className="flex gap-2 flex-wrap">
                {['shift', 'special'].map(type => (
                  <button
                    key={type}
                    onClick={() => toggleType(type)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                      selectedType.includes(type)
                        ? 'bg-purple-500/30 border border-purple-500/50 text-purple-200'
                        : 'bg-slate-700/30 border border-slate-600/50 text-slate-400 hover:bg-slate-700/50'
                    }`}
                  >
                    {type === 'shift' ? 'Regular Shifts' : 'Training/Special'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Results */}
          {filteredOT.length === 0 ? (
            <div className="py-8 text-center">
              <AlertCircle className="w-10 h-10 text-slate-500 mx-auto mb-2" />
              <p className="text-slate-400 text-sm">No OT shifts match your filters</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[50vh] overflow-y-auto">
              {filteredOT.map((ot) => (
                <div
                  key={ot.date}
                  onClick={() => onOTSelected?.(ot)}
                  className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg hover:bg-amber-500/20 transition-colors cursor-pointer group"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <span className="font-semibold text-white block">
                        {format(parseISO(ot.date), 'EEE, MMM d, yyyy')}
                      </span>
                      <div className="flex gap-1 mt-1 flex-wrap">
                        {[...new Set(ot.shifts.map(s => s.shift_type))].map(st => (
                          <span key={st} className="text-xs bg-slate-700/50 text-slate-300 px-2 py-0.5 rounded">
                            {st}
                          </span>
                        ))}
                      </div>
                    </div>
                    <span className="text-xs bg-amber-500/30 text-amber-200 px-2 py-1 rounded whitespace-nowrap">
                      {ot.count} staffed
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