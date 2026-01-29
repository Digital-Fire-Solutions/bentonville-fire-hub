import React, { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Pill, Shield, CheckCircle, AlertTriangle, FileText } from 'lucide-react';
import { format } from 'date-fns';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { toast } from 'sonner';
import UserSearchSelect from '../ui/UserSearchSelect';

function SignatureCanvas({ onSave, label }) {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);

  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    const canvas = canvasRef.current;
    onSave(canvas.toDataURL());
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    onSave('');
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <canvas
        ref={canvasRef}
        width={400}
        height={150}
        className="border border-slate-600 rounded-lg bg-white cursor-crosshair w-full"
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
      />
      <Button onClick={clear} variant="outline" size="sm">Clear</Button>
    </div>
  );
}

export default function NarcoticsChecks({ stations, currentUser }) {
  const [selectedStation, setSelectedStation] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [showCheckModal, setShowCheckModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [checkItems, setCheckItems] = useState([]);
  const [witnessEmail, setWitnessEmail] = useState('');
  const [witnessName, setWitnessName] = useState('');
  const [paramedicSignature, setParamedicSignature] = useState('');
  const [witnessSignature, setWitnessSignature] = useState('');
  const [notes, setNotes] = useState('');
  const [eventType, setEventType] = useState('shift_change');

  const queryClient = useQueryClient();

  const { data: locations = [] } = useQuery({
    queryKey: ['narcotics-locations'],
    queryFn: () => base44.entities.NarcoticsLocation.filter({ is_active: true }, 'order')
  });

  const { data: inventory = [] } = useQuery({
    queryKey: ['narcotics-inventory', selectedLocation],
    queryFn: () => base44.entities.NarcoticsInventory.filter({ 
      location_id: selectedLocation, 
      is_active: true 
    }),
    enabled: !!selectedLocation
  });

  const { data: checks = [] } = useQuery({
    queryKey: ['narcotics-checks', selectedStation],
    queryFn: () => base44.entities.NarcoticsCheck.filter({ 
      station_id: selectedStation 
    }, '-check_date', 50),
    enabled: !!selectedStation
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list()
  });

  const createCheckMutation = useMutation({
    mutationFn: (data) => base44.entities.NarcoticsCheck.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['narcotics-checks']);
      setShowCheckModal(false);
      resetForm();
      toast.success('Narcotics check completed');
    }
  });

  const resetForm = () => {
    setCheckItems([]);
    setWitnessEmail('');
    setWitnessName('');
    setParamedicSignature('');
    setWitnessSignature('');
    setNotes('');
    setEventType('shift_change');
  };

  const handleStartCheck = () => {
    // Group inventory by medication and lot
    const grouped = inventory.reduce((acc, item) => {
      const key = `${item.medication_name}-${item.lot_number}`;
      if (!acc[key]) {
        acc[key] = {
          medication_name: item.medication_name,
          lot_number: item.lot_number,
          seal_number: '',
          quantity_expected: 0,
          quantity_actual: 0,
          discrepancy: false
        };
      }
      acc[key].quantity_expected += item.quantity;
      return acc;
    }, {});

    setCheckItems(Object.values(grouped));
    setShowCheckModal(true);
  };

  const handleSubmitCheck = () => {
    if (!witnessEmail || !paramedicSignature || !witnessSignature) {
      toast.error('Please complete all signatures');
      return;
    }

    const hasDiscrepancy = checkItems.some(item => item.quantity_actual !== item.quantity_expected);
    const location = locations.find(l => l.id === selectedLocation);

    createCheckMutation.mutate({
      location_id: selectedLocation,
      location_name: location?.name || '',
      station_id: selectedStation,
      event_type: eventType,
      check_date: new Date().toISOString(),
      checked_by: currentUser.full_name,
      checked_by_email: currentUser.email,
      witness_name: witnessName,
      witness_email: witnessEmail,
      paramedic_signature: paramedicSignature,
      witness_signature: witnessSignature,
      items: checkItems,
      notes,
      has_discrepancy: hasDiscrepancy
    });
  };

  const updateCheckItem = (index, field, value) => {
    const updated = [...checkItems];
    updated[index][field] = value;
    if (field === 'quantity_actual') {
      updated[index].discrepancy = parseInt(value) !== updated[index].quantity_expected;
    }
    setCheckItems(updated);
  };

  const stationLocations = selectedStation ? locations.filter(l => l.station_id === selectedStation) : [];

  return (
    <div className="space-y-6">
      <GlassCard className="p-6 bg-gradient-to-br from-purple-500/10 to-indigo-500/10 border-purple-500/20">
        <div className="flex items-center gap-3 mb-4">
          <Pill className="w-8 h-8 text-purple-400" />
          <div>
            <h2 className="text-2xl font-bold text-white">Narcotics Checks</h2>
            <p className="text-slate-400 text-sm">Verify quantities and seals</p>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4 mb-4">
          <div>
            <Label className="text-slate-300">Station</Label>
            <Select value={selectedStation} onValueChange={setSelectedStation}>
              <SelectTrigger className="bg-slate-700 border-slate-600 text-white mt-1">
                <SelectValue placeholder="Select station..." />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                {stations.map(s => (
                  <SelectItem key={s.id} value={s.id} className="text-white">Station {s.number}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-slate-300">Location</Label>
            <Select value={selectedLocation} onValueChange={setSelectedLocation} disabled={!selectedStation}>
              <SelectTrigger className="bg-slate-700 border-slate-600 text-white mt-1">
                <SelectValue placeholder="Select location..." />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                {stationLocations.map(l => (
                  <SelectItem key={l.id} value={l.id} className="text-white">{l.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex gap-3">
          <Button 
            onClick={handleStartCheck} 
            disabled={!selectedLocation || inventory.length === 0}
            className="bg-purple-600 hover:bg-purple-700"
          >
            <CheckCircle className="w-4 h-4 mr-2" />
            Start Check
          </Button>
          <Button 
            onClick={() => setShowHistoryModal(true)} 
            disabled={!selectedStation}
            variant="outline"
            className="border-slate-600 text-white hover:bg-slate-700"
          >
            <FileText className="w-4 h-4 mr-2" />
            View History
          </Button>
        </div>
      </GlassCard>

      {/* Check Modal */}
      <Dialog open={showCheckModal} onOpenChange={setShowCheckModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-4xl shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Narcotics Check - {locations.find(l => l.id === selectedLocation)?.name}</DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            <div>
              <Label>Event</Label>
              <Select value={eventType} onValueChange={setEventType}>
                <SelectTrigger className="bg-slate-700 border-slate-600 text-white mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  <SelectItem value="shift_change" className="text-white">Shift Change</SelectItem>
                  <SelectItem value="used_removed" className="text-white">Used/Removed</SelectItem>
                  <SelectItem value="waste" className="text-white">Waste</SelectItem>
                  <SelectItem value="expiration" className="text-white">EXP</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <h3 className="font-semibold text-white mb-3">Items to Verify</h3>
              <div className="space-y-3">
                {checkItems.map((item, index) => (
                  <div key={index} className={`p-4 rounded-lg border ${item.discrepancy ? 'bg-red-500/10 border-red-500/50' : 'bg-slate-700/30 border-slate-600/50'}`}>
                    <div className="grid md:grid-cols-5 gap-3">
                      <div className="md:col-span-2">
                        <Label className="text-xs">Medication</Label>
                        <div className="font-medium text-white">{item.medication_name}</div>
                        <div className="text-xs text-slate-400">Lot: {item.lot_number}</div>
                      </div>
                      <div>
                        <Label className="text-xs">Seal Number</Label>
                        <Input
                          value={item.seal_number}
                          onChange={(e) => updateCheckItem(index, 'seal_number', e.target.value)}
                          className="bg-slate-800/50 border-slate-700/50 mt-1"
                          placeholder="Enter seal #"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Expected</Label>
                        <div className="text-lg font-bold text-green-400 mt-1">{item.quantity_expected}</div>
                      </div>
                      <div>
                        <Label className="text-xs">Actual Count</Label>
                        <Input
                          type="number"
                          value={item.quantity_actual}
                          onChange={(e) => updateCheckItem(index, 'quantity_actual', e.target.value)}
                          className="bg-slate-800/50 border-slate-700/50 mt-1"
                        />
                      </div>
                    </div>
                    {item.discrepancy && (
                      <div className="mt-2 flex items-center gap-2 text-red-400 text-sm">
                        <AlertTriangle className="w-4 h-4" />
                        Discrepancy detected
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <Label>Notes (Optional)</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="bg-slate-800/50 border-slate-700/50 mt-1"
                rows={3}
              />
            </div>

            <div>
              <Label>Witness</Label>
              <UserSearchSelect
                users={users}
                value={witnessEmail}
                onValueChange={(value) => {
                  const user = users.find(u => u.email === value);
                  setWitnessEmail(value);
                  setWitnessName(user?.full_name || '');
                }}
                placeholder="Select witness"
                className="bg-slate-700 border-slate-600 text-white mt-1 w-full"
              />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <SignatureCanvas 
                onSave={setParamedicSignature} 
                label="Paramedic Signature" 
              />
              <SignatureCanvas 
                onSave={setWitnessSignature} 
                label="Witness Signature" 
              />
            </div>

            <Button
              onClick={handleSubmitCheck}
              disabled={!witnessEmail || !paramedicSignature || !witnessSignature || checkItems.some(i => !i.seal_number)}
              className="w-full bg-purple-600 hover:bg-purple-700"
            >
              Complete Check
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* History Modal */}
      <Dialog open={showHistoryModal} onOpenChange={setShowHistoryModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-3xl shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Check History</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {checks.length === 0 ? (
              <p className="text-slate-400 text-center py-8">No checks recorded</p>
            ) : (
              checks.map(check => {
                return (
                  <div key={check.id} className={`p-4 rounded-lg border ${check.has_discrepancy ? 'bg-red-500/10 border-red-500/50' : 'bg-slate-700/30 border-slate-600/50'}`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-semibold text-white">{check.location_name}</h4>
                          <span className="text-xs px-2 py-0.5 rounded bg-blue-500/30 text-blue-300 capitalize">
                            {check.event_type?.replace('_', ' ')}
                          </span>
                          {check.has_discrepancy && (
                            <span className="text-xs px-2 py-0.5 rounded bg-red-500/30 text-red-300">Discrepancy</span>
                          )}
                        </div>
                        <div className="text-sm text-slate-400 mt-1">
                          {format(new Date(check.check_date), 'MMM d, yyyy h:mm a')}
                        </div>
                        <div className="text-sm text-slate-300 mt-1">
                          Event: <span className="capitalize">{check.event_type?.replace('_', ' ')}</span>
                        </div>
                        <div className="text-sm text-slate-300 mt-1">
                          Checked by: {check.checked_by} • Witness: {check.witness_name}
                        </div>
                        {check.notes && (
                          <div className="text-sm text-slate-400 mt-1">Notes: {check.notes}</div>
                        )}
                        <div className="mt-3 space-y-1">
                          {check.items?.map((item, idx) => (
                            <div key={idx} className="text-xs text-slate-400">
                              {item.medication_name} (Lot: {item.lot_number}) - Seal: {item.seal_number} - Count: {item.quantity_actual}/{item.quantity_expected}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}