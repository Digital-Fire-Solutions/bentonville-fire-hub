import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, Award, Trash2, ChevronDown, ChevronRight, Plus, X, Users } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import GlassCard from '../ui/GlassCard';
import { toast } from 'sonner';
import BulkCertUpload from './BulkCertUpload';
import PathAssignmentModal from './PathAssignmentModal';
import { getUserDisplayName } from '../utils/userUtils';

export default function CertificationManager() {
  const queryClient = useQueryClient();
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState(null);
  const [assignmentPath, setAssignmentPath] = useState(null);
  const [newGroup, setNewGroup] = useState({ name: '', description: '', required_certifications: [] });
  const [newGroupCert, setNewGroupCert] = useState({});
  const [certFilter, setCertFilter] = useState('all');

  const { data: careerGroups = [] } = useQuery({
    queryKey: ['career-development-groups'],
    queryFn: () => base44.entities.CareerDevelopmentGroup.list(),
  });

  const { data: allCertifications = [] } = useQuery({
    queryKey: ['all-certifications-admin'],
    queryFn: () => base44.entities.TrainingCertification.list(),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['users-list-admin'],
    queryFn: () => base44.entities.User.list(),
  });

  const addGroupMutation = useMutation({
    mutationFn: async (data) => {
      return base44.entities.CareerDevelopmentGroup.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['career-development-groups'] });
      setNewGroup({ name: '', description: '', required_certifications: [] });
      setNewGroupCert({});
      toast.success('Career development group created');
    }
  });

  const updateGroupMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      return base44.entities.CareerDevelopmentGroup.update(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['career-development-groups'] });
      setExpandedGroup(null);
      toast.success('Career development group updated');
    }
  });

  const deleteGroupMutation = useMutation({
    mutationFn: (id) => base44.entities.CareerDevelopmentGroup.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['career-development-groups'] });
      toast.success('Career development group deleted');
    }
  });

  const deleteCertMutation = useMutation({
    mutationFn: (id) => base44.entities.TrainingCertification.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-certifications-admin'] });
      toast.success('Certification deleted');
    }
  });

  const filteredCertifications = certFilter === 'all' 
    ? allCertifications 
    : allCertifications.filter(c => {
        const group = careerGroups.find(g => 
          g.required_certifications?.some(rc => rc.certification_name === c.certification_name)
        );
        return group?.id === certFilter;
      });

  const certsByType = {};
  filteredCertifications.forEach(c => {
    const groupCerts = careerGroups.find(g => 
      g.required_certifications?.some(rc => rc.certification_name === c.certification_name)
    );
    const groupName = groupCerts?.name || 'Unassigned';
    if (!certsByType[groupName]) certsByType[groupName] = [];
    certsByType[groupName].push(c);
  });

  return (
    <div className="space-y-6">
      {/* Bulk Upload Section */}
      <GlassCard padding="p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-semibold flex items-center gap-2">
            <Upload className="w-4 h-4 text-amber-400" /> Bulk Certification Upload
          </h3>
          <Button 
            onClick={() => setShowBulkModal(true)} 
            size="sm" 
            className="bg-amber-600 hover:bg-amber-700 text-white"
          >
            <Plus className="w-4 h-4 mr-1" /> New Bulk Upload
          </Button>
        </div>
        <p className="text-slate-400 text-sm">
          Push certifications to multiple members at once. Members will be prompted to complete their certification details.
        </p>
      </GlassCard>

      {/* Career Development Path Manager */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-semibold flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-400" /> Career Development Paths
          </h3>
        </div>

        {careerGroups.length === 0 ? (
          <GlassCard padding="p-6" className="text-center">
            <p className="text-slate-400 mb-4">No career development paths created yet. Create one to organize certifications by career track.</p>
          </GlassCard>
        ) : (
          <div className="space-y-3">
            {careerGroups.map(group => {
              const groupCerts = allCertifications.filter(c => 
                group.required_certifications?.some(rc => rc.certification_name === c.certification_name)
              );
              const isExpanded = expandedGroup === group.id;
              return (
                <GlassCard key={group.id} padding="p-4" className="border border-white/5">
                  <button
                    onClick={() => setExpandedGroup(isExpanded ? null : group.id)}
                    className="w-full flex items-center justify-between text-left hover:opacity-80 transition-opacity"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3">
                        {isExpanded ? <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" /> : <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />}
                        <div className="min-w-0">
                          <p className="font-semibold text-white">{group.name}</p>
                          <p className="text-xs text-slate-400">{group.description}</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                      <span className="text-xs bg-slate-700/50 text-slate-300 px-2 py-1 rounded-full">
                        {group.required_certifications?.length || 0} certs
                      </span>
                      <span className="text-xs bg-blue-500/20 text-blue-300 px-2 py-1 rounded-full">
                        {groupCerts.length} assigned
                      </span>
                      <Button
                        size="sm"
                        onClick={() => setAssignmentPath(group)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-6 px-2"
                      >
                        <Users className="w-3 h-3 mr-1" /> Assign
                      </Button>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-white/10 space-y-4">
                      {/* Required Certifications */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-xs text-slate-400 uppercase font-semibold">Required Certifications</p>
                          <span className="text-xs text-slate-500">{group.required_certifications?.length || 0}</span>
                        </div>
                        {(!group.required_certifications || group.required_certifications.length === 0) ? (
                          <p className="text-xs text-slate-500 italic">No certifications assigned to this path yet.</p>
                        ) : (
                          <div className="space-y-2">
                            {group.required_certifications.map((cert, idx) => {
                              const assignedCount = allCertifications.filter(c => c.certification_name === cert.certification_name).length;
                              return (
                                <div key={idx} className="flex items-center justify-between bg-slate-800/40 rounded-lg px-3 py-2">
                                  <div className="min-w-0">
                                    <p className="text-white text-sm font-medium">{cert.certification_name}</p>
                                    {cert.certifying_body && <p className="text-xs text-slate-400">{cert.certifying_body}</p>}
                                  </div>
                                  <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                                    <span className="text-xs text-slate-400">{assignedCount} assigned</span>
                                    <button
                                      onClick={() => {
                                        updateGroupMutation.mutate({
                                          id: group.id,
                                          data: {
                                            required_certifications: group.required_certifications.filter((_, i) => i !== idx)
                                          }
                                        });
                                      }}
                                      className="text-slate-600 hover:text-red-400 transition-colors"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Add Certification to Group */}
                      <div className="space-y-2 pt-2 border-t border-white/10">
                        <p className="text-xs text-slate-400 font-semibold">Add Certification to Path</p>
                        <div className="flex gap-2">
                          <Input
                            value={newGroupCert[group.id]?.name || ''}
                            onChange={e => setNewGroupCert(prev => ({ ...prev, [group.id]: { ...prev[group.id], name: e.target.value } }))}
                            className="bg-slate-800 border-slate-700 text-white text-xs flex-1"
                            placeholder="Certification name"
                          />
                          <Input
                            value={newGroupCert[group.id]?.body || ''}
                            onChange={e => setNewGroupCert(prev => ({ ...prev, [group.id]: { ...prev[group.id], body: e.target.value } }))}
                            className="bg-slate-800 border-slate-700 text-white text-xs flex-1"
                            placeholder="Certifying body"
                          />
                          <Button
                            size="sm"
                            onClick={() => {
                              const cert = newGroupCert[group.id];
                              if (!cert?.name?.trim()) {
                                toast.error('Enter certification name');
                                return;
                              }
                              updateGroupMutation.mutate({
                                id: group.id,
                                data: {
                                  required_certifications: [
                                    ...(group.required_certifications || []),
                                    { certification_name: cert.name, certifying_body: cert.body || '' }
                                  ]
                                }
                              });
                              setNewGroupCert(prev => ({ ...prev, [group.id]: {} }));
                            }}
                            className="bg-slate-600 hover:bg-slate-500 h-8"
                          >
                            <Plus className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>

                      <button
                        onClick={() => deleteGroupMutation.mutate(group.id)}
                        className="w-full text-xs text-red-400 hover:text-red-300 py-2 border border-red-500/20 rounded-lg transition-colors"
                      >
                        Delete Path
                      </button>
                    </div>
                  )}
                </GlassCard>
              );
            })}
          </div>
        )}

        {/* Create New Path */}
        <GlassCard padding="p-5" className="mt-4">
          <h4 className="text-white font-semibold mb-4">Create New Career Development Path</h4>
          <div className="space-y-3">
            <div>
              <Label className="text-slate-300 text-xs">Path Name</Label>
              <Input
                value={newGroup.name}
                onChange={e => setNewGroup({ ...newGroup, name: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
                placeholder="e.g., Captain Promotion, Paramedic Track"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Description</Label>
              <Input
                value={newGroup.description}
                onChange={e => setNewGroup({ ...newGroup, description: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
                placeholder="What career path is this for?"
              />
            </div>
            {newGroup.required_certifications.length > 0 && (
              <div className="bg-slate-700/50 rounded p-3 space-y-2">
                <p className="text-xs text-slate-300 font-semibold">Assigned Certifications:</p>
                {newGroup.required_certifications.map((cert, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs bg-slate-700 px-2 py-1.5 rounded">
                    <span className="text-white">{cert.certification_name}</span>
                    <button
                      onClick={() => setNewGroup(prev => ({
                        ...prev,
                        required_certifications: prev.required_certifications.filter((_, i) => i !== idx)
                      }))}
                      className="text-slate-500 hover:text-red-400"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <Input
                value={newGroupCert.newName || ''}
                onChange={e => setNewGroupCert({ ...newGroupCert, newName: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white text-xs flex-1"
                placeholder="Certification name"
              />
              <Input
                value={newGroupCert.newBody || ''}
                onChange={e => setNewGroupCert({ ...newGroupCert, newBody: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white text-xs flex-1"
                placeholder="Certifying body"
              />
              <Button
                size="sm"
                onClick={() => {
                  if (!newGroupCert.newName?.trim()) {
                    toast.error('Enter certification name');
                    return;
                  }
                  setNewGroup(prev => ({
                    ...prev,
                    required_certifications: [
                      ...prev.required_certifications,
                      { certification_name: newGroupCert.newName, certifying_body: newGroupCert.newBody || '' }
                    ]
                  }));
                  setNewGroupCert({});
                }}
                className="bg-slate-600 hover:bg-slate-500 h-8"
              >
                <Plus className="w-3 h-3" />
              </Button>
            </div>
            <Button
              onClick={() => {
                if (!newGroup.name.trim()) {
                  toast.error('Enter path name');
                  return;
                }
                addGroupMutation.mutate(newGroup);
              }}
              disabled={!newGroup.name.trim() || addGroupMutation.isPending}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <Plus className="w-4 h-4 mr-2" /> Create Path
            </Button>
          </div>
        </GlassCard>
      </div>

      {/* Bulk Certifications List */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-semibold">Bulk Certification History</h3>
          <Select value={certFilter} onValueChange={setCertFilter}>
            <SelectTrigger className="bg-slate-800 border-slate-700 text-white w-48">
              <SelectValue placeholder="Filter by path" />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 text-white">
              <SelectItem value="all" className="text-white">All Certifications</SelectItem>
              {careerGroups.map(g => (
                <SelectItem key={g.id} value={g.id} className="text-white">{g.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {filteredCertifications.length === 0 ? (
          <GlassCard padding="p-6" className="text-center">
            <p className="text-slate-400">No certifications uploaded yet.</p>
          </GlassCard>
        ) : (
          <div className="space-y-4">
            {Object.entries(certsByType).map(([groupName, certs]) => (
              <GlassCard key={groupName} padding="p-4">
                <p className="text-white font-semibold mb-3">{groupName}</p>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {certs.map(cert => {
                    const user = allUsers.find(u => u.email === cert.user_email);
                    return (
                      <div key={cert.id} className="flex items-center justify-between bg-slate-800/40 rounded-lg px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-white text-sm">{cert.certification_name}</p>
                          <p className="text-xs text-slate-400">{getUserDisplayName(user || { email: cert.user_email })}</p>
                          {cert.needs_completion && <p className="text-xs text-amber-400">⚠ Needs completion</p>}
                        </div>
                        <button
                          onClick={() => deleteCertMutation.mutate(cert.id)}
                          className="text-slate-600 hover:text-red-400 transition-colors flex-shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>
            ))}
          </div>
        )}
      </div>

      {/* Bulk Upload Modal */}
       <Dialog open={showBulkModal} onOpenChange={setShowBulkModal}>
         <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
           <DialogHeader>
             <DialogTitle className="text-white">Bulk Certification Upload</DialogTitle>
           </DialogHeader>
           <BulkCertUpload onClose={() => setShowBulkModal(false)} />
         </DialogContent>
       </Dialog>

       {/* Path Assignment Modal */}
       {assignmentPath && (
         <Dialog open={!!assignmentPath} onOpenChange={(open) => !open && setAssignmentPath(null)}>
           <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
             <DialogHeader>
               <DialogTitle className="text-white">Assign Path: {assignmentPath.name}</DialogTitle>
             </DialogHeader>
             <PathAssignmentModal
               pathId={assignmentPath.id}
               pathName={assignmentPath.name}
               isOpen={!!assignmentPath}
               onClose={() => setAssignmentPath(null)}
             />
           </DialogContent>
         </Dialog>
       )}
      </div>
      );
      }