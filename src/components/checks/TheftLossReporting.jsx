import React, { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { AlertTriangle, FileText, Shield } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { toast } from 'sonner';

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
      <Button onClick={clear} size="sm" variant="outline">Clear</Button>
    </div>
  );
}

export default function TheftLossReporting({ stations, locations, currentUser, onClose }) {
  const [formData, setFormData] = useState({
    incidentType: 'theft',
    location_id: '',
    medication_name: '',
    quantity: 1,
    ndc: '',
    schedule: 'II',
    circumstances: '',
    lawEnforcementNotified: false,
    policeDepartment: '',
    caseNumber: '',
    signature: ''
  });

  const queryClient = useQueryClient();

  const { data: inventory = [] } = useQuery({
    queryKey: ['narcotics-inventory-active'],
    queryFn: () => base44.entities.NarcoticsInventory.filter({ is_active: true })
  });

  const reportIncidentMutation = useMutation({
    mutationFn: async (data) => {
      // Create alert
      const alert = await base44.entities.NarcoticsAlert.create({
        location_id: data.location_id,
        station_id: locations.find(l => l.id === data.location_id)?.station_id,
        medication_name: data.medication_name,
        alert_type: data.incidentType,
        message: `${data.incidentType.toUpperCase()} REPORTED: ${data.medication_name} - ${data.circumstances}`,
        current_quantity: data.quantity,
        severity: 'critical',
        law_enforcement_notified: data.lawEnforcementNotified,
        is_resolved: false
      });

      // Generate DEA Form 106
      const form106Response = await base44.functions.invoke('generateDEAForm106', {
        alertId: alert.id,
        incidentDetails: {
          quantity: data.quantity,
          ndc: data.ndc,
          schedule: data.schedule,
          circumstances: data.circumstances,
          policeDepartment: data.policeDepartment,
          caseNumber: data.caseNumber
        }
      });

      return { alert, form106Response };
    },
    onSuccess: ({ form106Response }) => {
      queryClient.invalidateQueries(['narcotics-alerts']);
      
      // Download the generated form
      const blob = new Blob([form106Response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DEA_Form_106_${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
      
      toast.success('Incident reported and DEA Form 106 generated');
      onClose();
    },
    onError: (error) => {
      toast.error('Failed to report incident: ' + error.message);
    }
  });

  const handleSubmit = () => {
    if (!formData.location_id || !formData.medication_name || !formData.circumstances || !formData.signature) {
      toast.error('Please complete all required fields');
      return;
    }

    reportIncidentMutation.mutate(formData);
  };

  return (
    <div className="space-y-6">
      <div className="bg-red-500/10 border border-red-500/50 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-red-400 mt-0.5" />
          <div>
            <h3 className="font-semibold text-white">Critical Incident Reporting</h3>
            <p className="text-sm text-slate-300 mt-1">
              Federal law requires reporting theft or loss of controlled substances to the DEA within one business day of discovery via Form 106.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <Label className="text-white">Incident Type</Label>
          <Select value={formData.incidentType} onValueChange={(v) => setFormData({ ...formData, incidentType: v })}>
            <SelectTrigger className="bg-slate-700 border-slate-600 text-white mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 text-white">
              <SelectItem value="theft" className="text-white">Theft</SelectItem>
              <SelectItem value="loss" className="text-white">Loss/Missing</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-white">Location</Label>
          <Select value={formData.location_id} onValueChange={(v) => setFormData({ ...formData, location_id: v })}>
            <SelectTrigger className="bg-slate-700 border-slate-600 text-white mt-1">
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

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-white">Medication</Label>
            <Input
              value={formData.medication_name}
              onChange={(e) => setFormData({ ...formData, medication_name: e.target.value })}
              placeholder="e.g., Fentanyl"
              className="bg-slate-700 border-slate-600 text-white mt-1"
            />
          </div>
          <div>
            <Label className="text-white">Quantity</Label>
            <Input
              type="number"
              min="1"
              value={formData.quantity}
              onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) })}
              className="bg-slate-700 border-slate-600 text-white mt-1"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-white">DEA Schedule</Label>
            <Select value={formData.schedule} onValueChange={(v) => setFormData({ ...formData, schedule: v })}>
              <SelectTrigger className="bg-slate-700 border-slate-600 text-white mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                {['II', 'III', 'IV', 'V'].map(s => (
                  <SelectItem key={s} value={s} className="text-white">Schedule {s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-white">NDC (if known)</Label>
            <Input
              value={formData.ndc}
              onChange={(e) => setFormData({ ...formData, ndc: e.target.value })}
              placeholder="12345-678-90"
              className="bg-slate-700 border-slate-600 text-white mt-1"
            />
          </div>
        </div>

        <div>
          <Label className="text-white">Circumstances of Incident</Label>
          <Textarea
            value={formData.circumstances}
            onChange={(e) => setFormData({ ...formData, circumstances: e.target.value })}
            placeholder="Describe in detail when and how the theft/loss was discovered, any suspects, and security measures in place..."
            className="bg-slate-700 border-slate-600 text-white mt-1 min-h-32"
          />
        </div>

        <div className="flex items-center gap-2 p-3 bg-slate-700/30 rounded-lg">
          <input
            type="checkbox"
            checked={formData.lawEnforcementNotified}
            onChange={(e) => setFormData({ ...formData, lawEnforcementNotified: e.target.checked })}
            className="w-4 h-4"
          />
          <Label className="text-white">Law Enforcement Notified</Label>
        </div>

        {formData.lawEnforcementNotified && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-white">Police Department</Label>
              <Input
                value={formData.policeDepartment}
                onChange={(e) => setFormData({ ...formData, policeDepartment: e.target.value })}
                placeholder="Department name"
                className="bg-slate-700 border-slate-600 text-white mt-1"
              />
            </div>
            <div>
              <Label className="text-white">Case Number</Label>
              <Input
                value={formData.caseNumber}
                onChange={(e) => setFormData({ ...formData, caseNumber: e.target.value })}
                placeholder="Case #"
                className="bg-slate-700 border-slate-600 text-white mt-1"
              />
            </div>
          </div>
        )}

        <SignatureCanvas 
          onSave={(sig) => setFormData({ ...formData, signature: sig })} 
          label="Reporter Signature (Required)" 
        />

        <Button
          onClick={handleSubmit}
          disabled={reportIncidentMutation.isPending}
          className="w-full bg-red-600 hover:bg-red-700"
        >
          <FileText className="w-4 h-4 mr-2" />
          {reportIncidentMutation.isPending ? 'Generating...' : 'Submit Report & Generate DEA Form 106'}
        </Button>
      </div>
    </div>
  );
}