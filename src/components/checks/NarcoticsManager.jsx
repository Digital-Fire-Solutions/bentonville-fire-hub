import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Pill, Plus, AlertTriangle, Calendar, User, Shield, FileText, Trash2, Filter } from 'lucide-react';
import { format } from 'date-fns';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { toast } from 'sonner';

const DEA_SCHEDULES = [
  { value: 'II', label: 'Schedule II (Highest Potential)', color: 'red' },
  { value: 'III', label: 'Schedule III', color: 'orange' },
  { value: 'IV', label: 'Schedule IV', color: 'yellow' },
  { value: 'V', label: 'Schedule V (Lowest Potential)', color: 'green' }
];

const TRANSACTION_TYPES = [
  { value: 'restock', label: '📥 Restock', requiresWitness: false },
  { value: 'count_verification', label: '🔍 Count Verification', requiresWitness: true },
  { value: 'administration', label: '💉 Administration', requiresWitness: false, requiresPatient: true },
  { value: 'waste', label: '🗑️ Waste', requiresWitness: true },
  { value: 'transfer_out', label: '📤 Transfer Out', requiresWitness: true },
  { value: 'transfer_in', label: '📥 Transfer In', requiresWitness: true },
  { value: 'discrepancy', label: '⚠️ Discrepancy', requiresWitness: true }
];

