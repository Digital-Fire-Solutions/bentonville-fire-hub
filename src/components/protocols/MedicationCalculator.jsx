import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calculator, Droplets, Activity } from 'lucide-react';

const MEDICATIONS = {
  dopamine: { name: 'Dopamine', concentrations: [400, 800], unit: 'mg', volume: 250, doseRange: '2-20 mcg/kg/min' },
  dobutamine: { name: 'Dobutamine', concentrations: [500, 1000], unit: 'mg', volume: 250, doseRange: '2-20 mcg/kg/min' },
  epinephrine: { name: 'Epinephrine', concentrations: [1, 4], unit: 'mg', volume: 250, doseRange: '0.01-0.1 mcg/kg/min' },
  norepinephrine: { name: 'Norepinephrine', concentrations: [4, 8], unit: 'mg', volume: 250, doseRange: '0.01-0.3 mcg/kg/min' },
  lidocaine: { name: 'Lidocaine', concentrations: [1000, 2000], unit: 'mg', volume: 250, doseRange: '1-4 mg/min' },
  amiodarone: { name: 'Amiodarone', concentrations: [150, 450], unit: 'mg', volume: 250, doseRange: '1 mg/min' },
  heparin: { name: 'Heparin', concentrations: [25000], unit: 'units', volume: 250, doseRange: '12-18 units/kg/hr' }
};

const WEIGHT_BASED_MEDS = {
  epinephrine_cardiac: { name: 'Epinephrine (Cardiac)', dose: 0.01, unit: 'mg/kg', concentration: '1:10,000 (0.1 mg/mL)' },
  epinephrine_anaphylaxis: { name: 'Epinephrine (Anaphylaxis)', dose: 0.3, unit: 'mg', concentration: '1:1,000 (1 mg/mL)', note: 'Adult: 0.3-0.5 mg' },
  atropine: { name: 'Atropine', dose: 0.02, unit: 'mg/kg', concentration: '1 mg/mL', min: 0.1, max: 0.5 },
  adenosine_first: { name: 'Adenosine (1st dose)', dose: 0.1, unit: 'mg/kg', concentration: '3 mg/mL', max: 6 },
  adenosine_second: { name: 'Adenosine (2nd dose)', dose: 0.2, unit: 'mg/kg', concentration: '3 mg/mL', max: 12 },
  amiodarone_cardiac: { name: 'Amiodarone (Cardiac)', dose: 5, unit: 'mg/kg', concentration: '50 mg/mL', max: 300 },
  lidocaine_cardiac: { name: 'Lidocaine (Cardiac)', dose: 1, unit: 'mg/kg', concentration: '10 mg/mL or 20 mg/mL', max: 100 },
  versed: { name: 'Versed (Midazolam)', dose: 0.1, unit: 'mg/kg', concentration: '5 mg/mL', max: 10 },
  ketamine: { name: 'Ketamine', dose: 2, unit: 'mg/kg', concentration: '100 mg/mL', note: 'IM: 4 mg/kg' },
  fentanyl: { name: 'Fentanyl', dose: 1, unit: 'mcg/kg', concentration: '50 mcg/mL', max: 100 }
};

