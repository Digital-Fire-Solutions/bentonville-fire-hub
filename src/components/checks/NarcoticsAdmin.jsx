import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Shield, Users, Pill, Bell, Settings, Download, AlertTriangle, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import { jsPDF } from 'jspdf';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { toast } from 'sonner';
import UserSearchSelect from '../ui/UserSearchSelect';
import TheftLossReporting from './TheftLossReporting';

function VialCard({ vial, location, station, onViewLog, onTransfer, showMedName = false }) {
  const isExpired = new Date(vial.expiration_date) < new Date();
  const isExpiringSoon = new Date(vial.expiration_date) <= new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
  
  return (
    <div className={`p-3 rounded-lg border ${isExpired ? 'bg-red-500/10 border-red-500/50' : 'bg-slate-700/20 border-slate-600/30'}`}>
      <div className="flex items-start justify-between">
        <div className="flex-1 space-y-1">
          {showMedName && (
            <div className="text-base font-bold text-white mb-1">{vial.medication_name}</div>
          )}
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-white">Lot: {vial.lot_number}</span>
            {isExpired && <span className="text-xs px-2 py-0.5 rounded bg-red-500/30 text-red-300">EXPIRED</span>}
            {isExpiringSoon && !isExpired && <span className="text-xs px-2 py-0.5 rounded bg-amber-500/30 text-amber-300">Exp Soon</span>}
          </div>
          <div className="text-xs text-slate-400">
            {location?.name} • Station {station?.number}
          </div>
          <div className="text-xs text-slate-400">
            Exp: {format(new Date(vial.expiration_date), 'MMM d, yyyy')}
          </div>
          <div className="text-sm font-semibold text-green-400">
            1 vial
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <Button size="sm" onClick={onTransfer} className="bg-green-600 hover:bg-green-700">
            Transfer
          </Button>
          <Button size="sm" onClick={onViewLog} className="bg-indigo-600 hover:bg-indigo-700">
            View Log
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function NarcoticsAdmin({ stations, currentUser }) {
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showMedicationModal, setShowMedicationModal] = useState(false);
  const [showAddInventoryModal, setShowAddInventoryModal] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showReportPreview, setShowReportPreview] = useState(false);
  const [selectedInventoryForLog, setSelectedInventoryForLog] = useState(null);
  const [selectedLocationView, setSelectedLocationView] = useState(null);
  const [vialToTransfer, setVialToTransfer] = useState(null);
  const [transferDestination, setTransferDestination] = useState('');
  const [searchLotNumber, setSearchLotNumber] = useState('');
  const [showTheftLossModal, setShowTheftLossModal] = useState(false);
  const [reportFilters, setReportFilters] = useState({
    medication: 'all',
    lotNumber: '',
    status: 'all',
    sortExp: 'newest',
    user: ''
  });
  
  const [locationForm, setLocationForm] = useState({
    name: '',
    station_id: '',
    location_type: 'vehicle'
  });

  const [medicationForm, setMedicationForm] = useState({
    medication_name: '',
    dea_schedule: 'II',
    ndc_number: '',
    concentration: '',
    vial_volume: '',
    default_unit: 'vials',
    min_quantity: 2,
    max_quantity: 20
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

  const { data: allTransactions = [] } = useQuery({
    queryKey: ['narcotics-all-transactions'],
    queryFn: () => base44.entities.NarcoticsTransaction.list()
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list()
  });

  const { data: allInventory = [] } = useQuery({
    queryKey: ['narcotics-inventory-all'],
    queryFn: () => base44.entities.NarcoticsInventory.list()
  });

  const { data: lastBiennial } = useQuery({
    queryKey: ['last-biennial-inventory'],
    queryFn: () => base44.entities.BiennialInventory.list('-inventory_date', 1).then(arr => arr[0] || null)
  });

  // Check for biennial inventory due
  useEffect(() => {
    const checkBiennialDue = async () => {
      if (!lastBiennial) {
        // Never done - alert
        const existing = await base44.entities.NarcoticsAlert.filter({ 
          alert_type: 'biennial_inventory_due',
          is_resolved: false
        });
        
        if (existing.length === 0) {
          await base44.entities.NarcoticsAlert.create({
            location_id: 'system',
            station_id: 'system',
            medication_name: 'All Medications',
            alert_type: 'biennial_inventory_due',
            message: 'Biennial inventory has never been performed. DEA requires full inventory every 2 years.',
            severity: 'high',
            is_resolved: false
          });
        }
      } else {
        const nextDue = new Date(lastBiennial.next_due_date);
        const now = new Date();
        const daysUntilDue = Math.floor((nextDue - now) / (1000 * 60 * 60 * 24));
        
        if (daysUntilDue <= 30 && daysUntilDue >= 0) {
          const existing = await base44.entities.NarcoticsAlert.filter({ 
            alert_type: 'biennial_inventory_due',
            is_resolved: false
          });
          
          if (existing.length === 0) {
            await base44.entities.NarcoticsAlert.create({
              location_id: 'system',
              station_id: 'system',
              medication_name: 'All Medications',
              alert_type: 'biennial_inventory_due',
              message: `Biennial inventory due in ${daysUntilDue} days (${nextDue.toLocaleDateString()}). DEA requires full inventory every 2 years.`,
              severity: 'high',
              is_resolved: false
            });
          }
        }
      }
    };
    
    checkBiennialDue();
  }, [lastBiennial]);

  const { data: vialTransactions = [] } = useQuery({
    queryKey: ['narcotics-vial-transactions', selectedInventoryForLog?.id],
    queryFn: () => base44.entities.NarcoticsTransaction.filter({ 
      inventory_id: selectedInventoryForLog.id 
    }, '-transaction_date', 200),
    enabled: !!selectedInventoryForLog?.id
  });

  const { data: vialChecks = [] } = useQuery({
    queryKey: ['narcotics-vial-checks', selectedInventoryForLog?.id, selectedInventoryForLog?.medication_name, selectedInventoryForLog?.lot_number],
    queryFn: async () => {
      if (!selectedInventoryForLog) return [];
      const checks = await base44.entities.NarcoticsCheck.filter({
        location_id: selectedInventoryForLog.location_id
      }, '-check_date', 100);
      // Filter to checks that include this medication/lot
      return checks.filter(check => 
        check.items?.some(item => 
          item.medication_name === selectedInventoryForLog.medication_name && 
          item.lot_number === selectedInventoryForLog.lot_number
        )
      );
    },
    enabled: !!selectedInventoryForLog?.id
  });

  const [inventoryForm, setInventoryForm] = useState({
    medication_name: '',
    location_id: '',
    lot_number: '',
    expiration_date: '',
    vial_count: 1,
    ndc_number: '',
    concentration: '',
    vial_volume: ''
  });

  const CONTROLLED_SUBSTANCES = [
    { name: 'Fentanyl', schedule: 'II', unit: 'vials', min: 2, max: 20, ndc: '12345-678-90', concentration: '100mcg/2ml', volume: '2ml' },
    { name: 'Morphine', schedule: 'II', unit: 'vials', min: 2, max: 20, ndc: '12345-679-90', concentration: '10mg/ml', volume: '1ml' },
    { name: 'Ketamine', schedule: 'III', unit: 'vials', min: 2, max: 20, ndc: '12345-680-90', concentration: '500mg/10ml', volume: '10ml' },
    { name: 'Lorazepam', schedule: 'IV', unit: 'vials', min: 2, max: 20, ndc: '12345-681-90', concentration: '4mg/ml', volume: '1ml' },
    { name: 'Midazolam', schedule: 'IV', unit: 'vials', min: 2, max: 20, ndc: '12345-682-90', concentration: '5mg/ml', volume: '2ml' }
  ];

  const createLocationMutation = useMutation({
    mutationFn: (data) => base44.entities.NarcoticsLocation.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['narcotics-locations']);
      setShowLocationModal(false);
      setLocationForm({ name: '', station_id: '', location_type: 'vehicle' });
      toast.success('Location added');
    }
  });

  const deleteLocationMutation = useMutation({
    mutationFn: (id) => base44.entities.NarcoticsLocation.update(id, { is_active: false }),
    onSuccess: () => {
      queryClient.invalidateQueries(['narcotics-locations']);
      toast.success('Location removed');
    }
  });

  const createMedicationMutation = useMutation({
    mutationFn: (data) => base44.entities.NarcoticsMedication.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['narcotics-medications']);
      setShowMedicationModal(false);
      setMedicationForm({ medication_name: '', dea_schedule: 'II', ndc_number: '', concentration: '', vial_volume: '', default_unit: 'vials', min_quantity: 2, max_quantity: 20 });
      toast.success('Medication added');
    }
  });

  const updateMedicationMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.NarcoticsMedication.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['narcotics-medications']);
      toast.success('Medication updated');
    }
  });

  const deleteMedicationMutation = useMutation({
    mutationFn: (id) => base44.entities.NarcoticsMedication.update(id, { is_active: false }),
    onSuccess: () => {
      queryClient.invalidateQueries(['narcotics-medications']);
      toast.success('Medication removed');
    }
  });

  const transferVialMutation = useMutation({
    mutationFn: async ({ vial, newLocationId, newStationId, oldLocationId, user }) => {
      await base44.entities.NarcoticsInventory.update(vial.id, { 
        location_id: newLocationId,
        station_id: newStationId
      });
      
      // Create transaction log
      const oldLoc = locations.find(l => l.id === oldLocationId);
      const newLoc = locations.find(l => l.id === newLocationId);
      
      await base44.entities.NarcoticsTransaction.create({
        inventory_id: vial.id,
        location_id: newLocationId,
        station_id: newStationId,
        medication_name: vial.medication_name,
        transaction_type: 'transfer_in',
        quantity_change: 0,
        quantity_before: 1,
        quantity_after: 1,
        performed_by: user.full_name,
        performed_by_email: user.email,
        reason: `Transferred from ${oldLoc?.name} to ${newLoc?.name}`,
        transaction_date: new Date().toISOString(),
        session_id: crypto.randomUUID()
      });
      
      return vial;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries(['narcotics-inventory-all']);
      queryClient.invalidateQueries(['narcotics-vial-transactions']);
      if (!variables.skipToast) {
        setShowTransferModal(false);
        setVialToTransfer(null);
        setTransferDestination('');
        toast.success('Vial transferred');
      }
    }
  });



  const createInventoryMutation = useMutation({
    mutationFn: async ({ vials, user }) => {
      let createdVials;
      if (Array.isArray(vials)) {
        createdVials = await base44.entities.NarcoticsInventory.bulkCreate(vials);
      } else {
        createdVials = [await base44.entities.NarcoticsInventory.create(vials)];
      }
      
      // Create transaction logs for each vial
      const transactions = createdVials.map(vial => ({
        inventory_id: vial.id,
        location_id: vial.location_id,
        station_id: vial.station_id,
        medication_name: vial.medication_name,
        transaction_type: 'restock',
        quantity_change: 1,
        quantity_before: 0,
        quantity_after: 1,
        performed_by: user.full_name,
        performed_by_email: user.email,
        reason: 'Initial stock',
        transaction_date: new Date().toISOString()
      }));
      
      await base44.entities.NarcoticsTransaction.bulkCreate(transactions);
      return createdVials;
    },
    onSuccess: (_, { vials }) => {
      queryClient.invalidateQueries(['narcotics-inventory-all']);
      setShowAddInventoryModal(false);
      setInventoryForm({ medication_name: '', location_id: '', lot_number: '', expiration_date: '', vial_count: 1, ndc_number: '', concentration: '', vial_volume: '' });
      const count = Array.isArray(vials) ? vials.length : 1;
      toast.success(`${count} vial(s) added to inventory`);
    }
  });

  const handleAddInventory = async () => {
    const med = CONTROLLED_SUBSTANCES.find(m => m.name === inventoryForm.medication_name);
    const loc = locations.find(l => l.id === inventoryForm.location_id);
    
    if (!med || !loc) return;
    
    const user = await base44.auth.me();
    
    // Use form values if provided, otherwise use defaults from med
    const ndc = inventoryForm.ndc_number || med.ndc;
    const concentration = inventoryForm.concentration || med.concentration;
    const volume = inventoryForm.vial_volume || med.volume;
    
    // Create individual vial records
    const vials = Array.from({ length: inventoryForm.vial_count }, () => ({
      medication_name: med.name,
      dea_schedule: med.schedule,
      ndc_number: ndc,
      location_id: inventoryForm.location_id,
      station_id: loc.station_id,
      lot_number: inventoryForm.lot_number,
      expiration_date: inventoryForm.expiration_date,
      quantity: 1,
      unit_of_measure: med.unit,
      min_quantity: med.min,
      max_quantity: med.max,
      is_active: true
    }));
    
    createInventoryMutation.mutate({ vials, user });
  };

  const handleTransfer = async () => {
    const newLocation = locations.find(l => l.id === transferDestination);
    if (!newLocation) return;
    
    const user = await base44.auth.me();
    
    if (vialToTransfer.isMultiple) {
      // Transfer all vials
      const transfers = vialToTransfer.vials.map(vial => 
        transferVialMutation.mutateAsync({
          vial,
          newLocationId: transferDestination,
          newStationId: newLocation.station_id,
          oldLocationId: vialToTransfer.location_id,
          user
        })
      );
      await Promise.all(transfers);
      setSelectedLocationView(null);
      setShowTransferModal(false);
      setVialToTransfer(null);
      setTransferDestination('');
      toast.success(`${vialToTransfer.vials.length} vials transferred`);
    } else {
      // Transfer single vial
      transferVialMutation.mutate({
        vial: vialToTransfer,
        newLocationId: transferDestination,
        newStationId: newLocation.station_id,
        oldLocationId: vialToTransfer.location_id,
        user
      });
    }
  };

  const handleExportLog = async () => {
    if (!selectedInventoryForLog || vialTransactions.length === 0) return;
    
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    let pageNumber = 1;
    
    const addHeader = () => {
      // Header box
      doc.setFillColor(41, 50, 65);
      doc.rect(0, 0, pageWidth, 35, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.setFont(undefined, 'bold');
      doc.text('CONTROLLED SUBSTANCE TRANSACTION LOG', pageWidth / 2, 15, { align: 'center' });
      
      doc.setFontSize(10);
      doc.setFont(undefined, 'normal');
      doc.text('Department of Emergency Services', pageWidth / 2, 23, { align: 'center' });
      doc.text('Narcotics Inventory Management System', pageWidth / 2, 29, { align: 'center' });
    };
    
    const addFooter = () => {
      doc.setTextColor(100, 100, 100);
      doc.setFontSize(8);
      doc.text(`Page ${pageNumber}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
      doc.text(`Generated: ${format(new Date(), 'MMM d, yyyy h:mm a')}`, pageWidth - 15, pageHeight - 10, { align: 'right' });
      doc.text('CONFIDENTIAL - For Official Use Only', 15, pageHeight - 10);
    };
    
    addHeader();
    
    let yPos = 45;
    
    // Document info section
    doc.setTextColor(0, 0, 0);
    doc.setFillColor(240, 240, 240);
    doc.rect(15, yPos, pageWidth - 30, 35, 'F');
    doc.setDrawColor(200, 200, 200);
    doc.rect(15, yPos, pageWidth - 30, 35);
    
    yPos += 8;
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text('SUBSTANCE INFORMATION', 20, yPos);
    
    yPos += 7;
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text(`Medication Name:`, 20, yPos);
    doc.setFont(undefined, 'bold');
    doc.text(selectedInventoryForLog.medication_name, 60, yPos);
    
    yPos += 6;
    doc.setFont(undefined, 'normal');
    doc.text(`Lot Number:`, 20, yPos);
    doc.setFont(undefined, 'bold');
    doc.text(selectedInventoryForLog.lot_number, 60, yPos);
    
    yPos += 6;
    doc.setFont(undefined, 'normal');
    doc.text(`Expiration Date:`, 20, yPos);
    doc.setFont(undefined, 'bold');
    doc.text(format(new Date(selectedInventoryForLog.expiration_date), 'MMMM d, yyyy'), 60, yPos);
    
    yPos += 6;
    doc.setFont(undefined, 'normal');
    doc.text(`Total Transactions:`, 20, yPos);
    doc.setFont(undefined, 'bold');
    doc.text(String(vialTransactions.length), 60, yPos);
    
    yPos += 15;
    
    // Transactions
    for (let i = 0; i < vialTransactions.length; i++) {
      const tx = vialTransactions[i];
      const relatedCheck = vialChecks.find(check => 
        Math.abs(new Date(check.check_date).getTime() - new Date(tx.transaction_date).getTime()) < 60000
      );
      
      const boxHeight = relatedCheck?.paramedic_signature ? 75 : 45;
      
      if (yPos + boxHeight > pageHeight - 25) {
        addFooter();
        doc.addPage();
        pageNumber++;
        addHeader();
        yPos = 45;
      }
      
      // Transaction header
      doc.setFillColor(245, 245, 250);
      doc.rect(15, yPos, pageWidth - 30, 8, 'F');
      doc.setDrawColor(150, 150, 150);
      doc.rect(15, yPos, pageWidth - 30, boxHeight);
      
      doc.setFontSize(10);
      doc.setFont(undefined, 'bold');
      doc.setTextColor(0, 0, 0);
      doc.text(`Transaction #${i + 1}: ${tx.transaction_type?.toUpperCase().replace('_', ' ')}`, 18, yPos + 5.5);
      
      yPos += 12;
      
      // Transaction details
      doc.setFontSize(9);
      doc.setFont(undefined, 'normal');
      doc.text(`Date/Time:`, 18, yPos);
      doc.setFont(undefined, 'bold');
      doc.text(format(new Date(tx.transaction_date), 'MMMM d, yyyy - h:mm a'), 45, yPos);
      
      yPos += 5;
      doc.setFont(undefined, 'normal');
      doc.text(`Performed By:`, 18, yPos);
      doc.setFont(undefined, 'bold');
      doc.text(tx.performed_by, 45, yPos);
      
      if (tx.witness_name) {
        yPos += 5;
        doc.setFont(undefined, 'normal');
        doc.text(`Witness:`, 18, yPos);
        doc.setFont(undefined, 'bold');
        doc.text(tx.witness_name, 45, yPos);
      }
      
      if (tx.reason) {
        yPos += 5;
        doc.setFont(undefined, 'normal');
        doc.text(`Reason:`, 18, yPos);
        doc.setFont(undefined, 'bold');
        const reasonText = tx.reason.substring(0, 80);
        doc.text(reasonText, 45, yPos);
      }
      
      if (tx.notes) {
        yPos += 5;
        doc.setFont(undefined, 'normal');
        doc.text(`Notes:`, 18, yPos);
        doc.setFont(undefined, 'bold');
        doc.text(tx.notes.substring(0, 70), 45, yPos);
      }
      
      // Signatures
      if (relatedCheck?.paramedic_signature || relatedCheck?.witness_signature) {
        yPos += 8;
        doc.setFillColor(255, 255, 255);
        doc.rect(18, yPos, pageWidth - 36, 25, 'F');
        doc.setDrawColor(200, 200, 200);
        doc.rect(18, yPos, pageWidth - 36, 25);
        
        yPos += 5;
        doc.setFontSize(8);
        doc.setFont(undefined, 'bold');
        doc.setTextColor(80, 80, 80);
        doc.text('VERIFIED SIGNATURES', 22, yPos);
        
        yPos += 5;
        let sigXPos = 22;
        
        if (relatedCheck.paramedic_signature) {
          doc.setFontSize(7);
          doc.setFont(undefined, 'normal');
          doc.text(`Paramedic: ${relatedCheck.checked_by}`, sigXPos, yPos);
          doc.setDrawColor(150, 150, 150);
          doc.rect(sigXPos, yPos + 1, 45, 12);
          doc.addImage(relatedCheck.paramedic_signature, 'PNG', sigXPos + 1, yPos + 2, 43, 10);
          sigXPos += 55;
        }
        
        if (relatedCheck.witness_signature) {
          doc.setFontSize(7);
          doc.text(`Witness: ${relatedCheck.witness_name}`, sigXPos, yPos);
          doc.setDrawColor(150, 150, 150);
          doc.rect(sigXPos, yPos + 1, 45, 12);
          doc.addImage(relatedCheck.witness_signature, 'PNG', sigXPos + 1, yPos + 2, 43, 10);
        }
        
        yPos += 15;
      }
      
      yPos += 10;
    }
    
    addFooter();
    
    doc.save(`${selectedInventoryForLog.medication_name}_Lot_${selectedInventoryForLog.lot_number}_Log.pdf`);
    toast.success('Log exported as PDF');
  };

  // Filter and sort vials for reports
  const filteredReportVials = React.useMemo(() => {
    let filtered = [...allInventory];

    // Filter by medication
    if (reportFilters.medication !== 'all') {
      filtered = filtered.filter(v => v.medication_name === reportFilters.medication);
    }

    // Filter by lot number
    if (reportFilters.lotNumber) {
      filtered = filtered.filter(v => v.lot_number.toLowerCase().includes(reportFilters.lotNumber.toLowerCase()));
    }

    // Filter by status
    if (reportFilters.status === 'active') {
      filtered = filtered.filter(v => v.is_active);
    } else if (reportFilters.status === 'used') {
      filtered = filtered.filter(v => !v.is_active);
    }

    // Filter by user involvement
    if (reportFilters.user) {
      const userTxs = allTransactions.filter(tx => 
        tx.performed_by_email === reportFilters.user || tx.witness_email === reportFilters.user
      );
      const vialIds = new Set(userTxs.map(tx => tx.inventory_id));
      filtered = filtered.filter(v => vialIds.has(v.id));
    }

    // Sort by expiration date
    filtered.sort((a, b) => {
      const dateA = new Date(a.expiration_date).getTime();
      const dateB = new Date(b.expiration_date).getTime();
      return reportFilters.sortExp === 'newest' ? dateB - dateA : dateA - dateB;
    });

    return filtered;
  }, [allInventory, reportFilters, allTransactions]);

  const reportTransactions = React.useMemo(() => {
    const vialIds = new Set(filteredReportVials.map(v => v.id));
    return allTransactions.filter(tx => vialIds.has(tx.inventory_id));
  }, [filteredReportVials, allTransactions]);

  const handleGenerateFullReport = async () => {
    if (filteredReportVials.length === 0) return;
    
    toast.info('Generating report...');
    
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    let pageNumber = 1;
    
    const addHeader = () => {
      doc.setFillColor(41, 50, 65);
      doc.rect(0, 0, pageWidth, 35, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.setFont(undefined, 'bold');
      doc.text('NARCOTICS INVENTORY REPORT', pageWidth / 2, 15, { align: 'center' });
      
      doc.setFontSize(10);
      doc.setFont(undefined, 'normal');
      doc.text('Department of Emergency Services', pageWidth / 2, 23, { align: 'center' });
      doc.text('Narcotics Management System', pageWidth / 2, 29, { align: 'center' });
    };
    
    const addFooter = () => {
      doc.setTextColor(100, 100, 100);
      doc.setFontSize(8);
      doc.text(`Page ${pageNumber}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
      doc.text(`Generated: ${format(new Date(), 'MMM d, yyyy h:mm a')}`, pageWidth - 15, pageHeight - 10, { align: 'right' });
      doc.text('CONFIDENTIAL - For Official Use Only', 15, pageHeight - 10);
    };
    
    addHeader();
    let yPos = 45;
    
    // Report summary
    doc.setTextColor(0, 0, 0);
    doc.setFillColor(240, 240, 240);
    doc.rect(15, yPos, pageWidth - 30, 30, 'F');
    doc.setDrawColor(200, 200, 200);
    doc.rect(15, yPos, pageWidth - 30, 30);
    
    yPos += 8;
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text('REPORT SUMMARY', 20, yPos);
    
    yPos += 7;
    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.text(`Total Vials in Report: ${filteredReportVials.length}`, 20, yPos);
    yPos += 5;
    doc.text(`Active Vials: ${filteredReportVials.filter(v => v.is_active).length}`, 20, yPos);
    yPos += 5;
    doc.text(`Used Vials: ${filteredReportVials.filter(v => !v.is_active).length}`, 20, yPos);
    yPos += 5;
    doc.text(`Total Transactions: ${reportTransactions.length}`, 20, yPos);
    
    yPos += 15;
    
    // Loop through each vial
    for (let vialIndex = 0; vialIndex < filteredReportVials.length; vialIndex++) {
      const vial = filteredReportVials[vialIndex];
      const loc = locations.find(l => l.id === vial.location_id);
      const station = stations.find(s => s.id === vial.station_id);
      const vialTxs = reportTransactions.filter(tx => tx.inventory_id === vial.id);
      
      // Check if we need a new page for vial header
      if (yPos > pageHeight - 60) {
        addFooter();
        doc.addPage();
        pageNumber++;
        addHeader();
        yPos = 45;
      }
      
      // Vial header
      doc.setFillColor(59, 130, 246);
      doc.rect(15, yPos, pageWidth - 30, 10, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont(undefined, 'bold');
      doc.text(`VIAL #${vialIndex + 1}: ${vial.medication_name}`, 18, yPos + 6.5);
      
      yPos += 14;
      
      // Vial details box
      doc.setFillColor(245, 245, 250);
      doc.rect(15, yPos, pageWidth - 30, 28, 'F');
      doc.setDrawColor(200, 200, 200);
      doc.rect(15, yPos, pageWidth - 30, 28);
      
      yPos += 6;
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(9);
      doc.setFont(undefined, 'normal');
      doc.text(`Lot Number:`, 18, yPos);
      doc.setFont(undefined, 'bold');
      doc.text(vial.lot_number, 50, yPos);
      
      doc.setFont(undefined, 'normal');
      doc.text(`Location:`, pageWidth / 2 + 5, yPos);
      doc.setFont(undefined, 'bold');
      doc.text(loc?.name || 'Unknown', pageWidth / 2 + 30, yPos);
      
      yPos += 5;
      doc.setFont(undefined, 'normal');
      doc.text(`Expiration:`, 18, yPos);
      doc.setFont(undefined, 'bold');
      doc.text(format(new Date(vial.expiration_date), 'MMM d, yyyy'), 50, yPos);
      
      doc.setFont(undefined, 'normal');
      doc.text(`Station:`, pageWidth / 2 + 5, yPos);
      doc.setFont(undefined, 'bold');
      doc.text(station?.number?.toString() || 'Unknown', pageWidth / 2 + 30, yPos);
      
      yPos += 5;
      doc.setFont(undefined, 'normal');
      doc.text(`Status:`, 18, yPos);
      doc.setFont(undefined, 'bold');
      if (vial.is_active) {
        doc.setTextColor(34, 197, 94);
      } else {
        doc.setTextColor(100, 100, 100);
      }
      doc.text(vial.is_active ? 'ACTIVE' : 'USED', 50, yPos);
      doc.setTextColor(0, 0, 0);
      
      doc.setFont(undefined, 'normal');
      doc.text(`Transactions:`, pageWidth / 2 + 5, yPos);
      doc.setFont(undefined, 'bold');
      doc.text(vialTxs.length.toString(), pageWidth / 2 + 30, yPos);
      
      yPos += 10;
      
      // Transactions for this vial
      if (vialTxs.length > 0) {
        for (let i = 0; i < vialTxs.length; i++) {
          const tx = vialTxs[i];
          
          const boxHeight = 35;
          
          if (yPos + boxHeight > pageHeight - 25) {
            addFooter();
            doc.addPage();
            pageNumber++;
            addHeader();
            yPos = 45;
          }
          
          // Transaction box
          doc.setFillColor(250, 250, 250);
          doc.rect(20, yPos, pageWidth - 40, 8, 'F');
          doc.setDrawColor(180, 180, 180);
          doc.rect(20, yPos, pageWidth - 40, boxHeight);
          
          doc.setFontSize(9);
          doc.setFont(undefined, 'bold');
          doc.setTextColor(0, 0, 0);
          doc.text(`Transaction ${i + 1}: ${tx.transaction_type?.toUpperCase().replace('_', ' ')}`, 23, yPos + 5.5);
          
          yPos += 12;
          
          // Transaction details
          doc.setFontSize(8);
          doc.setFont(undefined, 'normal');
          doc.text(`Date/Time:`, 23, yPos);
          doc.setFont(undefined, 'bold');
          doc.text(format(new Date(tx.transaction_date), 'MMM d, yyyy - h:mm a'), 50, yPos);
          
          yPos += 4.5;
          doc.setFont(undefined, 'normal');
          doc.text(`Performed By:`, 23, yPos);
          doc.setFont(undefined, 'bold');
          doc.text(tx.performed_by, 50, yPos);
          
          if (tx.witness_name) {
            yPos += 4.5;
            doc.setFont(undefined, 'normal');
            doc.text(`Witness:`, 23, yPos);
            doc.setFont(undefined, 'bold');
            doc.text(tx.witness_name, 50, yPos);
          }
          
          if (tx.reason) {
            yPos += 4.5;
            doc.setFont(undefined, 'normal');
            doc.text(`Reason:`, 23, yPos);
            doc.setFont(undefined, 'bold');
            const reasonText = tx.reason.substring(0, 60);
            doc.text(reasonText, 50, yPos);
          }
          
          yPos += 8;
        }
      } else {
        doc.setFontSize(9);
        doc.setFont(undefined, 'italic');
        doc.setTextColor(100, 100, 100);
        doc.text('No transactions recorded', 20, yPos);
        yPos += 8;
      }
      
      yPos += 5;
    }
    
    addFooter();
    
    const fileName = `Narcotics_Report_${format(new Date(), 'yyyy-MM-dd_HHmm')}.pdf`;
    doc.save(fileName);
    toast.success(`Report generated: ${filteredReportVials.length} vials`);
  };

  const handleDeleteLotNumber = async (medName, lotNumber) => {
    if (!confirm(`Delete all vials for ${medName} Lot ${lotNumber}? This will export all logs first.`)) return;

    // Get all vials for this lot
    const vialsToDelete = allInventory.filter(
      inv => inv.medication_name === medName && inv.lot_number === lotNumber
    );

    if (vialsToDelete.length === 0) return;

    // Export all logs for these vials - fetch in parallel to avoid rate limits
    const txResults = await Promise.all(
      vialsToDelete.map(vial => base44.entities.NarcoticsTransaction.filter({ inventory_id: vial.id }))
    );
    const allTransactions = txResults.flat();

    // Deduplicate location IDs before fetching checks
    const uniqueLocationIds = [...new Set(vialsToDelete.map(v => v.location_id).filter(Boolean))];
    const checkResults = await Promise.all(
      uniqueLocationIds.map(locId => base44.entities.NarcoticsCheck.filter({ location_id: locId }, '-check_date', 100))
    );
    const allChecks = checkResults.flat().filter(check =>
      check.items?.some(item =>
        item.medication_name === medName &&
        item.lot_number === lotNumber
      )
    );

    if (allTransactions.length > 0) {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;
      let pageNumber = 1;
      
      const addHeader = () => {
        doc.setFillColor(41, 50, 65);
        doc.rect(0, 0, pageWidth, 35, 'F');
        
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(18);
        doc.setFont(undefined, 'bold');
        doc.text('COMPLETE CONTROLLED SUBSTANCE LOG', pageWidth / 2, 15, { align: 'center' });
        
        doc.setFontSize(10);
        doc.setFont(undefined, 'normal');
        doc.text('Department of Emergency Services', pageWidth / 2, 23, { align: 'center' });
        doc.text('Narcotics Inventory Management System - Final Disposition', pageWidth / 2, 29, { align: 'center' });
      };
      
      const addFooter = () => {
        doc.setTextColor(100, 100, 100);
        doc.setFontSize(8);
        doc.text(`Page ${pageNumber}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
        doc.text(`Generated: ${format(new Date(), 'MMM d, yyyy h:mm a')}`, pageWidth - 15, pageHeight - 10, { align: 'right' });
        doc.text('CONFIDENTIAL - For Official Use Only', 15, pageHeight - 10);
      };
      
      addHeader();
      
      let yPos = 45;
      
      // Document info section
      doc.setTextColor(0, 0, 0);
      doc.setFillColor(240, 240, 240);
      doc.rect(15, yPos, pageWidth - 30, 35, 'F');
      doc.setDrawColor(200, 200, 200);
      doc.rect(15, yPos, pageWidth - 30, 35);
      
      yPos += 8;
      doc.setFontSize(11);
      doc.setFont(undefined, 'bold');
      doc.text('SUBSTANCE INFORMATION - FINAL DISPOSITION', 20, yPos);
      
      yPos += 7;
      doc.setFontSize(10);
      doc.setFont(undefined, 'normal');
      doc.text(`Medication Name:`, 20, yPos);
      doc.setFont(undefined, 'bold');
      doc.text(medName, 60, yPos);
      
      yPos += 6;
      doc.setFont(undefined, 'normal');
      doc.text(`Lot Number:`, 20, yPos);
      doc.setFont(undefined, 'bold');
      doc.text(lotNumber, 60, yPos);
      
      yPos += 6;
      doc.setFont(undefined, 'normal');
      doc.text(`Total Vials:`, 20, yPos);
      doc.setFont(undefined, 'bold');
      doc.text(String(vialsToDelete.length), 60, yPos);
      
      yPos += 6;
      doc.setFont(undefined, 'normal');
      doc.text(`Total Transactions:`, 20, yPos);
      doc.setFont(undefined, 'bold');
      doc.text(String(allTransactions.length), 60, yPos);
      
      yPos += 15;
      
      // Transactions
      for (let i = 0; i < allTransactions.length; i++) {
        const tx = allTransactions[i];
        const relatedCheck = allChecks.find(check => 
          Math.abs(new Date(check.check_date).getTime() - new Date(tx.transaction_date).getTime()) < 60000
        );
        
        const boxHeight = relatedCheck?.paramedic_signature ? 75 : 45;
        
        if (yPos + boxHeight > pageHeight - 25) {
          addFooter();
          doc.addPage();
          pageNumber++;
          addHeader();
          yPos = 45;
        }
        
        // Transaction header
        doc.setFillColor(245, 245, 250);
        doc.rect(15, yPos, pageWidth - 30, 8, 'F');
        doc.setDrawColor(150, 150, 150);
        doc.rect(15, yPos, pageWidth - 30, boxHeight);
        
        doc.setFontSize(10);
        doc.setFont(undefined, 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text(`Transaction #${i + 1}: ${tx.transaction_type?.toUpperCase().replace('_', ' ')}`, 18, yPos + 5.5);
        
        yPos += 12;
        
        // Transaction details
        doc.setFontSize(9);
        doc.setFont(undefined, 'normal');
        doc.text(`Date/Time:`, 18, yPos);
        doc.setFont(undefined, 'bold');
        doc.text(format(new Date(tx.transaction_date), 'MMMM d, yyyy - h:mm a'), 45, yPos);
        
        yPos += 5;
        doc.setFont(undefined, 'normal');
        doc.text(`Performed By:`, 18, yPos);
        doc.setFont(undefined, 'bold');
        doc.text(tx.performed_by, 45, yPos);
        
        if (tx.witness_name) {
          yPos += 5;
          doc.setFont(undefined, 'normal');
          doc.text(`Witness:`, 18, yPos);
          doc.setFont(undefined, 'bold');
          doc.text(tx.witness_name, 45, yPos);
        }
        
        if (tx.reason) {
          yPos += 5;
          doc.setFont(undefined, 'normal');
          doc.text(`Reason:`, 18, yPos);
          doc.setFont(undefined, 'bold');
          const reasonText = tx.reason.substring(0, 80);
          doc.text(reasonText, 45, yPos);
        }
        
        if (tx.notes) {
          yPos += 5;
          doc.setFont(undefined, 'normal');
          doc.text(`Notes:`, 18, yPos);
          doc.setFont(undefined, 'bold');
          doc.text(tx.notes.substring(0, 70), 45, yPos);
        }
        
        // Signatures
        if (relatedCheck?.paramedic_signature || relatedCheck?.witness_signature) {
          yPos += 8;
          doc.setFillColor(255, 255, 255);
          doc.rect(18, yPos, pageWidth - 36, 25, 'F');
          doc.setDrawColor(200, 200, 200);
          doc.rect(18, yPos, pageWidth - 36, 25);
          
          yPos += 5;
          doc.setFontSize(8);
          doc.setFont(undefined, 'bold');
          doc.setTextColor(80, 80, 80);
          doc.text('VERIFIED SIGNATURES', 22, yPos);
          
          yPos += 5;
          let sigXPos = 22;
          
          if (relatedCheck.paramedic_signature) {
            doc.setFontSize(7);
            doc.setFont(undefined, 'normal');
            doc.text(`Paramedic: ${relatedCheck.checked_by}`, sigXPos, yPos);
            doc.setDrawColor(150, 150, 150);
            doc.rect(sigXPos, yPos + 1, 45, 12);
            doc.addImage(relatedCheck.paramedic_signature, 'PNG', sigXPos + 1, yPos + 2, 43, 10);
            sigXPos += 55;
          }
          
          if (relatedCheck.witness_signature) {
            doc.setFontSize(7);
            doc.text(`Witness: ${relatedCheck.witness_name}`, sigXPos, yPos);
            doc.setDrawColor(150, 150, 150);
            doc.rect(sigXPos, yPos + 1, 45, 12);
            doc.addImage(relatedCheck.witness_signature, 'PNG', sigXPos + 1, yPos + 2, 43, 10);
          }
          
          yPos += 15;
        }
        
        yPos += 10;
      }
      
      addFooter();
      
      doc.save(`${medName}_Lot_${lotNumber}_Complete_Log_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
    }

    // Delete all vials
    await Promise.all(vialsToDelete.map(vial => base44.entities.NarcoticsInventory.delete(vial.id)));
    queryClient.invalidateQueries(['narcotics-inventory-all']);
    toast.success(`Deleted ${vialsToDelete.length} vial(s) and exported PDF`);
  };

  return (
    <div className="space-y-6">
      <GlassCard className="p-6 bg-gradient-to-br from-red-500/10 to-orange-500/10 border-red-500/20">
        <div className="flex items-center gap-3 mb-4">
          <Shield className="w-8 h-8 text-red-400" />
          <div>
            <h2 className="text-2xl font-bold text-white">Narcotics Administration</h2>
            <p className="text-slate-400 text-sm">Manage locations, medications, and alerts</p>
          </div>
        </div>

        <Tabs defaultValue="locations" className="space-y-4">
          <TabsList className="bg-slate-900/40 p-1">
            <TabsTrigger value="locations">Locations</TabsTrigger>
            <TabsTrigger value="medications">Medications</TabsTrigger>
            <TabsTrigger value="compliance">Compliance</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
          </TabsList>

          <TabsContent value="locations" className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-white">Narcotic Locations</h3>
              <Button onClick={() => setShowLocationModal(true)} className="bg-red-600 hover:bg-red-700">
                <Plus className="w-4 h-4 mr-2" />
                Add Location
              </Button>
            </div>

            <div className="grid md:grid-cols-2 gap-3">
              {locations.map(loc => {
                const station = stations.find(s => s.id === loc.station_id);
                const locInventory = allInventory.filter(inv => inv.location_id === loc.id);
                
                return (
                  <button
                    key={loc.id}
                    onClick={() => setSelectedLocationView(loc.id)}
                    className="bg-slate-700/30 border border-slate-600/50 rounded-lg overflow-hidden hover:bg-slate-700/50 transition-colors text-left w-full"
                  >
                    <div className="p-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-semibold text-white">{loc.name}</h4>
                          <p className="text-xs text-slate-400 mt-1">Station {station?.number}</p>
                          <div className="flex gap-2 mt-2">
                            <span className="text-xs px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 capitalize">
                              {loc.location_type}
                            </span>
                            {locInventory.length > 0 && (
                              <span className="text-xs px-2 py-0.5 rounded bg-green-500/20 text-green-300">
                                {locInventory.length} item(s)
                              </span>
                            )}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm('Remove this location?')) {
                              deleteLocationMutation.mutate(loc.id);
                            }
                          }}
                          className="text-red-400 hover:text-red-300"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="medications" className="space-y-4">
            <div className="flex justify-between items-center gap-3">
              <h3 className="text-lg font-semibold text-white">Controlled Substances</h3>
              <div className="flex gap-2">
                <Input
                  placeholder="Search by lot number..."
                  value={searchLotNumber}
                  onChange={(e) => setSearchLotNumber(e.target.value)}
                  className="bg-slate-700 border-slate-600 text-white w-64"
                />
                <Button onClick={() => setShowAddInventoryModal(true)} className="bg-green-600 hover:bg-green-700">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Vials
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              {CONTROLLED_SUBSTANCES.map(med => {
                const medInventory = allInventory.filter(inv => inv.medication_name === med.name);

                // Filter by search
                const filteredInventory = searchLotNumber
                  ? medInventory.filter(inv => inv.lot_number.toLowerCase().includes(searchLotNumber.toLowerCase()))
                  : medInventory;

                // Group by lot number
                const lotGroups = filteredInventory.reduce((acc, inv) => {
                  if (!acc[inv.lot_number]) {
                    acc[inv.lot_number] = [];
                  }
                  acc[inv.lot_number].push(inv);
                  return acc;
                }, {});
                
                return (
                  <div key={med.name} className="bg-slate-700/30 border border-slate-600/50 rounded-lg overflow-hidden">
                    <div className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h4 className="font-semibold text-white">{med.name}</h4>
                            <span className="text-xs px-2 py-0.5 rounded bg-red-500/20 text-red-300">
                              Schedule {med.schedule}
                            </span>
                            {medInventory.length > 0 && (
                              <span className="text-xs px-2 py-0.5 rounded bg-blue-500/20 text-blue-300">
                                {medInventory.length} vial(s)
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 mt-2">
                            Range: {med.min}-{med.max} {med.unit}
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {filteredInventory.length > 0 && (
                      <div className="bg-slate-800/30 border-t border-slate-600/50">
                        <div className="px-4 py-3 space-y-2">
                          {Object.entries(lotGroups).map(([lotNumber, vials]) => {
                            const activeVials = vials.filter(v => v.is_active);
                            const inactiveVials = vials.filter(v => !v.is_active);

                            return (
                              <details key={lotNumber} className="bg-slate-700/20 border border-slate-600/30 rounded-lg">
                                <summary className="px-3 py-2 cursor-pointer hover:bg-slate-700/40 text-sm text-slate-300 flex items-center justify-between">
                                  <span>Lot: {lotNumber}</span>
                                  <div className="flex items-center gap-2">
                                    {activeVials.length > 0 && (
                                      <span className="text-xs px-2 py-0.5 rounded bg-green-500/20 text-green-300">
                                        {activeVials.length} active
                                      </span>
                                    )}
                                    {inactiveVials.length > 0 && (
                                      <span className="text-xs px-2 py-0.5 rounded bg-slate-500/20 text-slate-400">
                                        {inactiveVials.length} used
                                      </span>
                                    )}
                                    <span className="text-xs text-slate-400">
                                      Exp: {format(new Date(vials[0].expiration_date), 'MMM d, yyyy')}
                                    </span>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteLotNumber(med.name, lotNumber);
                                      }}
                                      className="text-red-400 hover:text-red-300 h-6 px-2"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </Button>
                                  </div>
                                </summary>
                              <div className="px-3 pb-3 pt-2 space-y-2">
                                {activeVials.map(inv => {
                                  const loc = locations.find(l => l.id === inv.location_id);
                                  const station = stations.find(s => s.id === inv.station_id);
                                  return (
                                    <VialCard 
                                      key={inv.id} 
                                      vial={inv} 
                                      location={loc} 
                                      station={station}
                                      onViewLog={() => {
                                        setSelectedInventoryForLog(inv);
                                        setShowLogModal(true);
                                      }}
                                      onTransfer={() => {
                                        setVialToTransfer(inv);
                                        setShowTransferModal(true);
                                      }}
                                    />
                                  );
                                })}
                                {inactiveVials.length > 0 && (
                                  <div className="border-t border-slate-600/30 pt-2 mt-2">
                                    <div className="text-xs text-slate-500 mb-2 font-semibold">Used/Expired Vials:</div>
                                    {inactiveVials.map(inv => {
                                      const loc = locations.find(l => l.id === inv.location_id);
                                      const station = stations.find(s => s.id === inv.station_id);
                                      return (
                                        <div key={inv.id} className="p-3 rounded-lg border bg-slate-800/20 border-slate-600/20 mb-2">
                                          <div className="flex items-start justify-between">
                                            <div className="flex-1 space-y-1">
                                              <div className="text-xs text-slate-400">
                                                {loc?.name} • Station {station?.number}
                                              </div>
                                              <div className="text-xs text-slate-500">
                                                Exp: {format(new Date(inv.expiration_date), 'MMM d, yyyy')}
                                              </div>
                                              <div className="text-xs px-2 py-0.5 rounded bg-slate-600/30 text-slate-400 inline-block">
                                                INACTIVE
                                              </div>
                                            </div>
                                            <Button 
                                              size="sm" 
                                              onClick={() => {
                                                setSelectedInventoryForLog(inv);
                                                setShowLogModal(true);
                                              }}
                                              className="bg-indigo-600 hover:bg-indigo-700"
                                            >
                                              View Log
                                            </Button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                              </details>
                              );
                              })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="compliance" className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              {/* Theft/Loss Reporting */}
              <div className="bg-gradient-to-br from-red-500/10 to-orange-500/10 border border-red-500/20 rounded-lg p-4">
                <div className="flex items-start gap-3 mb-3">
                  <AlertTriangle className="w-6 h-6 text-red-400" />
                  <div>
                    <h3 className="text-lg font-semibold text-white">Theft/Loss Reporting</h3>
                    <p className="text-sm text-slate-400 mt-1">DEA Form 106 - Must report within 1 business day</p>
                  </div>
                </div>
                <Button 
                  onClick={() => setShowTheftLossModal(true)}
                  className="w-full bg-red-600 hover:bg-red-700"
                >
                  <AlertTriangle className="w-4 h-4 mr-2" />
                  Report Theft/Loss
                </Button>
              </div>

              {/* Biennial Inventory */}
              <div className="bg-gradient-to-br from-blue-500/10 to-indigo-500/10 border border-blue-500/20 rounded-lg p-4">
                <div className="flex items-start gap-3 mb-3">
                  <Calendar className="w-6 h-6 text-blue-400" />
                  <div>
                    <h3 className="text-lg font-semibold text-white">Biennial Inventory</h3>
                    <p className="text-sm text-slate-400 mt-1">
                      {lastBiennial 
                        ? `Last completed: ${new Date(lastBiennial.inventory_date).toLocaleDateString()}`
                        : 'Never completed'}
                    </p>
                    {lastBiennial && (
                      <p className="text-xs text-slate-500 mt-1">
                        Next due: {new Date(lastBiennial.next_due_date).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                </div>
                <Button 
                  onClick={async () => {
                    if (!confirm('Perform biennial inventory? This will snapshot all current inventory.')) return;
                    
                    const user = await base44.auth.me();
                    const inventoryItems = allInventory.map(inv => {
                      const loc = locations.find(l => l.id === inv.location_id);
                      return {
                        medication_name: inv.medication_name,
                        location_name: loc?.name || 'Unknown',
                        quantity: inv.quantity,
                        lot_number: inv.lot_number
                      };
                    });

                    const now = new Date();
                    const nextDue = new Date(now);
                    nextDue.setFullYear(nextDue.getFullYear() + 2);

                    await base44.entities.BiennialInventory.create({
                      inventory_date: now.toISOString(),
                      next_due_date: nextDue.toISOString().split('T')[0],
                      performed_by: user.full_name,
                      performed_by_email: user.email,
                      inventory_items: inventoryItems,
                      total_items_counted: inventoryItems.length
                    });

                    // Resolve any biennial due alerts
                    const alerts = await base44.entities.NarcoticsAlert.filter({ 
                      alert_type: 'biennial_inventory_due',
                      is_resolved: false
                    });
                    await Promise.all(alerts.map(a => 
                      base44.entities.NarcoticsAlert.update(a.id, { 
                        is_resolved: true,
                        resolved_by: user.full_name,
                        resolved_date: now.toISOString()
                      })
                    ));

                    queryClient.invalidateQueries(['last-biennial-inventory']);
                    toast.success('Biennial inventory completed');
                  }}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                >
                  <Calendar className="w-4 h-4 mr-2" />
                  Perform Biennial Inventory
                </Button>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="reports" className="space-y-6">
            <div className="bg-gradient-to-r from-red-500/10 to-orange-500/10 border border-red-500/20 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white mb-1">🚨 DEA Compliance Report</h3>
                  <p className="text-sm text-slate-400">Generate official DEA compliance documentation</p>
                </div>
                <Button 
                  onClick={async () => {
                    const now = new Date();
                    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                    
                    toast.info('Generating DEA report...');
                    try {
                      const response = await base44.functions.invoke('generateDEAReport', {
                        startDate: thirtyDaysAgo.toISOString(),
                        endDate: now.toISOString()
                      });
                      
                      const blob = new Blob([response.data], { type: 'application/pdf' });
                      const url = window.URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `DEA_Report_${new Date().toISOString().split('T')[0]}.pdf`;
                      document.body.appendChild(a);
                      a.click();
                      window.URL.revokeObjectURL(url);
                      a.remove();
                      
                      toast.success('DEA report generated and sent to alert recipients');
                    } catch (error) {
                      toast.error('Failed to generate DEA report');
                      console.error(error);
                    }
                  }}
                  className="bg-red-600 hover:bg-red-700"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Generate DEA Report (Last 30 Days)
                </Button>
              </div>
            </div>

            <div className="bg-gradient-to-r from-green-500/10 to-emerald-500/10 border border-green-500/20 rounded-lg p-4">
              <h3 className="text-lg font-semibold text-white mb-1">📊 Vial Transaction Reports</h3>
              <p className="text-sm text-slate-400">Generate detailed reports with advanced filtering</p>
            </div>

            <div className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-4 space-y-4">
              <h4 className="font-semibold text-white flex items-center gap-2">
                <span className="text-blue-400">🔍</span> Filter Options
              </h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-white text-sm font-medium flex items-center gap-2">
                    <Pill className="w-4 h-4 text-red-400" />
                    Medication
                  </Label>
                  <Select value={reportFilters.medication} onValueChange={(v) => setReportFilters({ ...reportFilters, medication: v })}>
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white h-10">
                      <SelectValue placeholder="All Medications" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value="all" className="text-white">🔄 All Medications</SelectItem>
                      {CONTROLLED_SUBSTANCES.map(med => (
                        <SelectItem key={med.name} value={med.name} className="text-white">
                          💊 {med.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-white text-sm font-medium flex items-center gap-2">
                    <span className="text-blue-400">#️⃣</span>
                    Lot Number
                  </Label>
                  <Input
                    placeholder="Search lot number..."
                    value={reportFilters.lotNumber}
                    onChange={(e) => setReportFilters({ ...reportFilters, lotNumber: e.target.value })}
                    className="bg-slate-700 border-slate-600 text-white h-10"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-white text-sm font-medium flex items-center gap-2">
                    <span className="text-green-400">✓</span>
                    Vial Status
                  </Label>
                  <Select value={reportFilters.status} onValueChange={(v) => setReportFilters({ ...reportFilters, status: v })}>
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value="all" className="text-white">🔄 All Vials</SelectItem>
                      <SelectItem value="active" className="text-white">✅ Active Only</SelectItem>
                      <SelectItem value="used" className="text-white">🚫 Used/Inactive Only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-white text-sm font-medium flex items-center gap-2">
                    <span className="text-amber-400">📅</span>
                    Sort by Expiration
                  </Label>
                  <Select value={reportFilters.sortExp} onValueChange={(v) => setReportFilters({ ...reportFilters, sortExp: v })}>
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value="newest" className="text-white">⬇️ Newest First</SelectItem>
                      <SelectItem value="oldest" className="text-white">⬆️ Oldest First</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label className="text-white text-sm font-medium flex items-center gap-2">
                    <Users className="w-4 h-4 text-purple-400" />
                    Filter by User Involved
                  </Label>
                  <UserSearchSelect
                    users={users}
                    value={reportFilters.user}
                    onValueChange={(v) => setReportFilters({ ...reportFilters, user: v })}
                    placeholder="All Users"
                    className="bg-slate-700 border-slate-600 text-white h-10 w-full"
                  />
                  {reportFilters.user && (
                    <p className="text-xs text-slate-400">
                      Showing vials where {users.find(u => u.email === reportFilters.user)?.full_name} performed or witnessed transactions
                    </p>
                  )}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <Button 
                  onClick={() => setReportFilters({ medication: 'all', lotNumber: '', status: 'all', sortExp: 'newest', user: '' })}
                  variant="outline"
                  className="flex-1 sm:flex-none"
                >
                  Clear All Filters
                </Button>
                <Button 
                  onClick={handleGenerateFullReport}
                  disabled={filteredReportVials.length === 0}
                  className="flex-1 sm:flex-none bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Generate Report
                  <span className="ml-2 px-2 py-0.5 rounded-full bg-white/20 text-xs">
                    {filteredReportVials.length}
                  </span>
                </Button>
              </div>
            </div>

            <div className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-white flex items-center gap-2">
                  <span className="text-green-400">📋</span>
                  Matching Vials
                  <span className="text-sm font-normal text-slate-400 ml-2">
                    ({filteredReportVials.length} total)
                  </span>
                </h4>
              </div>

              {filteredReportVials.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <Pill className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>No vials match your filter criteria</p>
                  <p className="text-xs mt-1">Try adjusting the filters above</p>
                </div>
              ) : (
                <>
                  <div className="max-h-96 overflow-y-auto space-y-2">
                    {filteredReportVials.slice(0, 20).map(vial => {
                      const loc = locations.find(l => l.id === vial.location_id);
                      const station = stations.find(s => s.id === vial.station_id);
                      const vialTxs = reportTransactions.filter(tx => tx.inventory_id === vial.id);
                      const isExpired = new Date(vial.expiration_date) < new Date();
                      const isExpiringSoon = new Date(vial.expiration_date) <= new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
                      
                      return (
                        <div key={vial.id} className="p-3 bg-slate-700/20 border border-slate-600/30 rounded-lg hover:bg-slate-700/30 transition-colors">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-2">
                                <span className="font-semibold text-white">{vial.medication_name}</span>
                                <span className="text-xs px-2 py-1 rounded bg-blue-500/20 text-blue-300 font-mono">
                                  Lot: {vial.lot_number}
                                </span>
                                {vial.is_active ? (
                                  <span className="text-xs px-2 py-1 rounded bg-green-500/20 text-green-300 font-medium">
                                    ✓ Active
                                  </span>
                                ) : (
                                  <span className="text-xs px-2 py-1 rounded bg-slate-500/20 text-slate-400 font-medium">
                                    ✕ Used
                                  </span>
                                )}
                                {isExpired && (
                                  <span className="text-xs px-2 py-1 rounded bg-red-500/20 text-red-300 font-medium">
                                    ⚠️ EXPIRED
                                  </span>
                                )}
                                {isExpiringSoon && !isExpired && (
                                  <span className="text-xs px-2 py-1 rounded bg-amber-500/20 text-amber-300 font-medium">
                                    ⏰ Expiring Soon
                                  </span>
                                )}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs">
                                <div className="text-slate-400">
                                  <span className="text-slate-500">📍 Location:</span> {loc?.name || 'Unknown'}
                                </div>
                                <div className="text-slate-400">
                                  <span className="text-slate-500">🏢 Station:</span> {station?.number || 'Unknown'}
                                </div>
                                <div className="text-slate-400">
                                  <span className="text-slate-500">📅 Expires:</span> {format(new Date(vial.expiration_date), 'MMM d, yyyy')}
                                </div>
                                <div className="text-slate-400">
                                  <span className="text-slate-500">📊 Transactions:</span> {vialTxs.length}
                                </div>
                              </div>
                            </div>
                            <Button
                              size="sm"
                              onClick={() => {
                                setSelectedInventoryForLog(vial);
                                setShowLogModal(true);
                              }}
                              className="bg-indigo-600 hover:bg-indigo-700 shrink-0"
                            >
                              View Log
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {filteredReportVials.length > 20 && (
                    <div className="text-center py-2 border-t border-slate-700/50">
                      <p className="text-xs text-slate-400">
                        Showing first 20 of {filteredReportVials.length} vials
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Generate report to export all results
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </GlassCard>

      {/* Add Location Modal */}
      <Dialog open={showLocationModal} onOpenChange={setShowLocationModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Add Narcotic Location</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Location Name</Label>
              <Input
                value={locationForm.name}
                onChange={(e) => setLocationForm({ ...locationForm, name: e.target.value })}
                placeholder="e.g., Pyxis, Medic 1"
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>
            <div>
              <Label>Station</Label>
              <Select value={locationForm.station_id} onValueChange={(v) => setLocationForm({ ...locationForm, station_id: v })}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue placeholder="Select station" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {stations.map(s => (
                    <SelectItem key={s.id} value={s.id} className="text-white">Station {s.number}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Location Type</Label>
              <Select value={locationForm.location_type} onValueChange={(v) => setLocationForm({ ...locationForm, location_type: v })}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  <SelectItem value="pyxis" className="text-white">Pyxis</SelectItem>
                  <SelectItem value="vehicle" className="text-white">Vehicle</SelectItem>
                  <SelectItem value="backup" className="text-white">Backup Storage</SelectItem>
                  <SelectItem value="training" className="text-white">Training</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={() => createLocationMutation.mutate(locationForm)}
              disabled={!locationForm.name || !locationForm.station_id}
              className="w-full bg-red-600 hover:bg-red-700"
            >
              Add Location
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Medication Modal */}
      <Dialog open={showMedicationModal} onOpenChange={setShowMedicationModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Add Controlled Substance</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Medication Name</Label>
              <Input
                value={medicationForm.medication_name}
                onChange={(e) => setMedicationForm({ ...medicationForm, medication_name: e.target.value })}
                placeholder="e.g., Morphine Sulfate"
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>
            <div>
              <Label>NDC Number</Label>
              <Input
                value={medicationForm.ndc_number}
                onChange={(e) => setMedicationForm({ ...medicationForm, ndc_number: e.target.value })}
                placeholder="e.g., 12345-678-90"
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Concentration</Label>
                <Input
                  value={medicationForm.concentration}
                  onChange={(e) => setMedicationForm({ ...medicationForm, concentration: e.target.value })}
                  placeholder="e.g., 10mg/ml"
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
              <div>
                <Label>Vial Volume</Label>
                <Input
                  value={medicationForm.vial_volume}
                  onChange={(e) => setMedicationForm({ ...medicationForm, vial_volume: e.target.value })}
                  placeholder="e.g., 5ml"
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
            </div>
            <div>
              <Label>DEA Schedule</Label>
              <Select value={medicationForm.dea_schedule} onValueChange={(v) => setMedicationForm({ ...medicationForm, dea_schedule: v })}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  <SelectItem value="II" className="text-white">Schedule II</SelectItem>
                  <SelectItem value="III" className="text-white">Schedule III</SelectItem>
                  <SelectItem value="IV" className="text-white">Schedule IV</SelectItem>
                  <SelectItem value="V" className="text-white">Schedule V</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Min Quantity</Label>
                <Input
                  type="number"
                  value={medicationForm.min_quantity}
                  onChange={(e) => setMedicationForm({ ...medicationForm, min_quantity: parseInt(e.target.value) })}
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
              <div>
                <Label>Max Quantity</Label>
                <Input
                  type="number"
                  value={medicationForm.max_quantity}
                  onChange={(e) => setMedicationForm({ ...medicationForm, max_quantity: parseInt(e.target.value) })}
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
            </div>
            <div>
              <Label>Default Unit</Label>
              <Select value={medicationForm.default_unit} onValueChange={(v) => setMedicationForm({ ...medicationForm, default_unit: v })}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {['vials', 'ampules', 'tablets', 'patches', 'ml', 'mg'].map(u => (
                    <SelectItem key={u} value={u} className="text-white capitalize">{u}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={() => createMedicationMutation.mutate(medicationForm)}
              disabled={!medicationForm.medication_name}
              className="w-full bg-red-600 hover:bg-red-700"
            >
              Add Medication
            </Button>
          </div>
        </DialogContent>
      </Dialog>



      {/* Add Vial to Inventory Modal */}
      <Dialog open={showAddInventoryModal} onOpenChange={setShowAddInventoryModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Add Vial to Inventory</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Medication</Label>
              <Select 
                value={inventoryForm.medication_name} 
                onValueChange={(v) => {
                  const med = CONTROLLED_SUBSTANCES.find(m => m.name === v);
                  setInventoryForm({ 
                    ...inventoryForm, 
                    medication_name: v,
                    ndc_number: med?.ndc || '',
                    concentration: med?.concentration || '',
                    vial_volume: med?.volume || ''
                  });
                }}
              >
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue placeholder="Select medication" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {CONTROLLED_SUBSTANCES.map(m => (
                    <SelectItem key={m.name} value={m.name} className="text-white">
                      {m.name} ({m.concentration}) - Schedule {m.schedule}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {inventoryForm.medication_name && (
                <div className="mt-2 p-2 bg-slate-800/50 rounded text-xs text-slate-400">
                  <div>NDC: {inventoryForm.ndc_number}</div>
                  <div>Concentration: {inventoryForm.concentration}</div>
                  <div>Volume: {inventoryForm.vial_volume}</div>
                </div>
              )}
            </div>
            <div>
              <Label>Location</Label>
              <Select value={inventoryForm.location_id} onValueChange={(v) => setInventoryForm({ ...inventoryForm, location_id: v })}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {locations.map(l => {
                    const station = stations.find(s => s.id === l.station_id);
                    return (
                      <SelectItem key={l.id} value={l.id} className="text-white">
                        {l.name} - Station {station?.number}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Lot Number</Label>
              <Input
                value={inventoryForm.lot_number}
                onChange={(e) => setInventoryForm({ ...inventoryForm, lot_number: e.target.value })}
                placeholder="e.g., LOT123456"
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
              <Label>Number of Vials to Add</Label>
              <Input
                type="number"
                min="1"
                value={inventoryForm.vial_count}
                onChange={(e) => setInventoryForm({ ...inventoryForm, vial_count: parseInt(e.target.value) || 1 })}
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
              <p className="text-xs text-slate-400 mt-1">Each vial will be tracked individually</p>
            </div>
            <Button
              onClick={handleAddInventory}
              disabled={!inventoryForm.medication_name || !inventoryForm.location_id || !inventoryForm.lot_number || !inventoryForm.expiration_date}
              className="w-full bg-red-600 hover:bg-red-700"
            >
              Add Vial
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Location Contents Modal */}
      <Dialog open={!!selectedLocationView} onOpenChange={() => setSelectedLocationView(null)}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-3xl shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle>
                  {locations.find(l => l.id === selectedLocationView)?.name}
                  <div className="text-sm text-slate-400 font-normal mt-1">
                    Station {stations.find(s => s.id === locations.find(l => l.id === selectedLocationView)?.station_id)?.number}
                  </div>
                </DialogTitle>
              </div>
              {allInventory.filter(inv => inv.location_id === selectedLocationView).length > 0 && (
                <Button 
                  onClick={() => {
                    const vials = allInventory.filter(inv => inv.location_id === selectedLocationView);
                    if (vials.length === 0) return;
                    setVialToTransfer({ isMultiple: true, vials, location_id: selectedLocationView });
                    setShowTransferModal(true);
                  }}
                  size="sm" 
                  className="bg-green-600 hover:bg-green-700"
                >
                  Transfer All
                </Button>
              )}
            </div>
          </DialogHeader>
          <div className="space-y-3">
            {allInventory.filter(inv => inv.location_id === selectedLocationView).length === 0 ? (
              <p className="text-slate-400 text-center py-8">No items in this location</p>
            ) : (
              allInventory.filter(inv => inv.location_id === selectedLocationView).map(inv => {
                const loc = locations.find(l => l.id === inv.location_id);
                const station = stations.find(s => s.id === inv.station_id);
                return (
                  <VialCard 
                    key={inv.id} 
                    vial={inv} 
                    location={loc} 
                    station={station}
                    showMedName={true}
                    onViewLog={() => {
                      setSelectedInventoryForLog(inv);
                      setShowLogModal(true);
                    }}
                    onTransfer={() => {
                      setVialToTransfer(inv);
                      setShowTransferModal(true);
                    }}
                  />
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* View Vial Transaction Log Modal */}
      <Dialog open={showLogModal} onOpenChange={setShowLogModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle>
                  Transaction Log: {selectedInventoryForLog?.medication_name}
                  <div className="text-sm text-slate-400 font-normal mt-1">
                    Lot: {selectedInventoryForLog?.lot_number}
                  </div>
                </DialogTitle>
              </div>
              {vialTransactions.length > 0 && (
                <Button onClick={handleExportLog} size="sm" className="bg-green-600 hover:bg-green-700">
                  <Download className="w-4 h-4 mr-2" />
                  Export
                </Button>
              )}
            </div>
          </DialogHeader>
          <div className="space-y-3">
            {vialTransactions.length === 0 ? (
              <p className="text-slate-400 text-center py-8">No transactions yet</p>
            ) : (
              vialTransactions.map(tx => {
                // Find corresponding check for this transaction
                const relatedCheck = vialChecks.find(check => 
                  Math.abs(new Date(check.check_date).getTime() - new Date(tx.transaction_date).getTime()) < 60000 // within 1 minute
                );

                return (
                  <div key={tx.id} className="p-4 bg-slate-700/30 rounded-lg border border-slate-600/50">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xs px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 capitalize">
                            {tx.transaction_type?.replace('_', ' ')}
                          </span>
                        </div>
                        {tx.reason && <div className="text-sm font-medium text-slate-300">{tx.reason}</div>}
                        {tx.notes && <div className="text-xs text-slate-400 mt-1">Notes: {tx.notes}</div>}
                        {tx.witness_name && (
                          <div className="text-xs text-amber-300 mt-1">👁️ Witness: {tx.witness_name}</div>
                        )}
                        {tx.patient_identifier && (
                          <div className="text-xs text-blue-300 mt-1">Patient: {tx.patient_identifier}</div>
                        )}
                      </div>
                      <div className="text-right text-xs text-slate-500 ml-3">
                        <div>{format(new Date(tx.transaction_date), 'MMM d, h:mm a')}</div>
                        <div className="mt-1">by {tx.performed_by}</div>
                      </div>
                    </div>

                    {relatedCheck && (relatedCheck.paramedic_signature || relatedCheck.witness_signature) && (
                      <div className="border-t border-slate-600/50 pt-3 mt-3">
                        <div className="text-xs text-slate-500 mb-2">Check Signatures:</div>
                        <div className="grid grid-cols-2 gap-3">
                          {relatedCheck.paramedic_signature && (
                            <div>
                              <div className="text-xs text-slate-400 mb-1">Paramedic: {relatedCheck.checked_by}</div>
                              <img 
                                src={relatedCheck.paramedic_signature} 
                                alt="Paramedic signature" 
                                className="border border-slate-600 rounded bg-white w-full h-20 object-contain"
                              />
                            </div>
                          )}
                          {relatedCheck.witness_signature && (
                            <div>
                              <div className="text-xs text-slate-400 mb-1">Witness: {relatedCheck.witness_name}</div>
                              <img 
                                src={relatedCheck.witness_signature} 
                                alt="Witness signature" 
                                className="border border-slate-600 rounded bg-white w-full h-20 object-contain"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Theft/Loss Reporting Modal */}
      <Dialog open={showTheftLossModal} onOpenChange={setShowTheftLossModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Report Theft or Loss - DEA Form 106</DialogTitle>
          </DialogHeader>
          <TheftLossReporting 
            stations={stations}
            locations={locations}
            currentUser={currentUser}
            onClose={() => setShowTheftLossModal(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Transfer Modal */}
      <Dialog open={showTransferModal} onOpenChange={setShowTransferModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Transfer Vial</DialogTitle>
          </DialogHeader>
          {vialToTransfer && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-800/50 rounded-lg">
                <div className="text-sm text-slate-400">Transferring:</div>
                {vialToTransfer.isMultiple ? (
                  <>
                    <div className="text-lg font-bold text-white">{vialToTransfer.vials.length} Vials</div>
                    <div className="text-sm text-slate-300 mt-2 space-y-1">
                      {vialToTransfer.vials.map((v, i) => (
                        <div key={i}>{v.medication_name} (Lot: {v.lot_number})</div>
                      ))}
                    </div>
                    <div className="text-xs text-slate-400 mt-2">
                      From: {locations.find(l => l.id === vialToTransfer.location_id)?.name}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-lg font-bold text-white">{vialToTransfer.medication_name}</div>
                    <div className="text-sm text-slate-300">Lot: {vialToTransfer.lot_number}</div>
                    <div className="text-sm text-slate-300">Single vial</div>
                    <div className="text-xs text-slate-400 mt-2">
                      From: {locations.find(l => l.id === vialToTransfer.location_id)?.name}
                    </div>
                  </>
                )}
              </div>
              <div>
                <Label>Transfer To:</Label>
                <Select value={transferDestination} onValueChange={setTransferDestination}>
                  <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                    <SelectValue placeholder="Select destination location" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    {locations.filter(l => l.id !== (vialToTransfer.isMultiple ? vialToTransfer.location_id : vialToTransfer.location_id)).map(l => {
                      const station = stations.find(s => s.id === l.station_id);
                      return (
                        <SelectItem key={l.id} value={l.id} className="text-white">
                          {l.name} - Station {station?.number}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={handleTransfer}
                disabled={!transferDestination}
                className="w-full bg-green-600 hover:bg-green-700"
              >
                Confirm Transfer
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}