export default function NarcoticsManager({ stations, currentUser }) {
  const [selectedStation, setSelectedStation] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showTransactionModal, setShowTransactionModal] = useState(false);
  const [selectedInventory, setSelectedInventory] = useState(null);
  const [filterLocation, setFilterLocation] = useState('all');
  
  const [inventoryForm, setInventoryForm] = useState({
    medication_name: '',
    medication_id: '',
    dea_schedule: 'II',
    ndc_number: '',
    lot_number: '',
    expiration_date: '',
    quantity: 0,
    unit_of_measure: 'vials',
    min_quantity: 2,
    max_quantity: 20
  });

  const [transactionForm, setTransactionForm] = useState({
    transaction_type: 'count_verification',
    quantity_change: 0,
    reason: '',
    notes: '',
    witness_name: '',
    witness_email: '',
    patient_identifier: '',
    incident_number: ''
  });

  const queryClient = useQueryClient();

  const { data: locations = [] } = useQuery({
    queryKey: ['narcotics-locations'],
    queryFn: () => base44.entities.NarcoticsLocation.filter({ is_active: true }, 'order')
  });

  const { data: medications = [] } = useQuery({
    queryKey: ['narcotics-medications'],
    queryFn: () => base44.entities.NarcoticsMedication.filter({ is_active: true })
  });

  const { data: inventory = [] } = useQuery({
    queryKey: ['narcotics-inventory', selectedLocation],
    queryFn: () => base44.entities.NarcoticsInventory.filter({ location_id: selectedLocation, is_active: true }),
    enabled: !!selectedLocation
  });

  const { data: allInventory = [] } = useQuery({
    queryKey: ['narcotics-inventory-all', selectedStation],
    queryFn: () => base44.entities.NarcoticsInventory.filter({ 
      station_id: selectedStation, 
      is_active: true 
    }),
    enabled: !!selectedStation
  });

  const { data: transactions = [] } = useQuery({
    queryKey: ['narcotics-transactions', filterLocation],
    queryFn: () => {
      if (filterLocation === 'all') {
        return base44.entities.NarcoticsTransaction.filter({ 
          station_id: selectedStation 
        }, '-transaction_date', 200);
      }
      return base44.entities.NarcoticsTransaction.filter({ 
        location_id: filterLocation 
      }, '-transaction_date', 200);
    },
    enabled: !!selectedStation
  });

  const createInventoryMutation = useMutation({
    mutationFn: (data) => base44.entities.NarcoticsInventory.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['narcotics-inventory']);
      setShowAddModal(false);
      toast.success('Narcotic added to inventory');
    }
  });

  const createTransactionMutation = useMutation({
    mutationFn: async (data) => {
      const transaction = await base44.entities.NarcoticsTransaction.create(data);
      await base44.entities.NarcoticsInventory.update(selectedInventory.id, {
        quantity: data.quantity_after
      });
      
      // Check for alerts
      if (data.quantity_after < selectedInventory.min_quantity) {
        await base44.entities.NarcoticsAlert.create({
          inventory_id: selectedInventory.id,
          location_id: selectedInventory.location_id,
          medication_name: selectedInventory.medication_name,
          alert_type: 'low_quantity',
          message: `${selectedInventory.medication_name} is below minimum (${data.quantity_after}/${selectedInventory.min_quantity})`,
          current_quantity: data.quantity_after
        });
      }
      
      return transaction;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['narcotics-inventory']);
      queryClient.invalidateQueries(['narcotics-transactions']);
      queryClient.invalidateQueries(['narcotics-alerts']);
      setShowTransactionModal(false);
      setTransactionForm({
        transaction_type: 'count_verification',
        quantity_change: 0,
        reason: '',
        notes: '',
        witness_name: '',
        witness_email: '',
        patient_identifier: '',
        incident_number: ''
      });
      toast.success('Transaction recorded');
    }
  });

  const handleAddInventory = () => {
    if (!selectedLocation || !selectedStation) return;
    
    const selectedMed = medications.find(m => m.id === inventoryForm.medication_id);
    
    createInventoryMutation.mutate({
      ...inventoryForm,
      medication_name: selectedMed?.medication_name || inventoryForm.medication_name,
      dea_schedule: selectedMed?.dea_schedule || inventoryForm.dea_schedule,
      unit_of_measure: selectedMed?.default_unit || inventoryForm.unit_of_measure,
      min_quantity: selectedMed?.min_quantity || inventoryForm.min_quantity,
      max_quantity: selectedMed?.max_quantity || inventoryForm.max_quantity,
      location_id: selectedLocation,
      station_id: selectedStation
    });
  };

  const handleTransaction = () => {
    const selectedTxType = TRANSACTION_TYPES.find(t => t.value === transactionForm.transaction_type);
    
    if (selectedTxType.requiresWitness && (!transactionForm.witness_name || !transactionForm.witness_email)) {
      toast.error('Witness required for this transaction type');
      return;
    }
    
    if (selectedTxType.requiresPatient && !transactionForm.patient_identifier) {
      toast.error('Patient identifier required for administration');
      return;
    }

    const quantityAfter = selectedInventory.quantity + transactionForm.quantity_change;
    
    if (quantityAfter < 0) {
      toast.error('Resulting quantity cannot be negative');
      return;
    }

    createTransactionMutation.mutate({
      inventory_id: selectedInventory.id,
      location_id: selectedInventory.location_id,
      station_id: selectedStation,
      medication_name: selectedInventory.medication_name,
      transaction_type: transactionForm.transaction_type,
      quantity_change: transactionForm.quantity_change,
      quantity_before: selectedInventory.quantity,
      quantity_after: quantityAfter,
      performed_by: currentUser.full_name,
      performed_by_email: currentUser.email,
      witness_name: transactionForm.witness_name,
      witness_email: transactionForm.witness_email,
      reason: transactionForm.reason,
      notes: transactionForm.notes,
      patient_identifier: transactionForm.patient_identifier,
      incident_number: transactionForm.incident_number,
      transaction_date: new Date().toISOString()
    });
  };

  const stationLocations = selectedStation ? locations.filter(l => l.station_id === selectedStation) : [];
  const selectedTxType = TRANSACTION_TYPES.find(t => t.value === transactionForm.transaction_type);

  // Group transactions by location
  const transactionsByLocation = {};
  transactions.forEach(tx => {
    if (!transactionsByLocation[tx.location_id]) {
      transactionsByLocation[tx.location_id] = [];
    }
    transactionsByLocation[tx.location_id].push(tx);
  });

  return (
    <div className="space-y-6">
      <GlassCard className="p-6 bg-gradient-to-br from-red-500/10 to-orange-500/10 border-red-500/20">
        <div className="flex items-center gap-3 mb-4">
          <Shield className="w-8 h-8 text-red-400" />
          <div>
            <h2 className="text-2xl font-bold text-white">DEA Controlled Substances</h2>
            <p className="text-slate-400 text-sm">Track narcotics with full chain of custody</p>
          </div>
        </div>
        
        <div className="grid md:grid-cols-2 gap-4">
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

        {selectedLocation && (
          <Button onClick={() => setShowAddModal(true)} className="mt-4 bg-red-600 hover:bg-red-700">
            <Plus className="w-4 h-4 mr-2" />
            Add Controlled Substance
          </Button>
        )}
      </GlassCard>

      {selectedLocation && (
        <>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {inventory.map(item => {
              const isExpiringSoon = new Date(item.expiration_date) <= new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
              const isExpired = new Date(item.expiration_date) < new Date();
              const isLow = item.quantity <= item.min_quantity;
              const isHigh = item.quantity >= item.max_quantity;
              const schedule = DEA_SCHEDULES.find(s => s.value === item.dea_schedule);

              return (
                <GlassCard key={item.id} className={`p-4 ${
                  isExpired ? 'border-red-500/50 bg-red-500/5' : 
                  isLow ? 'border-amber-500/50 bg-amber-500/5' :
                  isExpiringSoon ? 'border-amber-500/30 bg-amber-500/3' : ''
                }`}>
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="text-lg font-bold text-white">{item.medication_name}</h3>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className={`text-xs px-2 py-0.5 rounded bg-${schedule?.color}-500/20 text-${schedule?.color}-300`}>
                          Schedule {item.dea_schedule}
                        </span>
                        {isExpired && <span className="text-xs px-2 py-0.5 rounded bg-red-500/20 text-red-300">EXPIRED</span>}
                        {isLow && <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">LOW</span>}
                        {isHigh && <span className="text-xs px-2 py-0.5 rounded bg-blue-500/20 text-blue-300">HIGH</span>}
                        {isExpiringSoon && !isExpired && <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">Exp Soon</span>}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-3xl font-bold text-white">{item.quantity}</div>
                      <div className="text-xs text-slate-400">{item.unit_of_measure}</div>
                      <div className="text-xs text-slate-500 mt-1">{item.min_quantity}-{item.max_quantity}</div>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs text-slate-400 mb-3">
                    {item.lot_number && <div>Lot: {item.lot_number}</div>}
                    {item.ndc_number && <div>NDC: {item.ndc_number}</div>}
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      Exp: {format(new Date(item.expiration_date), 'MMM d, yyyy')}
                    </div>
                  </div>

                  <Button 
                    onClick={() => {
                      setSelectedInventory(item);
                      setShowTransactionModal(true);
                    }}
                    className="w-full bg-indigo-600 hover:bg-indigo-700"
                    size="sm"
                  >
                    Record Transaction
                  </Button>
                </GlassCard>
              );
            })}
          </div>
        </>
      )}

      {selectedStation && (
        <GlassCard className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-400" />
              Transaction Log
            </h3>
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400" />
              <Select value={filterLocation} onValueChange={setFilterLocation}>
                <SelectTrigger className="bg-slate-700 border-slate-600 text-white w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  <SelectItem value="all" className="text-white">All Locations</SelectItem>
                  {stationLocations.map(l => (
                    <SelectItem key={l.id} value={l.id} className="text-white">{l.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {filterLocation === 'all' ? (
            <div className="space-y-6">
              {stationLocations.map(location => {
                const locationTxs = transactionsByLocation[location.id] || [];
                if (locationTxs.length === 0) return null;

                return (
                  <div key={location.id}>
                    <h4 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
                      <Pill className="w-5 h-5 text-red-400" />
                      {location.name}
                      <span className="text-sm text-slate-400">({locationTxs.length} transactions)</span>
                    </h4>
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {locationTxs.map(tx => {
                        const txType = TRANSACTION_TYPES.find(t => t.value === tx.transaction_type);
                        return (
                          <div key={tx.id} className="p-3 bg-slate-700/30 rounded-lg border border-slate-600/50">
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-medium text-white">{tx.medication_name}</span>
                                  <span className="text-xs text-slate-400">{txType?.label}</span>
                                  <span className={`text-sm font-semibold ${tx.quantity_change > 0 ? 'text-green-400' : 'text-red-400'}`}>
                                    {tx.quantity_change > 0 ? '+' : ''}{tx.quantity_change}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-400 mt-1">
                                  Count: {tx.quantity_before} → {tx.quantity_after}
                                </div>
                                {tx.reason && <div className="text-xs text-slate-300 mt-1">{tx.reason}</div>}
                                {tx.notes && <div className="text-xs text-slate-400 mt-1">Notes: {tx.notes}</div>}
                                {tx.witness_name && (
                                  <div className="text-xs text-amber-300 mt-1">👁️ Witness: {tx.witness_name}</div>
                                )}
                                {tx.patient_identifier && (
                                  <div className="text-xs text-blue-300 mt-1">Patient: {tx.patient_identifier}</div>
                                )}
                                {tx.incident_number && (
                                  <div className="text-xs text-blue-300 mt-1">PCR: {tx.incident_number}</div>
                                )}
                              </div>
                              <div className="text-right text-xs text-slate-500 ml-3">
                                <div>{format(new Date(tx.transaction_date), 'MMM d, h:mm a')}</div>
                                <div className="mt-1">by {tx.performed_by}</div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {transactions.map(tx => {
                const txType = TRANSACTION_TYPES.find(t => t.value === tx.transaction_type);
                return (
                  <div key={tx.id} className="p-3 bg-slate-700/30 rounded-lg border border-slate-600/50">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-white">{tx.medication_name}</span>
                          <span className="text-xs text-slate-400">{txType?.label}</span>
                          <span className={`text-sm font-semibold ${tx.quantity_change > 0 ? 'text-green-400' : 'text-red-400'}`}>
                            {tx.quantity_change > 0 ? '+' : ''}{tx.quantity_change}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 mt-1">
                          Count: {tx.quantity_before} → {tx.quantity_after}
                        </div>
                        {tx.reason && <div className="text-xs text-slate-300 mt-1">{tx.reason}</div>}
                        {tx.notes && <div className="text-xs text-slate-400 mt-1">Notes: {tx.notes}</div>}
                        {tx.witness_name && (
                          <div className="text-xs text-amber-300 mt-1">👁️ Witness: {tx.witness_name}</div>
                        )}
                        {tx.patient_identifier && (
                          <div className="text-xs text-blue-300 mt-1">Patient: {tx.patient_identifier}</div>
                        )}
                        {tx.incident_number && (
                          <div className="text-xs text-blue-300 mt-1">PCR: {tx.incident_number}</div>
                        )}
                      </div>
                      <div className="text-right text-xs text-slate-500 ml-3">
                        <div>{format(new Date(tx.transaction_date), 'MMM d, h:mm a')}</div>
                        <div className="mt-1">by {tx.performed_by}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </GlassCard>
      )}

      {/* Add Inventory Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Controlled Substance to Inventory</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Select from List or Add New</Label>
              <Select value={inventoryForm.medication_id} onValueChange={(v) => {
                const med = medications.find(m => m.id === v);
                setInventoryForm({
                  ...inventoryForm,
                  medication_id: v,
                  medication_name: med?.medication_name || '',
                  dea_schedule: med?.dea_schedule || 'II',
                  unit_of_measure: med?.default_unit || 'vials',
                  min_quantity: med?.min_quantity || 2,
                  max_quantity: med?.max_quantity || 20
                });
              }}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue placeholder="Select medication or enter new below" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {medications.map(m => (
                    <SelectItem key={m.id} value={m.id} className="text-white">
                      {m.medication_name} (Schedule {m.dea_schedule})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label>Medication Name</Label>
                <Input
                  value={inventoryForm.medication_name}
                  onChange={(e) => setInventoryForm({ ...inventoryForm, medication_name: e.target.value })}
                  placeholder="e.g., Morphine Sulfate"
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
              <div>
                <Label>DEA Schedule</Label>
                <Select value={inventoryForm.dea_schedule} onValueChange={(v) => setInventoryForm({ ...inventoryForm, dea_schedule: v })}>
                  <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    {DEA_SCHEDULES.map(s => (
                      <SelectItem key={s.value} value={s.value} className="text-white">{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>NDC Number</Label>
                <Input
                  value={inventoryForm.ndc_number}
                  onChange={(e) => setInventoryForm({ ...inventoryForm, ndc_number: e.target.value })}
                  placeholder="00000-0000-00"
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
              <div>
                <Label>Lot Number</Label>
                <Input
                  value={inventoryForm.lot_number}
                  onChange={(e) => setInventoryForm({ ...inventoryForm, lot_number: e.target.value })}
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
              <div>
                <Label>Expiration Date</Label>
                <Input
                  type="date"
                  value={inventoryForm.expiration_date}
                  onChange={(e) => setInventoryForm({ ...inventoryForm, expiration_date: e.target.value })}
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
              <div>
                <Label>Initial Quantity</Label>
                <Input
                  type="number"
                  value={inventoryForm.quantity}
                  onChange={(e) => setInventoryForm({ ...inventoryForm, quantity: Number(e.target.value) })}
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
            </div>
            <Button onClick={handleAddInventory} className="w-full bg-red-600 hover:bg-red-700">
              Add to Inventory
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Transaction Modal */}
      <Dialog open={showTransactionModal} onOpenChange={setShowTransactionModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Record Transaction: {selectedInventory?.medication_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-3 bg-slate-800/50 rounded-lg">
              <div className="text-sm text-slate-400">Current Count</div>
              <div className="text-2xl font-bold text-white">{selectedInventory?.quantity} {selectedInventory?.unit_of_measure}</div>
              <div className="text-xs text-slate-500 mt-1">
                Range: {selectedInventory?.min_quantity}-{selectedInventory?.max_quantity}
              </div>
            </div>

            <div>
              <Label>Transaction Type</Label>
              <Select value={transactionForm.transaction_type} onValueChange={(v) => setTransactionForm({ ...transactionForm, transaction_type: v })}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {TRANSACTION_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value} className="text-white">{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Quantity Change (+ or -)</Label>
              <Input
                type="number"
                value={transactionForm.quantity_change}
                onChange={(e) => setTransactionForm({ ...transactionForm, quantity_change: Number(e.target.value) })}
                placeholder="e.g., -1 for removal, +10 for restock"
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
              <div className="text-xs text-slate-400 mt-1">
                New count will be: {selectedInventory?.quantity + transactionForm.quantity_change}
              </div>
            </div>

            <div>
              <Label>Reason</Label>
              <Input
                value={transactionForm.reason}
                onChange={(e) => setTransactionForm({ ...transactionForm, reason: e.target.value })}
                placeholder="Brief reason for transaction"
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>

            {selectedTxType?.requiresWitness && (
              <div className="grid md:grid-cols-2 gap-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                <div>
                  <Label>Witness Name</Label>
                  <Input
                    value={transactionForm.witness_name}
                    onChange={(e) => setTransactionForm({ ...transactionForm, witness_name: e.target.value })}
                    className="bg-slate-800/50 border-slate-700/50 mt-1"
                  />
                </div>
                <div>
                  <Label>Witness Email</Label>
                  <Input
                    type="email"
                    value={transactionForm.witness_email}
                    onChange={(e) => setTransactionForm({ ...transactionForm, witness_email: e.target.value })}
                    className="bg-slate-800/50 border-slate-700/50 mt-1"
                  />
                </div>
              </div>
            )}

            {selectedTxType?.requiresPatient && (
              <div className="grid md:grid-cols-2 gap-4 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                <div>
                  <Label>Patient Identifier (Last 4 SSN or DOB)</Label>
                  <Input
                    value={transactionForm.patient_identifier}
                    onChange={(e) => setTransactionForm({ ...transactionForm, patient_identifier: e.target.value })}
                    placeholder="1234 or 01/15/1980"
                    className="bg-slate-800/50 border-slate-700/50 mt-1"
                  />
                </div>
                <div>
                  <Label>Incident/PCR Number</Label>
                  <Input
                    value={transactionForm.incident_number}
                    onChange={(e) => setTransactionForm({ ...transactionForm, incident_number: e.target.value })}
                    className="bg-slate-800/50 border-slate-700/50 mt-1"
                  />
                </div>
              </div>
            )}

            <div>
              <Label>Additional Notes</Label>
              <Textarea
                value={transactionForm.notes}
                onChange={(e) => setTransactionForm({ ...transactionForm, notes: e.target.value })}
                className="bg-slate-800/50 border-slate-700/50 mt-1"
                rows={3}
              />
            </div>

            <Button onClick={handleTransaction} className="w-full bg-indigo-600 hover:bg-indigo-700">
              Record Transaction
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}