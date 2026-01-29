import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Shield, Users, Pill, Bell, Settings } from 'lucide-react';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { toast } from 'sonner';
import UserSearchSelect from '../ui/UserSearchSelect';

export default function NarcoticsAdmin({ stations }) {
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showMedicationModal, setShowMedicationModal] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  
  const [locationForm, setLocationForm] = useState({
    name: '',
    station_id: '',
    location_type: 'vehicle'
  });

  const [medicationForm, setMedicationForm] = useState({
    medication_name: '',
    dea_schedule: 'II',
    default_unit: 'vials',
    min_quantity: 2,
    max_quantity: 20
  });

  const [notificationForm, setNotificationForm] = useState({
    user_email: '',
    user_name: '',
    notification_types: ['all']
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

  const { data: notificationUsers = [] } = useQuery({
    queryKey: ['narcotics-notification-users'],
    queryFn: () => base44.entities.NarcoticsNotificationUser.filter({ is_active: true })
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ['narcotics-alerts'],
    queryFn: () => base44.entities.NarcoticsAlert.filter({ is_resolved: false }, '-created_date', 50)
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list()
  });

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
      setMedicationForm({ medication_name: '', dea_schedule: 'II', default_unit: 'vials', min_quantity: 2, max_quantity: 20 });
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

  const createNotificationUserMutation = useMutation({
    mutationFn: (data) => base44.entities.NarcoticsNotificationUser.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['narcotics-notification-users']);
      setShowNotificationModal(false);
      setNotificationForm({ user_email: '', user_name: '', notification_types: ['all'] });
      toast.success('Notification user added');
    }
  });

  const deleteNotificationUserMutation = useMutation({
    mutationFn: (id) => base44.entities.NarcoticsNotificationUser.update(id, { is_active: false }),
    onSuccess: () => {
      queryClient.invalidateQueries(['narcotics-notification-users']);
      toast.success('User removed from notifications');
    }
  });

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
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="alerts">
              Alerts
              {alerts.length > 0 && (
                <span className="ml-2 px-2 py-0.5 rounded-full bg-red-500 text-white text-xs">
                  {alerts.length}
                </span>
              )}
            </TabsTrigger>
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
                return (
                  <div key={loc.id} className="p-4 bg-slate-700/30 border border-slate-600/50 rounded-lg">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-semibold text-white">{loc.name}</h4>
                        <p className="text-xs text-slate-400 mt-1">Station {station?.number}</p>
                        <span className="text-xs px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 mt-2 inline-block capitalize">
                          {loc.location_type}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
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
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="medications" className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-white">Controlled Substances</h3>
              <Button onClick={() => setShowMedicationModal(true)} className="bg-red-600 hover:bg-red-700">
                <Plus className="w-4 h-4 mr-2" />
                Add Medication
              </Button>
            </div>

            <div className="space-y-2">
              {medications.map(med => (
                <div key={med.id} className="p-4 bg-slate-700/30 border border-slate-600/50 rounded-lg">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-white">{med.medication_name}</h4>
                        <span className="text-xs px-2 py-0.5 rounded bg-red-500/20 text-red-300">
                          Schedule {med.dea_schedule}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-4 mt-3">
                        <div>
                          <Label className="text-xs text-slate-400">Min Quantity</Label>
                          <Input
                            type="number"
                            value={med.min_quantity}
                            onChange={(e) => updateMedicationMutation.mutate({
                              id: med.id,
                              data: { min_quantity: parseInt(e.target.value) }
                            })}
                            className="bg-slate-800/50 border-slate-700/50 h-8 mt-1"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-slate-400">Max Quantity</Label>
                          <Input
                            type="number"
                            value={med.max_quantity}
                            onChange={(e) => updateMedicationMutation.mutate({
                              id: med.id,
                              data: { max_quantity: parseInt(e.target.value) }
                            })}
                            className="bg-slate-800/50 border-slate-700/50 h-8 mt-1"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-slate-400">Unit</Label>
                          <div className="text-sm text-white mt-2 capitalize">{med.default_unit}</div>
                        </div>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (confirm('Remove this medication?')) {
                          deleteMedicationMutation.mutate(med.id);
                        }
                      }}
                      className="text-red-400 hover:text-red-300 ml-4"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="notifications" className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-white">Alert Recipients</h3>
              <Button onClick={() => setShowNotificationModal(true)} className="bg-red-600 hover:bg-red-700">
                <Plus className="w-4 h-4 mr-2" />
                Add User
              </Button>
            </div>

            <div className="space-y-2">
              {notificationUsers.map(user => (
                <div key={user.id} className="p-4 bg-slate-700/30 border border-slate-600/50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold text-white">{user.user_name}</h4>
                      <p className="text-xs text-slate-400">{user.user_email}</p>
                      <div className="flex gap-1 mt-2">
                        {user.notification_types?.map(type => (
                          <span key={type} className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 capitalize">
                            {type.replace('_', ' ')}
                          </span>
                        ))}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (confirm('Remove this user from notifications?')) {
                          deleteNotificationUserMutation.mutate(user.id);
                        }
                      }}
                      className="text-red-400 hover:text-red-300"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="alerts" className="space-y-2">
            {alerts.length === 0 ? (
              <p className="text-slate-400 text-center py-8">No active alerts</p>
            ) : (
              alerts.map(alert => (
                <div key={alert.id} className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-red-400" />
                        <span className="font-semibold text-white capitalize">{alert.alert_type.replace('_', ' ')}</span>
                      </div>
                      <p className="text-sm text-slate-300 mt-1">{alert.medication_name}</p>
                      <p className="text-xs text-slate-400 mt-1">{alert.message}</p>
                      {alert.current_quantity !== undefined && (
                        <p className="text-xs text-red-300 mt-1">Current: {alert.current_quantity} units</p>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </TabsContent>
        </Tabs>
      </GlassCard>

      {/* Add Location Modal */}
      <Dialog open={showLocationModal} onOpenChange={setShowLocationModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-md">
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

      {/* Add Notification User Modal */}
      <Dialog open={showNotificationModal} onOpenChange={setShowNotificationModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-md">
          <DialogHeader>
            <DialogTitle>Add Notification Recipient</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>User</Label>
              <UserSearchSelect
                users={users}
                value={notificationForm.user_email}
                onValueChange={(value) => {
                  const user = users.find(u => u.email === value);
                  setNotificationForm({
                    ...notificationForm,
                    user_email: value,
                    user_name: user?.full_name || ''
                  });
                }}
                placeholder="Select user"
                className="bg-slate-700 border-slate-600 text-white mt-1 w-full"
              />
            </div>
            <Button
              onClick={() => createNotificationUserMutation.mutate(notificationForm)}
              disabled={!notificationForm.user_email}
              className="w-full bg-red-600 hover:bg-red-700"
            >
              Add User
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}