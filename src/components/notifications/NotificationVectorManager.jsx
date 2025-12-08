import React, { useState, useEffect } from 'react';
import { Mail, Check, MessageSquare, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function NotificationVectorManager({ userEmail, preferences, onUpdate }) {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [emailEnabled, setEmailEnabled] = useState(true);

  useEffect(() => {
    if (preferences) {
      setPhoneNumber(preferences.phone_number || '');
      setSmsEnabled(preferences.sms_notifications_enabled || false);
      setEmailEnabled(preferences.email_notifications_enabled !== false);
    }
  }, [preferences]);

  const handleSmsToggle = async (enabled) => {
    if (enabled && !phoneNumber) {
      toast.error('Please enter your phone number first');
      return;
    }
    setSmsEnabled(enabled);
    await onUpdate({ sms_notifications_enabled: enabled });
  };

  const handlePhoneNumberSave = async () => {
    if (phoneNumber && !phoneNumber.match(/^\+1\d{10}$/)) {
      toast.error('Please enter phone number in format: +1XXXXXXXXXX');
      return;
    }
    await onUpdate({ phone_number: phoneNumber });
    toast.success('Phone number saved');
  };

  const handleEmailToggle = async (enabled) => {
    setEmailEnabled(enabled);
    await onUpdate({ email_notifications_enabled: enabled });
  };

  return (
    <div className="space-y-3">
      {/* Email Notifications */}
      <div className="flex items-center justify-between p-4 bg-slate-700/50 rounded-lg">
        <div className="flex items-center gap-3">
          <Mail className={`w-5 h-5 ${emailEnabled ? 'text-green-400' : 'text-slate-400'}`} />
          <div>
            <p className="text-white font-medium">Email Notifications</p>
            <p className="text-slate-400 text-sm">
              {emailEnabled ? `Active for ${userEmail}` : 'Disabled'}
            </p>
          </div>
        </div>
        <button
          onClick={() => handleEmailToggle(!emailEnabled)}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
            emailEnabled 
              ? 'bg-red-600 hover:bg-red-700 text-white' 
              : 'bg-green-600 hover:bg-green-700 text-white'
          }`}
        >
          {emailEnabled ? (
            <>
              <X className="w-4 h-4" />
              Disable
            </>
          ) : (
            <>
              <Check className="w-4 h-4" />
              Enable
            </>
          )}
        </button>
      </div>

      {/* SMS Notifications */}
      <div className="p-4 bg-slate-700/50 rounded-lg space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <MessageSquare className={`w-5 h-5 ${smsEnabled ? 'text-green-400' : 'text-slate-400'}`} />
            <div>
              <p className="text-white font-medium">SMS Text Notifications</p>
              <p className="text-slate-400 text-sm">
                {smsEnabled && phoneNumber ? `Active for ${phoneNumber}` : 'Receive alerts via text message'}
              </p>
            </div>
          </div>
          <button
            onClick={() => handleSmsToggle(!smsEnabled)}
            disabled={!phoneNumber}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              smsEnabled 
                ? 'bg-red-600 hover:bg-red-700 text-white' 
                : 'bg-green-600 hover:bg-green-700 text-white'
            } disabled:opacity-50`}
          >
            {smsEnabled ? (
              <>
                <X className="w-4 h-4" />
                Disable
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                Enable
              </>
            )}
          </button>
        </div>
        <div className="space-y-2">
          <Label className="text-slate-300 text-sm">Phone Number</Label>
          <div className="flex gap-2">
            <Input
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="+1XXXXXXXXXX"
              className="bg-slate-800/50 border-white/10 text-white"
            />
            <Button
              onClick={handlePhoneNumberSave}
              size="sm"
              className="bg-blue-600 hover:bg-blue-700"
            >
              Save
            </Button>
          </div>
          <p className="text-slate-500 text-xs">Format: +1 followed by 10 digits</p>
        </div>
      </div>

      <p className="text-slate-500 text-sm">
        Control which notification methods you receive using the toggles above.
      </p>
    </div>
  );
}