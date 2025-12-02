import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Settings as SettingsIcon, MapPin, Thermometer, Wind, Flame, Save, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

export default function Settings() {
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const { data: preferences, isLoading } = useQuery({
    queryKey: ['user-preferences', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email
  });

  const [formData, setFormData] = useState({
    location: 'Bentonville, Arkansas',
    temperature_unit: 'fahrenheit',
    speed_unit: 'mph',
    burn_threshold: 10
  });

  useEffect(() => {
    if (preferences) {
      setFormData({
        location: preferences.location || 'Bentonville, Arkansas',
        temperature_unit: preferences.temperature_unit || 'fahrenheit',
        speed_unit: preferences.speed_unit || 'mph',
        burn_threshold: preferences.burn_threshold || 10
      });
    }
  }, [preferences]);

  const saveMutation = useMutation({
    mutationFn: async (data) => {
      if (preferences?.id) {
        return base44.entities.UserPreferences.update(preferences.id, data);
      } else {
        return base44.entities.UserPreferences.create(data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['user-preferences']);
      toast.success('Preferences saved');
    }
  });

  const handleSave = () => {
    saveMutation.mutate(formData);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="bg-slate-950/50 backdrop-blur-sm border-b border-slate-700/50">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center gap-4">
            <Link to={createPageUrl('Home')}>
              <button className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
                <ArrowLeft className="w-6 h-6 text-slate-400 hover:text-white" />
              </button>
            </Link>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-slate-600 rounded-lg flex items-center justify-center">
                <SettingsIcon className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Settings</h1>
                <p className="text-slate-400 text-sm">Customize your preferences</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-6 py-8">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Location */}
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <div className="flex items-center gap-3 mb-4">
                <MapPin className="w-5 h-5 text-sky-400" />
                <h2 className="text-lg font-semibold text-white">Location</h2>
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Weather Location</Label>
                <Input
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="City, State"
                  className="bg-slate-700 border-slate-600 text-white"
                />
                <p className="text-slate-500 text-sm">Enter your city and state for weather data</p>
              </div>
            </div>

            {/* Units */}
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <div className="flex items-center gap-3 mb-4">
                <Thermometer className="w-5 h-5 text-orange-400" />
                <h2 className="text-lg font-semibold text-white">Units of Measurement</h2>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-slate-300">Temperature</Label>
                  <Select
                    value={formData.temperature_unit}
                    onValueChange={(value) => setFormData({ ...formData, temperature_unit: value })}
                  >
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fahrenheit">Fahrenheit (°F)</SelectItem>
                      <SelectItem value="celsius">Celsius (°C)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">Wind Speed</Label>
                  <Select
                    value={formData.speed_unit}
                    onValueChange={(value) => setFormData({ ...formData, speed_unit: value })}
                  >
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mph">Miles per hour (mph)</SelectItem>
                      <SelectItem value="kph">Kilometers per hour (kph)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Burn Threshold */}
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <div className="flex items-center gap-3 mb-4">
                <Flame className="w-5 h-5 text-red-400" />
                <h2 className="text-lg font-semibold text-white">Burn Status Threshold</h2>
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Maximum Wind Speed for Burning ({formData.speed_unit})</Label>
                <Input
                  type="number"
                  value={formData.burn_threshold}
                  onChange={(e) => setFormData({ ...formData, burn_threshold: Number(e.target.value) })}
                  className="bg-slate-700 border-slate-600 text-white w-32"
                  min={1}
                  max={50}
                />
                <p className="text-slate-500 text-sm">
                  Burn status will show "No" if wind or gusts exceed this threshold
                </p>
              </div>
            </div>

            {/* Save Button */}
            <Button
              onClick={handleSave}
              disabled={saveMutation.isPending}
              className="w-full bg-emerald-600 hover:bg-emerald-700"
            >
              {saveMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Save Preferences
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}