export default function MedicationCalculator({ isOpen, onClose }) {
  const [activeTab, setActiveTab] = useState('drip');
  
  // Drip calculator state
  const [selectedMed, setSelectedMed] = useState('dopamine');
  const [concentration, setConcentration] = useState('');
  const [weight, setWeight] = useState('');
  const [desiredDose, setDesiredDose] = useState('');
  
  // Bolus calculator state
  const [selectedBolus, setSelectedBolus] = useState('epinephrine_cardiac');
  const [bolusWeight, setBolusWeight] = useState('');

  const calculateDripRate = () => {
    if (!concentration || !weight || !desiredDose) return null;
    
    const med = MEDICATIONS[selectedMed];
    const concMg = parseFloat(concentration);
    const weightKg = parseFloat(weight);
    const doseMcg = parseFloat(desiredDose);
    
    // Convert concentration to mcg/mL
    const concMcg = concMg * 1000;
    
    // Calculate mL/hr
    // (dose mcg/kg/min) × (weight kg) × (60 min/hr) / (concentration mcg/mL)
    const mlPerHr = (doseMcg * weightKg * 60) / concMcg;
    
    return {
      rate: mlPerHr.toFixed(1),
      concentration: `${concMg} ${med.unit} in ${med.volume} mL`,
      concPerMl: `${(concMcg / med.volume).toFixed(2)} mcg/mL`
    };
  };

  const calculateBolusDose = () => {
    if (!bolusWeight) return null;
    
    const med = WEIGHT_BASED_MEDS[selectedBolus];
    const weightKg = parseFloat(bolusWeight);
    
    let dose = med.dose * weightKg;
    
    // Apply min/max if defined
    if (med.min && dose < med.min) dose = med.min;
    if (med.max && dose > med.max) dose = med.max;
    
    return {
      dose: dose.toFixed(2),
      unit: med.unit.split('/')[0],
      note: med.note
    };
  };

  const dripResult = calculateDripRate();
  const bolusResult = calculateBolusDose();

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-2xl max-h-[90vh] overflow-y-auto !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Calculator className="w-6 h-6 text-blue-400" />
            Medication Calculator
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
          <TabsList className="grid w-full grid-cols-2 bg-slate-800">
            <TabsTrigger value="drip" className="data-[state=active]:bg-slate-700">
              <Droplets className="w-4 h-4 mr-2" />
              IV Drip Rates
            </TabsTrigger>
            <TabsTrigger value="bolus" className="data-[state=active]:bg-slate-700">
              <Activity className="w-4 h-4 mr-2" />
              Bolus Doses
            </TabsTrigger>
          </TabsList>

          {/* IV Drip Calculator */}
          <TabsContent value="drip" className="space-y-4 mt-4">
            <div className="bg-slate-800/50 rounded-lg p-4 space-y-4">
              <div className="space-y-2">
                <Label>Medication</Label>
                <Select value={selectedMed} onValueChange={setSelectedMed}>
                  <SelectTrigger className="bg-slate-700 border-slate-600">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    {Object.entries(MEDICATIONS).map(([key, med]) => (
                      <SelectItem key={key} value={key}>
                        {med.name} ({med.doseRange})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Concentration ({MEDICATIONS[selectedMed].unit})</Label>
                  <Select value={concentration} onValueChange={setConcentration}>
                    <SelectTrigger className="bg-slate-700 border-slate-600">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700">
                      {MEDICATIONS[selectedMed].concentrations.map(conc => (
                        <SelectItem key={conc} value={conc.toString()}>
                          {conc} {MEDICATIONS[selectedMed].unit} / {MEDICATIONS[selectedMed].volume} mL
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Patient Weight (kg)</Label>
                  <Input
                    type="number"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="70"
                    className="bg-slate-700 border-slate-600"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Desired Dose (mcg/kg/min)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={desiredDose}
                  onChange={(e) => setDesiredDose(e.target.value)}
                  placeholder="5"
                  className="bg-slate-700 border-slate-600"
                />
                <p className="text-xs text-slate-400">
                  Typical range: {MEDICATIONS[selectedMed].doseRange}
                </p>
              </div>

              {dripResult && (
                <div className="bg-gradient-to-br from-blue-600/20 to-cyan-600/20 border border-blue-500/30 rounded-lg p-4 space-y-2">
                  <h4 className="font-semibold text-blue-300">Calculated Rate:</h4>
                  <div className="text-3xl font-bold text-white">
                    {dripResult.rate} <span className="text-xl text-blue-300">mL/hr</span>
                  </div>
                  <div className="text-sm text-slate-300 space-y-1">
                    <p>Concentration: {dripResult.concentration}</p>
                    <p>({dripResult.concPerMl})</p>
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Bolus Dose Calculator */}
          <TabsContent value="bolus" className="space-y-4 mt-4">
            <div className="bg-slate-800/50 rounded-lg p-4 space-y-4">
              <div className="space-y-2">
                <Label>Medication</Label>
                <Select value={selectedBolus} onValueChange={setSelectedBolus}>
                  <SelectTrigger className="bg-slate-700 border-slate-600">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 max-h-[300px]">
                    {Object.entries(WEIGHT_BASED_MEDS).map(([key, med]) => (
                      <SelectItem key={key} value={key}>
                        {med.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-slate-400">
                  Dose: {WEIGHT_BASED_MEDS[selectedBolus].dose} {WEIGHT_BASED_MEDS[selectedBolus].unit}
                  {WEIGHT_BASED_MEDS[selectedBolus].max && ` (max: ${WEIGHT_BASED_MEDS[selectedBolus].max})`}
                </p>
              </div>

              <div className="space-y-2">
                <Label>Patient Weight (kg)</Label>
                <Input
                  type="number"
                  value={bolusWeight}
                  onChange={(e) => setBolusWeight(e.target.value)}
                  placeholder="70"
                  className="bg-slate-700 border-slate-600"
                />
              </div>

              {bolusResult && (
                <div className="bg-gradient-to-br from-emerald-600/20 to-teal-600/20 border border-emerald-500/30 rounded-lg p-4 space-y-2">
                  <h4 className="font-semibold text-emerald-300">Calculated Dose:</h4>
                  <div className="text-3xl font-bold text-white">
                    {bolusResult.dose} <span className="text-xl text-emerald-300">{bolusResult.unit}</span>
                  </div>
                  <div className="text-sm text-slate-300 space-y-1">
                    <p>Concentration: {WEIGHT_BASED_MEDS[selectedBolus].concentration}</p>
                    {bolusResult.note && <p className="text-amber-300">{bolusResult.note}</p>}
                  </div>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>

        <div className="bg-amber-900/20 border border-amber-600/30 rounded-lg p-3 mt-4">
          <p className="text-xs text-amber-200">
            <strong>⚠️ Clinical Tool:</strong> Always verify calculations and follow local protocols. This tool is for reference only.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}