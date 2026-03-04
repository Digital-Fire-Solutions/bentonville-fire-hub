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
import { getUserDisplayName } from '../utils/userUtils';
import UserSearchSelect from '../ui/UserSearchSelect';

function SignatureCanvas({ onSave, label }) {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);

  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    
    if (e.touches) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    }
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const startDrawing = (e) => {
    e.preventDefault();
    const coords = getCoordinates(e);
    const ctx = canvasRef.current.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const coords = getCoordinates(e);
    const ctx = canvasRef.current.getContext('2d');
    ctx.lineTo(coords.x, coords.y);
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
        className="border border-slate-600 rounded-lg bg-white cursor-crosshair w-full touch-none"
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
        onTouchStart={startDrawing}
        onTouchMove={draw}
        onTouchEnd={stopDrawing}
      />
      <Button onClick={clear} size="sm" className="bg-red-600 hover:bg-red-700 text-white font-semibold">Clear</Button>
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
  const [sealNumber, setSealNumber] = useState('');
  const [newSealNumber, setNewSealNumber] = useState('');
  const [runNumber, setRunNumber] = useState('');
  const [previousCheck, setPreviousCheck] = useState(null);
  const [hasDiscrepancies, setHasDiscrepancies] = useState(false);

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
    queryKey: ['narcotics-checks', selectedStation, selectedLocation],
    queryFn: async () => {
      const allChecks = await base44.entities.NarcoticsCheck.list('-check_date', 100);
      return allChecks.filter(c => 
        c.station_id === selectedStation || 
        (selectedLocation && c.location_id === selectedLocation)
      );
    },
    enabled: !!selectedStation
  });

  const { data: notificationUsers = [] } = useQuery({
    queryKey: ['narcotics-notification-users'],
    queryFn: () => base44.entities.NarcoticsNotificationUser.filter({ is_active: true })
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
    setSealNumber('');
    setNewSealNumber('');
    setRunNumber('');
    setPreviousCheck(null);
    setHasDiscrepancies(false);
  };

  const handleStartCheck = async () => {
    // Get previous check for this location
    const previousChecks = await base44.entities.NarcoticsCheck.filter({ 
      location_id: selectedLocation 
    }, '-check_date', 1);

    const prev = previousChecks[0] || null;
    setPreviousCheck(prev);

    if (eventType === 'used_removed') {
      // For used/removed, show individual active vials
      const activeVials = inventory.filter(inv => inv.is_active);
      const items = activeVials.map(inv => ({
        inventory_id: inv.id,
        medication_name: inv.medication_name,
        lot_number: inv.lot_number,
        expiration_date: inv.expiration_date,
        quantity_expected: inv.quantity,
        quantity_actual: inv.quantity,
        discrepancy: false,
        administered: 0,
        wasted: 0,
        selected: false
      }));
      setCheckItems(items);
    } else {
      // For other event types, group by medication and lot
      const grouped = inventory.reduce((acc, item) => {
        const key = `${item.medication_name}-${item.lot_number}`;
        if (!acc[key]) {
          acc[key] = {
            medication_name: item.medication_name,
            lot_number: item.lot_number,
            quantity_expected: 0,
            quantity_actual: 0,
            discrepancy: false,
            administered: 0,
            wasted: 0,
            selected: false
          };
        }
        acc[key].quantity_expected += item.quantity;
        return acc;
      }, {});

      setCheckItems(Object.values(grouped));
    }
    
    // Pre-fill seal number from previous check
    if (prev?.seal_number) {
      setSealNumber(prev.seal_number);
    }
    
    setShowCheckModal(true);
  };

  const handleSubmitCheck = async () => {
    if (!witnessEmail || !paramedicSignature || !witnessSignature || !sealNumber) {
      toast.error('Please complete all required fields');
      return;
    }

    // Check for quantity discrepancies
    const quantityDiscrepancy = checkItems.some(item => item.quantity_actual !== item.quantity_expected);
    
    // Check seal number against previous check
    let sealDiscrepancy = false;
    if (previousCheck && previousCheck.seal_number && previousCheck.seal_number !== sealNumber) {
      sealDiscrepancy = true;
    }
    
    const hasDiscrepancy = quantityDiscrepancy || sealDiscrepancy;
    const location = locations.find(l => l.id === selectedLocation);

    // Create the check record
    const checkData = {
      location_id: selectedLocation,
      location_name: location?.name || '',
      station_id: selectedStation,
      event_type: eventType,
      check_date: new Date().toISOString(),
      checked_by: getUserDisplayName(currentUser),
      checked_by_email: currentUser.email,
      witness_name: witnessName,
      witness_email: witnessEmail,
      paramedic_signature: paramedicSignature,
      witness_signature: witnessSignature,
      seal_number: sealNumber,
      new_seal_number: newSealNumber || undefined,
      run_number: runNumber || undefined,
      items: checkItems,
      notes,
      has_discrepancy: hasDiscrepancy
    };

    // Update inventory quantities for used_removed and expiration events
    if (eventType === 'used_removed' || eventType === 'expiration') {
      const inventoryUpdates = [];

      for (const item of checkItems) {
        if (eventType === 'used_removed' && !item.selected) continue; // Skip unselected items for used_removed

        if (eventType === 'used_removed') {
          // Mark specific vial as inactive
          inventoryUpdates.push(
            base44.entities.NarcoticsInventory.update(item.inventory_id, { is_active: false })
          );

          // Create single transaction log with both administered and wasted
          const reasonParts = [];
          if (item.administered > 0) reasonParts.push(`Administered: ${item.administered}`);
          if (item.wasted > 0) reasonParts.push(`Wasted: ${item.wasted}`);

          inventoryUpdates.push(
            base44.entities.NarcoticsTransaction.create({
              inventory_id: item.inventory_id,
              location_id: selectedLocation,
              station_id: selectedStation,
              medication_name: item.medication_name,
              transaction_type: 'used_removed',
              quantity_change: -1,
              quantity_before: 1,
              quantity_after: 0,
              performed_by: getUserDisplayName(currentUser),
              performed_by_email: currentUser.email,
              reason: runNumber ? `Run #${runNumber}: ${reasonParts.join(', ')}` : reasonParts.join(', '),
              notes: notes || '',
              witness_name: witnessName,
              transaction_date: new Date().toISOString(),
              session_id: crypto.randomUUID()
            })
          );
        } else if (eventType === 'expiration') {
          const quantityChange = item.quantity_expected - item.quantity_actual;

          if (quantityChange > 0) {
            // Find the inventory items to update
            const itemsToUpdate = inventory.filter(
              inv => inv.medication_name === item.medication_name && inv.lot_number === item.lot_number
            );

            let remaining = quantityChange;
            for (const inv of itemsToUpdate) {
              if (remaining <= 0) break;

              // Mark as inactive for expiration
              inventoryUpdates.push(
                base44.entities.NarcoticsInventory.update(inv.id, { is_active: false })
              );

              // Create transaction log
              inventoryUpdates.push(
                base44.entities.NarcoticsTransaction.create({
                  inventory_id: inv.id,
                  location_id: selectedLocation,
                  station_id: selectedStation,
                  medication_name: inv.medication_name,
                  transaction_type: 'expiration',
                  quantity_change: -1,
                  quantity_before: 1,
                  quantity_after: 0,
                  performed_by: getUserDisplayName(currentUser),
                  performed_by_email: currentUser.email,
                  reason: 'Expired - removed from inventory',
                  notes: notes || '',
                  transaction_date: new Date().toISOString(),
                  session_id: crypto.randomUUID()
                })
              );

              remaining--;
            }
          }
        }
      }

      await Promise.all(inventoryUpdates);
    }

    // If there's a discrepancy, create an alert and notify users
    if (hasDiscrepancy) {
      const discrepancyDetails = [];
      if (sealDiscrepancy) {
        discrepancyDetails.push(`Seal number mismatch: Expected "${previousCheck.seal_number}", Found "${sealNumber}"`);
      }
      if (quantityDiscrepancy) {
        checkItems.forEach(item => {
          if (item.quantity_actual !== item.quantity_expected) {
            discrepancyDetails.push(`${item.medication_name} (Lot: ${item.lot_number}): Expected ${item.quantity_expected}, Found ${item.quantity_actual}`);
          }
        });
      }

      // Create alert
      await base44.entities.NarcoticsAlert.create({
        alert_type: 'discrepancy',
        medication_name: checkData.location_name,
        message: `Discrepancy detected at ${checkData.location_name}: ${discrepancyDetails.join('; ')}`,
        station_id: selectedStation,
        location_id: selectedLocation,
        is_resolved: false
      });

      const alertMessage = `Discrepancy detected at ${checkData.location_name}, Station ${stations.find(s => s.id === selectedStation)?.number}. ${discrepancyDetails.join('; ')}`;

      // Send notifications and emails to configured users
      const notificationPromises = notificationUsers.map(async (user) => {
        // Create in-app notification
        await base44.entities.Notification.create({
          user_email: user.user_email,
          type: 'system',
          title: '🚨 Narcotics Discrepancy Alert',
          message: alertMessage,
          priority: 'urgent',
          is_read: false,
          related_entity_id: selectedLocation
        });

        // Send email
        try {
          await base44.integrations.Core.SendEmail({
            to: user.user_email,
            subject: '🚨 Narcotics Discrepancy Alert',
            body: `<h2>Narcotics Discrepancy Detected</h2>
                   <p>${alertMessage}</p>
                   <p><strong>Checked by:</strong> ${getUserDisplayName(currentUser)}</p>
                   <p><strong>Witness:</strong> ${witnessName}</p>
                   <p><strong>Time:</strong> ${new Date().toLocaleString()}</p>
                   <p>Please review this alert in the Department Checks system.</p>`
          });
        } catch (e) {
          console.error('Failed to send email:', e);
        }
      });

      await Promise.all(notificationPromises);
    }

    createCheckMutation.mutate(checkData);
  };

  const updateCheckItem = (index, field, value) => {
    const updated = [...checkItems];
    updated[index][field] = value;
    
    if (field === 'quantity_actual') {
      updated[index].discrepancy = parseInt(value) !== updated[index].quantity_expected;
    }
    
    // For used/removed event, auto-calculate quantity_actual based on administered and wasted
    if (eventType === 'used_removed' && (field === 'administered' || field === 'wasted')) {
      const administered = parseFloat(updated[index].administered) || 0;
      const wasted = parseFloat(updated[index].wasted) || 0;
      updated[index].quantity_actual = updated[index].quantity_expected - administered - wasted;
    }
    
    setCheckItems(updated);
    
    // Check for any discrepancies
    const quantityDiscrepancy = updated.some(item => item.discrepancy);
    const sealDiscrepancy = previousCheck?.seal_number && previousCheck.seal_number !== sealNumber;
    setHasDiscrepancies(quantityDiscrepancy || sealDiscrepancy);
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

        <div className="mb-4">
          <Label className="text-slate-300">Event Type</Label>
          <Select value={eventType} onValueChange={setEventType}>
            <SelectTrigger className="bg-slate-700 border-slate-600 text-white mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 text-white">
              <SelectItem value="shift_change" className="text-white">Shift Change</SelectItem>
              <SelectItem value="used_removed" className="text-white">Used/Removed</SelectItem>
              <SelectItem value="waste" className="text-white">Waste</SelectItem>
              <SelectItem value="expiration" className="text-white">Expiration</SelectItem>
            </SelectContent>
          </Select>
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
            className="border-slate-500 bg-slate-700/50 text-white hover:bg-slate-600 hover:border-slate-400"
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
            <div className="p-4 bg-slate-800/50 rounded-lg border border-slate-600/50 space-y-3">
              <div>
                <Label>Current Seal Number</Label>
                <Input
                  value={sealNumber}
                  onChange={(e) => {
                    setSealNumber(e.target.value);
                    if (previousCheck?.seal_number && previousCheck.seal_number !== e.target.value) {
                      setHasDiscrepancies(true);
                    }
                  }}
                  className="bg-slate-700/50 border-slate-600/50 mt-1"
                  placeholder="Enter current seal number"
                />
                {previousCheck?.seal_number && (
                  <p className="text-xs text-slate-400 mt-1">
                    Previous seal: {previousCheck.seal_number}
                    {sealNumber && previousCheck.seal_number !== sealNumber && (
                      <span className="text-red-400 ml-2">⚠️ Mismatch detected!</span>
                    )}
                  </p>
                )}
              </div>

              {(eventType === 'used_removed' || eventType === 'expiration') && (
                <div>
                  <Label>New Seal Number</Label>
                  <Input
                    value={newSealNumber}
                    onChange={(e) => setNewSealNumber(e.target.value)}
                    className="bg-slate-700/50 border-slate-600/50 mt-1"
                    placeholder="Enter new seal number"
                  />
                </div>
              )}

              {eventType === 'used_removed' && (
                <div>
                  <Label>Run Number</Label>
                  <Input
                    value={runNumber}
                    onChange={(e) => setRunNumber(e.target.value)}
                    className="bg-slate-700/50 border-slate-600/50 mt-1"
                    placeholder="Enter run number"
                  />
                </div>
              )}
            </div>

            <div>
              <h3 className="font-semibold text-white mb-3">Items to Verify</h3>
              {previousCheck && (
                <p className="text-xs text-slate-400 mb-3">
                  Comparing with previous check from {format(new Date(previousCheck.check_date), 'MMM d, yyyy h:mm a')}
                </p>
              )}
              <div className="space-y-3">
                {checkItems.map((item, index) => {
                  const prevItem = previousCheck?.items?.find(
                    p => p.medication_name === item.medication_name && p.lot_number === item.lot_number
                  );
                  
                  if (eventType === 'used_removed') {
                    return (
                      <div key={index} className={`p-4 rounded-lg border ${item.selected ? 'bg-indigo-500/10 border-indigo-500/50' : 'bg-slate-700/30 border-slate-600/50'}`}>
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={(e) => updateCheckItem(index, 'selected', e.target.checked)}
                            className="mt-1 w-4 h-4"
                          />
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-3">
                              <div>
                                <div className="font-medium text-white">{item.medication_name}</div>
                                <div className="text-xs text-slate-400">
                                  Lot: {item.lot_number} • Exp: {format(new Date(item.expiration_date), 'MMM d, yyyy')}
                                </div>
                                <div className="text-xs text-green-400 mt-1">1 vial</div>
                              </div>
                            </div>

                            {item.selected && (
                              <div className="grid grid-cols-2 gap-3 mt-3">
                                <div>
                                  <Label className="text-xs">Administered</Label>
                                  <Input
                                    type="number"
                                    step="0.1"
                                    value={item.administered}
                                    onChange={(e) => updateCheckItem(index, 'administered', e.target.value)}
                                    className="bg-slate-800/50 border-slate-700/50 mt-1"
                                    placeholder="0"
                                  />
                                </div>
                                <div>
                                  <Label className="text-xs">Wasted</Label>
                                  <Input
                                    type="number"
                                    step="0.1"
                                    value={item.wasted}
                                    onChange={(e) => updateCheckItem(index, 'wasted', e.target.value)}
                                    className="bg-slate-800/50 border-slate-700/50 mt-1"
                                    placeholder="0"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  }
                  
                  return (
                    <div key={index} className={`p-4 rounded-lg border ${item.discrepancy ? 'bg-red-500/10 border-red-500/50' : 'bg-slate-700/30 border-slate-600/50'}`}>
                      <div className="grid md:grid-cols-4 gap-3">
                        <div className="md:col-span-2">
                          <Label className="text-xs">Medication</Label>
                          <div className="font-medium text-white">{item.medication_name}</div>
                          <div className="text-xs text-slate-400">Lot: {item.lot_number}</div>
                          {prevItem && (
                            <div className="text-xs text-slate-500 mt-1">
                              Previous count: {prevItem.quantity_actual}
                            </div>
                          )}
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
                          Discrepancy detected: Expected {item.quantity_expected}, Found {item.quantity_actual}
                        </div>
                      )}
                    </div>
                  );
                })}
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
                  setWitnessName(user ? getUserDisplayName(user) : '');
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

            {hasDiscrepancies && (
              <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-lg">
                <div className="flex items-center gap-2 text-red-400 font-semibold">
                  <AlertTriangle className="w-5 h-5" />
                  Discrepancy Detected - Alert will be sent to administrators
                </div>
              </div>
            )}

            <Button
              onClick={handleSubmitCheck}
              disabled={!witnessEmail || !paramedicSignature || !witnessSignature || !sealNumber}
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
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                          <h4 className="font-semibold text-white text-lg">{check.location_name}</h4>
                          <span className="text-sm px-3 py-1 rounded-full bg-gradient-to-r from-purple-500/30 to-indigo-500/30 border border-purple-500/50 text-purple-200 capitalize font-medium">
                            {check.event_type?.replace('_', ' ') || 'N/A'}
                          </span>
                          {check.has_discrepancy && (
                            <span className="text-xs px-2 py-0.5 rounded bg-red-500/30 text-red-300">Discrepancy</span>
                          )}
                        </div>
                        <div className="text-sm text-slate-400 mt-1">
                          {format(new Date(check.check_date), 'MMM d, yyyy h:mm a')}
                        </div>
                        <div className="text-sm text-slate-300 mt-1">
                          Checked by: {check.checked_by} • Witness: {check.witness_name}
                        </div>
                        {check.notes && (
                          <div className="text-sm text-slate-400 mt-1">Notes: {check.notes}</div>
                        )}
                        <div className="text-sm text-slate-400 mt-1">
                          {check.seal_number && <div>Seal: {check.seal_number}</div>}
                          {check.new_seal_number && <div>New Seal: {check.new_seal_number}</div>}
                          {check.run_number && <div>Run #: {check.run_number}</div>}
                        </div>
                        <div className="mt-3 space-y-1">
                          {check.items?.map((item, idx) => (
                            <div key={idx} className="text-xs text-slate-400">
                              {item.medication_name} (Lot: {item.lot_number}) - Count: {item.quantity_actual}/{item.quantity_expected}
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