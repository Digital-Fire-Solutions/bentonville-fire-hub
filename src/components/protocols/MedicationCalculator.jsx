import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calculator, Droplets, Syringe } from 'lucide-react';

export default function MedicationCalculator({ isOpen, onClose }) {
  const [activeTab, setActiveTab] = useState('bolus');
  
  // Drip calculator state
  const [dripConcentration, setDripConcentration] = useState('');
  const [dripConcentrationUnit, setDripConcentrationUnit] = useState('mg');
  const [dripVolume, setDripVolume] = useState('250');
  const [dripVolumeUnit, setDripVolumeUnit] = useState('mL');
  const [desiredDose, setDesiredDose] = useState('');
  const [desiredDoseUnit, setDesiredDoseUnit] = useState('mcg/min');
  const [dripSet, setDripSet] = useState('15');
  
  // Bolus calculator state (Need/Have)
  const [needDose, setNeedDose] = useState('');
  const [needDoseUnit, setNeedDoseUnit] = useState('mg');
  const [haveConcentration, setHaveConcentration] = useState('');
  const [haveConcentrationUnit, setHaveConcentrationUnit] = useState('mg');
  const [volumeOnHand, setVolumeOnHand] = useState('');
  const [volumeOnHandUnit, setVolumeOnHandUnit] = useState('mL');

  const calculateDripRate = () => {
    if (!dripConcentration || !dripVolume || !desiredDose) return null;
    
    const conc = parseFloat(dripConcentration);
    const vol = parseFloat(dripVolume);
    const dose = parseFloat(desiredDose);
    const gttFactor = parseFloat(dripSet);
    
    // Convert concentration to mcg
    let concMcg = conc;
    if (dripConcentrationUnit === 'mg') concMcg = conc * 1000;
    else if (dripConcentrationUnit === 'g') concMcg = conc * 1000000;
    
    // Convert volume to mL
    let volMl = vol;
    if (dripVolumeUnit === 'L') volMl = vol * 1000;
    
    // Convert dose to mcg/min
    let doseMcgMin = dose;
    if (desiredDoseUnit === 'mg/min') doseMcgMin = dose * 1000;
    else if (desiredDoseUnit === 'g/min') doseMcgMin = dose * 1000000;
    else if (desiredDoseUnit === 'mcg/hr') doseMcgMin = dose / 60;
    else if (desiredDoseUnit === 'mg/hr') doseMcgMin = (dose * 1000) / 60;
    
    const concPerMl = concMcg / volMl;
    
    // Calculate mL/hr: (dose mcg/min × 60 min/hr) / (concentration mcg/mL)
    const mlPerHr = (doseMcgMin * 60) / concPerMl;
    
    // Calculate gtts/min
    const gttsPerMin = (mlPerHr * gttFactor) / 60;
    
    // Calculate gtts/sec
    const gttsPerSec = gttsPerMin / 60;
    
    return {
      mlPerHr: mlPerHr.toFixed(1),
      gttsPerMin: gttsPerMin.toFixed(0),
      gttsPerSec: gttsPerSec.toFixed(1),
      concentration: `${conc} ${dripConcentrationUnit} in ${vol} ${dripVolumeUnit}`,
      concPerMl: concPerMl.toFixed(2)
    };
  };

  const calculateBolusDose = () => {
    if (!needDose || !haveConcentration || !volumeOnHand) return null;
    
    // Convert need to same base unit as have
    let needAmount = parseFloat(needDose);
    const haveAmount = parseFloat(haveConcentration);
    
    if (needDoseUnit === 'mg' && haveConcentrationUnit === 'mcg') needAmount = needAmount * 1000;
    else if (needDoseUnit === 'mcg' && haveConcentrationUnit === 'mg') needAmount = needAmount / 1000;
    else if (needDoseUnit === 'g' && haveConcentrationUnit === 'mg') needAmount = needAmount * 1000;
    else if (needDoseUnit === 'g' && haveConcentrationUnit === 'mcg') needAmount = needAmount * 1000000;
    else if (needDoseUnit === 'mg' && haveConcentrationUnit === 'g') needAmount = needAmount / 1000;
    else if (needDoseUnit === 'mcg' && haveConcentrationUnit === 'g') needAmount = needAmount / 1000000;
    
    const volOnHand = parseFloat(volumeOnHand);
    
    // Volume to give = (need / have) × volume on hand
    const volumeToGive = (needAmount / haveAmount) * volOnHand;
    
    return {
      volume: volumeToGive.toFixed(2)
    };
  };

  const dripResult = calculateDripRate();
  const bolusResult = calculateBolusDose();

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Calculator className="w-6 h-6 text-blue-400" />
            Medication Calculator
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
          <TabsList className="grid w-full grid-cols-2 bg-slate-800">
            <TabsTrigger value="bolus" className="data-[state=active]:bg-slate-700">
              <Syringe className="w-4 h-4 mr-2" />
              Bolus Calculator
            </TabsTrigger>
            <TabsTrigger value="drip" className="data-[state=active]:bg-slate-700">
              <Droplets className="w-4 h-4 mr-2" />
              IV Drip Calculator
            </TabsTrigger>
          </TabsList>

          {/* IV Drip Calculator */}
          <TabsContent value="drip" className="space-y-4 mt-4">
            <div className="bg-slate-800/50 rounded-lg p-4 space-y-4">
              <div className="space-y-2">
                <Label>Drug Concentration</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    value={dripConcentration}
                    onChange={(e) => setDripConcentration(e.target.value)}
                    placeholder="400"
                    className="bg-slate-700 border-slate-600"
                  />
                  <Select value={dripConcentrationUnit} onValueChange={setDripConcentrationUnit}>
                    <SelectTrigger className="bg-slate-700 border-slate-600">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value="mcg" className="text-white">mcg</SelectItem>
                      <SelectItem value="mg" className="text-white">mg</SelectItem>
                      <SelectItem value="g" className="text-white">g</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Bag Volume</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    value={dripVolume}
                    onChange={(e) => setDripVolume(e.target.value)}
                    placeholder="250"
                    className="bg-slate-700 border-slate-600"
                  />
                  <Select value={dripVolumeUnit} onValueChange={setDripVolumeUnit}>
                    <SelectTrigger className="bg-slate-700 border-slate-600">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value="mL" className="text-white">mL</SelectItem>
                      <SelectItem value="L" className="text-white">L</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Drip Set</Label>
                <Select value={dripSet} onValueChange={setDripSet}>
                  <SelectTrigger className="bg-slate-700 border-slate-600">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="15" className="text-white">15 gtt/mL</SelectItem>
                    <SelectItem value="60" className="text-white">60 gtt/mL</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Desired Dose</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    step="0.1"
                    value={desiredDose}
                    onChange={(e) => setDesiredDose(e.target.value)}
                    placeholder="5"
                    className="bg-slate-700 border-slate-600"
                  />
                  <Select value={desiredDoseUnit} onValueChange={setDesiredDoseUnit}>
                    <SelectTrigger className="bg-slate-700 border-slate-600">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value="mcg/min" className="text-white">mcg/min</SelectItem>
                      <SelectItem value="mg/min" className="text-white">mg/min</SelectItem>
                      <SelectItem value="g/min" className="text-white">g/min</SelectItem>
                      <SelectItem value="mcg/hr" className="text-white">mcg/hr</SelectItem>
                      <SelectItem value="mg/hr" className="text-white">mg/hr</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {dripResult && (
                <div className="bg-gradient-to-br from-blue-600/20 to-cyan-600/20 border border-blue-500/30 rounded-lg p-4 space-y-3">
                  <h4 className="font-semibold text-blue-300">Calculated Rate:</h4>
                  <div className="space-y-2">
                    <div>
                      <div className="text-3xl font-bold text-white">
                        {dripResult.gttsPerMin} <span className="text-xl text-blue-300">gtts/min</span>
                      </div>
                      <p className="text-slate-400 text-sm mt-1">
                        {dripResult.gttsPerSec} gtts/sec • {dripResult.mlPerHr} mL/hr
                      </p>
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

          {/* Bolus Calculator */}
          <TabsContent value="bolus" className="space-y-4 mt-4">
            <div className="bg-slate-800/50 rounded-lg p-4 space-y-4">
              <div className="space-y-2">
                <Label>Dose Needed</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    value={needDose}
                    onChange={(e) => setNeedDose(e.target.value)}
                    placeholder="0.5"
                    className="bg-slate-700 border-slate-600"
                  />
                  <Select value={needDoseUnit} onValueChange={setNeedDoseUnit}>
                    <SelectTrigger className="bg-slate-700 border-slate-600">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value="mcg" className="text-white">mcg</SelectItem>
                      <SelectItem value="mg" className="text-white">mg</SelectItem>
                      <SelectItem value="g" className="text-white">g</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Amount Available</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    value={haveConcentration}
                    onChange={(e) => setHaveConcentration(e.target.value)}
                    placeholder="10"
                    className="bg-slate-700 border-slate-600"
                  />
                  <Select value={haveConcentrationUnit} onValueChange={setHaveConcentrationUnit}>
                    <SelectTrigger className="bg-slate-700 border-slate-600">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value="mcg" className="text-white">mcg</SelectItem>
                      <SelectItem value="mg" className="text-white">mg</SelectItem>
                      <SelectItem value="g" className="text-white">g</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Volume On Hand</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    step="0.1"
                    value={volumeOnHand}
                    onChange={(e) => setVolumeOnHand(e.target.value)}
                    placeholder="10"
                    className="bg-slate-700 border-slate-600"
                  />
                  <Select value={volumeOnHandUnit} onValueChange={setVolumeOnHandUnit}>
                    <SelectTrigger className="bg-slate-700 border-slate-600">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value="mL" className="text-white">mL</SelectItem>
                      <SelectItem value="L" className="text-white">L</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {bolusResult && (
                <div className="bg-gradient-to-br from-emerald-600/20 to-teal-600/20 border border-emerald-500/30 rounded-lg p-4 space-y-2">
                  <h4 className="font-semibold text-emerald-300">Volume to Administer:</h4>
                  <div className="text-3xl font-bold text-white">
                    {bolusResult.volume} <span className="text-xl text-emerald-300">{volumeOnHandUnit}</span>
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