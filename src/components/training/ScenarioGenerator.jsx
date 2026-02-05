import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Sparkles, FileText, Download, Edit2, Save, X, Loader2, BookOpen, Share2, History } from 'lucide-react';
import GlassCard from '../ui/GlassCard';
import { toast } from 'sonner';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import ScenarioHistory from './ScenarioHistory';
import ShareScenarioModal from './ShareScenarioModal';

export default function ScenarioGenerator({ isOpen, onClose }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [scenarioType, setScenarioType] = useState('ems');
  const [details, setDetails] = useState({
    difficulty: 'moderate',
    location: '',
    specificRequests: '',
    ageRange: '',
    complications: ''
  });
  const [generatedScenario, setGeneratedScenario] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedScenario, setEditedScenario] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [activeTab, setActiveTab] = useState('generator');
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const user = await base44.auth.me();
        setCurrentUser(user);
      } catch (error) {
        console.error('Failed to fetch user:', error);
      }
    };
    fetchUser();
  }, []);

  const saveScenarioMutation = useMutation({
    mutationFn: async () => {
      const scenario = isEditing ? editedScenario : generatedScenario;
      const title = scenarioType === 'ems' 
        ? scenario.sceneOverview?.slice(0, 60) 
        : scenarioType === 'fire' 
        ? scenario.dispatch?.slice(0, 60)
        : scenario.dispatch?.slice(0, 60);

      return await base44.entities.ScenarioRecord.create({
        scenario_type: scenarioType,
        scenario_data: scenario,
        title: title || 'Training Scenario',
        shared_type: 'personal',
        shared_with: [],
        owner_email: currentUser.email,
        owner_name: currentUser.full_name
      });
    },
    onSuccess: () => {
      toast.success('Scenario saved!');
      queryClient.invalidateQueries(['scenario-records']);
    }
  });

  const resetForm = () => {
    setDetails({
      difficulty: 'moderate',
      location: '',
      specificRequests: '',
      ageRange: '',
      complications: ''
    });
    setGeneratedScenario(null);
    setIsEditing(false);
    setEditedScenario(null);
    setShowDeleteConfirm(false);
  };

  const handleDelete = () => {
    resetForm();
    toast.success('Scenario deleted');
  };

  const handleOpenScenario = (record) => {
    setGeneratedScenario(record.scenario_data);
    setEditedScenario(record.scenario_data);
    setScenarioType(record.scenario_type);
    setActiveTab('generator');
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const response = await base44.functions.invoke('generateScenario', {
        scenarioType,
        details
      });
      setGeneratedScenario(response.data);
      setEditedScenario(response.data);
      toast.success('Scenario generated successfully!');
    } catch (error) {
      console.error('Error generating scenario:', error);
      toast.error('Failed to generate scenario');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      const scenarioData = isEditing ? editedScenario : generatedScenario;
      const response = await base44.functions.invoke('exportScenarioPDF', {
        scenario: scenarioData,
        scenarioType
      });
      
      // Download PDF - response.data is already the binary data
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${scenarioType}_scenario_${Date.now()}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
      
      toast.success('PDF exported successfully!');
    } catch (error) {
      console.error('Error exporting PDF:', error);
      toast.error('Failed to export PDF');
    } finally {
      setIsExporting(false);
    }
  };

  const ScenarioDisplay = ({ scenario }) => {
    if (scenarioType === 'ems') {
      return (
        <div className="space-y-6">
          {/* Scene Overview */}
          <div className="bg-gradient-to-r from-red-500/10 to-pink-500/10 border border-red-500/30 rounded-xl p-4">
            <h3 className="text-red-400 font-bold text-lg mb-2 flex items-center gap-2">
              🚑 Scene Overview
            </h3>
            <p className="text-white">{scenario.sceneOverview}</p>
          </div>

          {/* Patient Information */}
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
            <h3 className="text-blue-400 font-bold text-lg mb-3">Patient Information</h3>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div><span className="text-slate-400">Age:</span> <span className="text-white ml-2">{scenario.patient.age}</span></div>
              <div><span className="text-slate-400">Gender:</span> <span className="text-white ml-2">{scenario.patient.gender}</span></div>
              <div><span className="text-slate-400">Weight:</span> <span className="text-white ml-2">{scenario.patient.weight}</span></div>
              <div><span className="text-slate-400">Chief Complaint:</span> <span className="text-white ml-2">{scenario.patient.chiefComplaint}</span></div>
            </div>
          </div>

          {/* SAMPLE History */}
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
            <h3 className="text-green-400 font-bold text-lg mb-3">SAMPLE History</h3>
            <div className="space-y-2 text-sm">
              <div><span className="text-slate-400 font-semibold">S - Symptoms:</span> <span className="text-white ml-2">{scenario.sample.symptoms}</span></div>
              <div><span className="text-slate-400 font-semibold">A - Allergies:</span> <span className="text-white ml-2">{scenario.sample.allergies}</span></div>
              <div><span className="text-slate-400 font-semibold">M - Medications:</span> <span className="text-white ml-2">{scenario.sample.medications}</span></div>
              <div><span className="text-slate-400 font-semibold">P - Past Medical History:</span> <span className="text-white ml-2">{scenario.sample.pastHistory}</span></div>
              <div><span className="text-slate-400 font-semibold">L - Last Oral Intake:</span> <span className="text-white ml-2">{scenario.sample.lastOralIntake}</span></div>
              <div><span className="text-slate-400 font-semibold">E - Events Leading:</span> <span className="text-white ml-2">{scenario.sample.events}</span></div>
            </div>
          </div>

          {/* OPQRST */}
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
            <h3 className="text-yellow-400 font-bold text-lg mb-3">OPQRST Assessment</h3>
            <div className="space-y-2 text-sm">
              <div><span className="text-slate-400 font-semibold">O - Onset:</span> <span className="text-white ml-2">{scenario.opqrst.onset}</span></div>
              <div><span className="text-slate-400 font-semibold">P - Provocation:</span> <span className="text-white ml-2">{scenario.opqrst.provocation}</span></div>
              <div><span className="text-slate-400 font-semibold">Q - Quality:</span> <span className="text-white ml-2">{scenario.opqrst.quality}</span></div>
              <div><span className="text-slate-400 font-semibold">R - Region/Radiation:</span> <span className="text-white ml-2">{scenario.opqrst.region}</span></div>
              <div><span className="text-slate-400 font-semibold">S - Severity:</span> <span className="text-white ml-2">{scenario.opqrst.severity}</span></div>
              <div><span className="text-slate-400 font-semibold">T - Time:</span> <span className="text-white ml-2">{scenario.opqrst.time}</span></div>
            </div>
          </div>

          {/* Vital Signs */}
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
            <h3 className="text-cyan-400 font-bold text-lg mb-3">Initial Vital Signs</h3>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div><span className="text-slate-400">BP:</span> <span className="text-white ml-2">{scenario.vitals.bloodPressure}</span></div>
              <div><span className="text-slate-400">Heart Rate:</span> <span className="text-white ml-2">{scenario.vitals.heartRate}</span></div>
              <div><span className="text-slate-400">Respiratory Rate:</span> <span className="text-white ml-2">{scenario.vitals.respiratoryRate}</span></div>
              <div><span className="text-slate-400">SpO2:</span> <span className="text-white ml-2">{scenario.vitals.spo2}</span></div>
              <div><span className="text-slate-400">Temperature:</span> <span className="text-white ml-2">{scenario.vitals.temperature}</span></div>
              <div><span className="text-slate-400">Blood Glucose:</span> <span className="text-white ml-2">{scenario.vitals.bloodGlucose}</span></div>
            </div>
          </div>

          {/* Treatment Outcomes */}
          <div className="space-y-3">
            <h3 className="text-purple-400 font-bold text-lg">Treatment Pathways & Outcomes</h3>
            {scenario.outcomes.map((outcome, idx) => (
              <div key={idx} className="bg-slate-800/50 rounded-xl p-4 border border-purple-500/30">
                <h4 className="text-purple-300 font-semibold mb-2">{outcome.pathway}</h4>
                <p className="text-sm text-slate-300 mb-2">{outcome.actions}</p>
                <p className="text-sm text-white"><span className="text-slate-400">Result:</span> {outcome.result}</p>
              </div>
            ))}
          </div>
        </div>
      );
    } else if (scenarioType === 'fire') {
      return (
        <div className="space-y-6">
          {/* Scene Image */}
          {scenario.buildingImage && (
            <div className="rounded-xl overflow-hidden border border-orange-500/30">
              <img src={scenario.buildingImage} alt="Scene" className="w-full h-64 object-cover" />
            </div>
          )}

          {/* Initial Dispatch */}
          <div className="bg-gradient-to-r from-orange-500/10 to-red-500/10 border border-orange-500/30 rounded-xl p-4">
            <h3 className="text-orange-400 font-bold text-lg mb-2 flex items-center gap-2">
              🔥 Initial Dispatch
            </h3>
            <p className="text-white">{scenario.dispatch}</p>
          </div>

          {/* The Story */}
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
            <h3 className="text-red-400 font-bold text-lg mb-3">Scenario Story</h3>
            <div className="text-white space-y-3 leading-relaxed">
              {scenario.story?.split('\n\n').map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              )) || <p>{scenario.story}</p>}
            </div>
          </div>

          {/* Conditions */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
              <h4 className="text-blue-400 font-semibold mb-2">Weather Conditions</h4>
              <p className="text-sm text-slate-300">{scenario.weather}</p>
            </div>
            <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
              <h4 className="text-green-400 font-semibold mb-2">Building Details</h4>
              <p className="text-sm text-slate-300">{scenario.buildingDetails}</p>
            </div>
          </div>

          {/* Victims */}
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
            <h3 className="text-yellow-400 font-bold text-lg mb-3">Victims</h3>
            <div className="space-y-2">
              {scenario.victims.map((victim, idx) => (
                <div key={idx} className="text-sm text-slate-300">
                  • {victim}
                </div>
              ))}
            </div>
          </div>

          {/* Changing Conditions */}
          <div className="bg-slate-800/50 rounded-xl p-4 border border-red-500/30">
            <h3 className="text-red-400 font-bold text-lg mb-3">Evolving Conditions</h3>
            <div className="space-y-2">
              {scenario.changingConditions.map((condition, idx) => (
                <div key={idx} className="text-sm text-slate-300">
                  <span className="text-red-400 font-semibold">{condition.time}:</span> {condition.event}
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    } else if (scenarioType === 'rescue') {
      return (
        <div className="space-y-6">
          {/* Scene Image */}
          {scenario.sceneImage && (
            <div className="rounded-xl overflow-hidden border border-cyan-500/30">
              <img src={scenario.sceneImage} alt="Rescue Scene" className="w-full h-64 object-cover" />
            </div>
          )}

          {/* Initial Dispatch */}
          <div className="bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-500/30 rounded-xl p-4">
            <h3 className="text-cyan-400 font-bold text-lg mb-2 flex items-center gap-2">
              🚁 Rescue Dispatch
            </h3>
            <p className="text-white">{scenario.dispatch}</p>
          </div>

          {/* Rescue Type */}
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
            <h3 className="text-yellow-400 font-bold text-lg mb-2">Rescue Type: {scenario.rescueType}</h3>
            <p className="text-slate-300">{scenario.typeDescription}</p>
          </div>

          {/* The Story */}
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
            <h3 className="text-blue-400 font-bold text-lg mb-3">Scenario Story</h3>
            <div className="text-white space-y-3 leading-relaxed">
              {scenario.story?.split('\n\n').map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              )) || <p>{scenario.story}</p>}
            </div>
          </div>

          {/* Conditions */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
              <h4 className="text-blue-400 font-semibold mb-2">Weather/Environment</h4>
              <p className="text-sm text-slate-300">{scenario.environment}</p>
            </div>
            <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
              <h4 className="text-green-400 font-semibold mb-2">Hazards Present</h4>
              <div className="space-y-1">
                {scenario.hazards.map((hazard, idx) => (
                  <div key={idx} className="text-sm text-slate-300">• {hazard}</div>
                ))}
              </div>
            </div>
          </div>

          {/* Victims/Patients */}
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
            <h3 className="text-yellow-400 font-bold text-lg mb-3">Victims/Patients</h3>
            <div className="space-y-2">
              {scenario.victims.map((victim, idx) => (
                <div key={idx} className="text-sm text-slate-300">
                  • {victim}
                </div>
              ))}
            </div>
          </div>

          {/* Evolving Conditions */}
          <div className="bg-slate-800/50 rounded-xl p-4 border border-cyan-500/30">
            <h3 className="text-cyan-400 font-bold text-lg mb-3">Evolving Situation</h3>
            <div className="space-y-2">
              {scenario.evolvingConditions.map((condition, idx) => (
                <div key={idx} className="text-sm text-slate-300">
                  <span className="text-cyan-400 font-semibold">{condition.time}:</span> {condition.event}
                </div>
              ))}
            </div>
          </div>

          {/* Equipment & Resources */}
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
            <h3 className="text-purple-400 font-bold text-lg mb-3">Required Resources</h3>
            <div className="space-y-1">
              {scenario.resources.map((resource, idx) => (
                <div key={idx} className="text-sm text-slate-300">• {resource}</div>
              ))}
            </div>
          </div>
        </div>
      );
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-5xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <BookOpen className="w-6 h-6 text-blue-400" />
              Training Scenarios
            </DialogTitle>
          </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-slate-800/50">
            <TabsTrigger value="generator" className="data-[state=active]:bg-blue-600">
              <Sparkles className="w-4 h-4 mr-2" />
              Generator
            </TabsTrigger>
            <TabsTrigger value="history" className="data-[state=active]:bg-blue-600">
              <History className="w-4 h-4 mr-2" />
              History
            </TabsTrigger>
          </TabsList>

          <TabsContent value="generator" className="mt-4">{/* Original generator content */}

        <div className="space-y-6">
          {!generatedScenario ? (
            <>
              {/* Scenario Type Selection */}
              <div>
                <Label className="text-slate-300 mb-2 block">Scenario Type</Label>
                <div className="grid grid-cols-3 gap-3">
                  <button
                    onClick={() => setScenarioType('ems')}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      scenarioType === 'ems'
                        ? 'bg-red-500/20 border-red-500 shadow-lg shadow-red-500/20'
                        : 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-2xl mb-2">🚑</div>
                    <div className="font-semibold">EMS</div>
                    <div className="text-xs text-slate-400 hidden sm:block">Medical Emergency</div>
                  </button>
                  <button
                    onClick={() => setScenarioType('fire')}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      scenarioType === 'fire'
                        ? 'bg-orange-500/20 border-orange-500 shadow-lg shadow-orange-500/20'
                        : 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-2xl mb-2">🔥</div>
                    <div className="font-semibold">Fire</div>
                    <div className="text-xs text-slate-400 hidden sm:block">Structure/Wildland</div>
                  </button>
                  <button
                    onClick={() => setScenarioType('rescue')}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      scenarioType === 'rescue'
                        ? 'bg-cyan-500/20 border-cyan-500 shadow-lg shadow-cyan-500/20'
                        : 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-2xl mb-2">🚁</div>
                    <div className="font-semibold">Rescue</div>
                    <div className="text-xs text-slate-400 hidden sm:block">Technical/Swift Water</div>
                  </button>
                </div>
              </div>

              {/* Details Form */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-slate-300 mb-2 block">Difficulty Level</Label>
                  <Select value={details.difficulty} onValueChange={(val) => setDetails({ ...details, difficulty: val })}>
                    <SelectTrigger className="bg-slate-800 border-slate-700">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value="basic" className="text-white">Basic</SelectItem>
                      <SelectItem value="moderate" className="text-white">Moderate</SelectItem>
                      <SelectItem value="advanced" className="text-white">Advanced</SelectItem>
                      <SelectItem value="expert" className="text-white">Expert</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-slate-300 mb-2 block">Location Setting</Label>
                  <Input
                    value={details.location}
                    onChange={(e) => setDetails({ ...details, location: e.target.value })}
                    placeholder="e.g., Rural highway, Downtown building"
                    className="bg-slate-800 border-slate-700"
                  />
                </div>
                {scenarioType === 'ems' && (
                  <>
                    <div>
                      <Label className="text-slate-300 mb-2 block">Age Range</Label>
                      <Input
                        value={details.ageRange}
                        onChange={(e) => setDetails({ ...details, ageRange: e.target.value })}
                        placeholder="e.g., Pediatric, Adult, Geriatric"
                        className="bg-slate-800 border-slate-700"
                      />
                    </div>
                    <div>
                      <Label className="text-slate-300 mb-2 block">Complications</Label>
                      <Input
                        value={details.complications}
                        onChange={(e) => setDetails({ ...details, complications: e.target.value })}
                        placeholder="e.g., Trauma, Cardiac, Respiratory"
                        className="bg-slate-800 border-slate-700"
                      />
                    </div>
                  </>
                )}
              </div>

              <div>
                <Label className="text-slate-300 mb-2 block">Additional Details or Requests</Label>
                <Textarea
                  value={details.specificRequests}
                  onChange={(e) => setDetails({ ...details, specificRequests: e.target.value })}
                  placeholder="Any specific elements you want included in the scenario..."
                  className="bg-slate-800 border-slate-700 h-24"
                />
              </div>

              <Button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 py-6 text-lg font-semibold"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Generating Scenario...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 mr-2" />
                    Generate Scenario
                  </>
                )}
              </Button>
            </>
          ) : (
            <>
              {/* Action Buttons */}
              <div className="flex gap-2 justify-between flex-wrap">
                <div className="flex gap-2">
                  <Button
                    onClick={handleExportPDF}
                    disabled={isExporting}
                    size="sm"
                    className="bg-green-600 hover:bg-green-700 disabled:opacity-50"
                  >
                    {isExporting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Download className="w-4 h-4 mr-1.5" />}
                    PDF
                  </Button>
                  <Button
                    onClick={() => setIsEditing(!isEditing)}
                    size="sm"
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {isEditing ? <Save className="w-4 h-4 mr-1.5" /> : <Edit2 className="w-4 h-4 mr-1.5" />}
                    {isEditing ? 'Save' : 'Edit'}
                  </Button>
                  <Button
                    onClick={() => saveScenarioMutation.mutate()}
                    disabled={saveScenarioMutation.isPending}
                    size="sm"
                    className="bg-purple-600 hover:bg-purple-700"
                  >
                    <Save className="w-4 h-4 mr-1.5" />
                    Save
                  </Button>
                  <Button
                    onClick={() => setShowShareModal(true)}
                    size="sm"
                    className="bg-cyan-600 hover:bg-cyan-700"
                  >
                    <Share2 className="w-4 h-4 mr-1.5" />
                    Share
                  </Button>
                </div>
                <Button
                  onClick={() => setShowDeleteConfirm(true)}
                  size="sm"
                  variant="outline"
                  className="border-red-600 text-red-400 hover:bg-red-600/20 hover:border-red-500"
                >
                  <X className="w-4 h-4 mr-1.5" />
                  Delete
                </Button>
              </div>

              {/* Scenario Content */}
              {isEditing ? (
                <div className="space-y-4">
                  {scenarioType === 'ems' && editedScenario && (
                    <>
                      <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
                        <Label className="text-white mb-2 block">Scene Overview</Label>
                        <Textarea
                          value={editedScenario.sceneOverview || ''}
                          onChange={(e) => setEditedScenario({...editedScenario, sceneOverview: e.target.value})}
                          className="bg-slate-900 border-slate-700 text-white"
                        />
                      </div>
                      <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
                        <Label className="text-white mb-2 block">Patient Age</Label>
                        <Input value={editedScenario.patient?.age || ''} onChange={(e) => setEditedScenario({...editedScenario, patient: {...editedScenario.patient, age: e.target.value}})} className="bg-slate-900 border-slate-700 text-white" />
                      </div>
                      <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
                        <Label className="text-white mb-2 block">Chief Complaint</Label>
                        <Input value={editedScenario.patient?.chiefComplaint || ''} onChange={(e) => setEditedScenario({...editedScenario, patient: {...editedScenario.patient, chiefComplaint: e.target.value}})} className="bg-slate-900 border-slate-700 text-white" />
                      </div>
                    </>
                  )}
                  {scenarioType === 'fire' && editedScenario && (
                    <>
                      <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
                        <Label className="text-white mb-2 block">Initial Dispatch</Label>
                        <Textarea value={editedScenario.dispatch || ''} onChange={(e) => setEditedScenario({...editedScenario, dispatch: e.target.value})} className="bg-slate-900 border-slate-700 text-white" />
                      </div>
                      <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
                        <Label className="text-white mb-2 block">Story</Label>
                        <Textarea value={editedScenario.story || ''} onChange={(e) => setEditedScenario({...editedScenario, story: e.target.value})} className="bg-slate-900 border-slate-700 text-white h-32" />
                      </div>
                    </>
                  )}
                  {scenarioType === 'rescue' && editedScenario && (
                    <>
                      <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
                        <Label className="text-white mb-2 block">Dispatch</Label>
                        <Textarea value={editedScenario.dispatch || ''} onChange={(e) => setEditedScenario({...editedScenario, dispatch: e.target.value})} className="bg-slate-900 border-slate-700 text-white" />
                      </div>
                      <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
                        <Label className="text-white mb-2 block">Story</Label>
                        <Textarea value={editedScenario.story || ''} onChange={(e) => setEditedScenario({...editedScenario, story: e.target.value})} className="bg-slate-900 border-slate-700 text-white h-32" />
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <ScenarioDisplay scenario={generatedScenario} />
              )}
            </>
          )}
        </div>
          </TabsContent>

          <TabsContent value="history" className="mt-4">
            <ScenarioHistory currentUser={currentUser} onOpenScenario={handleOpenScenario} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>

    {/* Delete Confirmation Dialog */}
    <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-md !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
        <DialogHeader>
          <DialogTitle className="text-white">Delete Scenario?</DialogTitle>
        </DialogHeader>
        <p className="text-slate-300 text-sm">Are you sure you want to delete this scenario? This action cannot be undone.</p>
        <div className="flex gap-3 justify-end mt-4">
          <Button onClick={() => setShowDeleteConfirm(false)} variant="outline" className="border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800">
            Cancel
          </Button>
          <Button onClick={handleDelete} className="bg-red-600 hover:bg-red-700 text-white">
            Delete
          </Button>
        </div>
      </DialogContent>
    </Dialog>

    <ShareScenarioModal 
      isOpen={showShareModal}
      onClose={() => setShowShareModal(false)}
      scenario={isEditing ? editedScenario : generatedScenario}
      scenarioType={scenarioType}
      currentUser={currentUser}
    />
    </>
  );
}