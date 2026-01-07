import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calculator, Droplets, Syringe } from 'lucide-react';

export default function MedicationCalculator({ isOpen, onClose }) {
  const [activeTab, setActiveTab] = useState('drip');
  
  // Drip calculator state
  const [dripConcentration, setDripConcentration] = useState('');
  const [dripVolume, setDripVolume] = useState('250');
  const [weight, setWeight] = useState('');
  const [desiredDose, setDesiredDose] = useState('');
  const [dripSet, setDripSet] = useState('15');
  
  // Bolus calculator state (Need/Have)
  const [needDose, setNeedDose] = useState('');
  const [haveConcentration, setHaveConcentration] = useState('');

  const calculateDripRate = () => {
    if (!dripConcentration || !dripVolume || !weight || !desiredDose) return null;
    
    const concMg = parseFloat(dripConcentration);
    const volMl = parseFloat(dripVolume);
    const weightKg = parseFloat(weight);
    const doseMcg = parseFloat(desiredDose);
    const gttFactor = parseFloat(dripSet);
    
    // Convert concentration to mcg/mL
    const concMcg = concMg * 1000;
    const concPerMl = concMcg / volMl;
    
    // Calculate mL/hr
    // (dose mcg/kg/min) × (weight kg) × (60 min/hr) / (concentration mcg/mL)
    const mlPerHr = (doseMcg * weightKg * 60) / concPerMl;
    
    // Calculate gtts/min
    // (mL/hr × gtt factor) / 60 min
    const gttsPerMin = (mlPerHr * gttFactor) / 60;
    
    return {
      mlPerHr: mlPerHr.toFixed(1),
      gttsPerMin: gttsPerMin.toFixed(0),
      concentration: `${concMg} mg in ${volMl} mL`,
      concPerMl: concPerMl.toFixed(2)
    };
  };

  const calculateBolusDose = () => {
    if (!needDose || !haveConcentration) return null;
    
    const need = parseFloat(needDose);
    const have = parseFloat(haveConcentration);
    
    const volumeToGive = need / have;
    
    return {
      volume: volumeToGive.toFixed(2)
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
              IV Drip Calculator
            </TabsTrigger>
            <TabsTrigger value="bolus" className="data-[state=active]:bg-slate-700">
              <Syringe className="w-4 h-4 mr-2" />
              Need/Have Calculator
            </TabsTrigger>
          </TabsList>

          {/* IV Drip Calculator */}
          <TabsContent value="drip" className="space-y-4 mt-4">
            <div className="bg-slate-800/50 rounded-lg p-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Drug Concentration (mg)</Label>
                  <Input
                    type="number"
                    value={dripConcentration}
                    onChange={(e) => setDripConcentration(e.target.value)}
                    placeholder="400"
                    className="bg-slate-700 border-slate-600"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Bag Volume (mL)</Label>
                  <Input
                    type="number"
                    value={dripVolume}
                    onChange={(e) => setDripVolume(e.target.value)}
                    placeholder="250"
                    className="bg-slate-700 border-slate-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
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

                <div className="space-y-2">
                  <Label>Drip Set</Label>
                  <Select value={dripSet} onValueChange={setDripSet}>
                    <SelectTrigger className="bg-slate-700 border-slate-600">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700">
                      <SelectItem value="15">15 gtt/mL</SelectItem>
                      <SelectItem value="60">60 gtt/mL</SelectItem>
                    </SelectContent>
                  </Select>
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
              </div>

              {dripResult && (
                <div className="bg-gradient-to-br from-blue-600/20 to-cyan-600/20 border border-blue-500/30 rounded-lg p-4 space-y-3">
                  <h4 className="font-semibold text-blue-300">Calculated Rate:</h4>
                  <div className="space-y-2">
                    <div>
                      <div className="text-3xl font-bold text-white">
                        {dripResult.gttsPerMin} <span className="text-xl text-blue-300">gtts/min</span>
                      </div>
                      <p className="text-slate-400 text-sm mt-1">({dripResult.mlPerHr} mL/hr)</p>
                    </div>
                  </div>
                  <div className="text-sm text-slate-300 space-y-1 pt-2 border-t border-blue-500/20">
                    <p>Concentration: {dripResult.concentration}</p>
                    <p>{dripResult.concPerMl} mcg/mL</p>
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Need/Have Calculator */}
          <TabsContent value="bolus" className="space-y-4 mt-4">
            <div className="bg-slate-800/50 rounded-lg p-4 space-y-4">
              <div className="space-y-2">
                <Label>Dose Needed (mg or mcg)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={needDose}
                  onChange={(e) => setNeedDose(e.target.value)}
                  placeholder="0.5"
                  className="bg-slate-700 border-slate-600"
                />
                <p className="text-xs text-slate-400">Amount you need to give</p>
              </div>

              <div className="space-y-2">
                <Label>Concentration Available (mg/mL or mcg/mL)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={haveConcentration}
                  onChange={(e) => setHaveConcentration(e.target.value)}
                  placeholder="1"
                  className="bg-slate-700 border-slate-600"
                />
                <p className="text-xs text-slate-400">What you have on hand</p>
              </div>

              {bolusResult && (
                <div className="bg-gradient-to-br from-emerald-600/20 to-teal-600/20 border border-emerald-500/30 rounded-lg p-4 space-y-2">
                  <h4 className="font-semibold text-emerald-300">Volume to Administer:</h4>
                  <div className="text-3xl font-bold text-white">
                    {bolusResult.volume} <span className="text-xl text-emerald-300">mL</span>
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