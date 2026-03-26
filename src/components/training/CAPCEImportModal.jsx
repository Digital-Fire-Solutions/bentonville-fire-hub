import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Button } from '../ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Loader2, AlertCircle, CheckCircle, X } from 'lucide-react';
import { toast } from 'sonner';
import { useCEUCategories } from './useCEUCategories';

export default function CAPCEImportModal({ isOpen, onClose, currentUser, categories, existingRecords }) {
  const [nremtNumber, setNremtNumber] = useState(currentUser?.national_registry_number || '');
  const [capceCredits, setCapceCredits] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [subTypeMappings, setSubTypeMappings] = useState({});
  const queryClient = useQueryClient();
  const { getSubTypes } = useCEUCategories();

  // CAPCE imports are always EMS
  const emsSubTypes = getSubTypes('EMS');

  const fetchCAPCEMutation = useMutation({
    mutationFn: async () => {
      setLoading(true);
      setError('');
      try {
        const response = await base44.functions.invoke('fetchCAPCECredits', { nremtNumber });
        
        // Filter out already imported credits
        const newCredits = response.data.credits.filter(
          credit => !existingRecords.some(
            r => r.is_capce_verified && r.capce_course_id === credit.id
          )
        );

        if (newCredits.length === 0) {
          setError('No new CAPCE credits found. All your credits have already been imported.');
          setCapceCredits([]);
          return;
        }

        setCapceCredits(newCredits);
        
        // Initialize EMS subcategory mappings
        const initialMappings = {};
        newCredits.forEach(credit => {
          initialMappings[credit.id] = '';
        });
        setSubTypeMappings(initialMappings);
      } catch (err) {
        setError(err.message || 'Failed to fetch CAPCE credits. Verify NREMT number.');
        setCapceCredits(null);
      } finally {
        setLoading(false);
      }
    }
  });

  const importCREDITSmutation = useMutation({
    mutationFn: async (creditsToImport) => {
      const promises = creditsToImport.map(credit => {
        const selectedSubType = subTypeMappings[credit.id];
        return base44.entities.CEURecord.create({
          user_email: currentUser.email,
          user_name: currentUser.full_name,
          training_title: credit.course_name,
          provider_name: credit.provider || 'CAPCE',
          training_type: 'EMS',
          training_sub_type: selectedSubType || '',
          ceu_hours: parseFloat(credit.hours),
          completion_date: credit.completion_date,
          is_capce_verified: true,
          capce_course_id: credit.id,
          notes: `Imported from CAPCE | Provider: ${credit.provider || 'N/A'}`
        });
      });
      return Promise.all(promises);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['ceu-records']);
      toast.success('CAPCE credits imported successfully');
      setNremtNumber('');
      setCapceCredits(null);
      setSubTypeMappings({});
      setError('');
      onClose();
    },
    onError: (err) => {
      toast.error('Failed to import credits: ' + err.message);
    }
  });

  const handleImport = () => {
    if (!capceCredits || capceCredits.length === 0) return;
    importCREDITSmutation.mutate(capceCredits);
  };

  const handleSubTypeChange = (creditId, newSubType) => {
    setSubTypeMappings({ ...subTypeMappings, [creditId]: newSubType });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
        <DialogHeader>
          <DialogTitle>Import CAPCE Credits</DialogTitle>
        </DialogHeader>

        {!capceCredits ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-300">Your NREMT number will be used to fetch your CAPCE-accredited training credits.</p>
            
            <div>
              <Label>NREMT Number</Label>
              <Input
                value={nremtNumber}
                onChange={(e) => setNremtNumber(e.target.value.toUpperCase())}
                placeholder="e.g., A-1234567"
                className="bg-slate-800 border-slate-700 text-white mt-2"
              />
              {currentUser?.national_registry_number && (
                <p className="text-xs text-slate-500 mt-1">Using your documented National Registry number</p>
              )}
            </div>

            {error && (
              <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/30 rounded-lg p-3">
                <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-300">{error}</p>
              </div>
            )}

            <Button
              onClick={() => fetchCAPCEMutation.mutate()}
              disabled={!nremtNumber.trim() || loading}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Fetching...
                </>
              ) : (
                'Fetch CAPCE Credits'
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-white">Found {capceCredits.length} new credit(s)</h3>
              <button
                onClick={() => { setCapceCredits(null); setSubTypeMappings({}); }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 max-h-96 overflow-y-auto">
              {capceCredits.map((credit) => (
                <div key={credit.id} className="bg-slate-800/50 p-4 rounded-lg border border-slate-700/50">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <p className="font-medium text-white text-sm">{credit.course_name}</p>
                      <p className="text-xs text-slate-400 mt-1">Provider: {credit.provider || 'N/A'}</p>
                      <p className="text-xs text-slate-400">Completed: {new Date(credit.completion_date).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right ml-2">
                      <span className="text-emerald-400 font-bold text-lg">{credit.hours}h</span>
                      <div className="flex items-center gap-1 mt-1 justify-end">
                        <CheckCircle className="w-3 h-3 text-emerald-400" />
                        <span className="text-xs text-emerald-300 font-semibold">EMS</span>
                      </div>
                    </div>
                  </div>

                  {emsSubTypes.length > 0 && (
                    <div>
                      <Label className="text-xs text-slate-400">EMS Sub-category (optional)</Label>
                      <Select value={subTypeMappings[credit.id] || ''} onValueChange={(val) => handleSubTypeChange(credit.id, val)}>
                        <SelectTrigger className="bg-slate-700 border-slate-600 text-white mt-1 h-9">
                          <SelectValue placeholder="Select sub-category…" />
                        </SelectTrigger>
                        <SelectContent className="bg-slate-800 border-slate-700 text-white">
                          <SelectItem value={null} className="text-white">None</SelectItem>
                          {emsSubTypes.map(subType => {
                            const subName = typeof subType === 'string' ? subType : subType.name;
                            return (
                              <SelectItem key={subName} value={subName} className="text-white">
                                {subName}
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-4">
              <Button
                onClick={() => { setCapceCredits(null); setSubTypeMappings({}); }}
                variant="outline"
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleImport}
                disabled={importCREDITSmutation.isPending}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700"
              >
                {importCREDITSmutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Importing...
                  </>
                ) : (
                  `Import ${capceCredits.length} Credit(s)`
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}