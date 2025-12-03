import React from 'react';
import { Mail, Check } from 'lucide-react';

export default function PushNotificationManager({ userEmail }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between p-4 bg-slate-700/50 rounded-lg">
        <div className="flex items-center gap-3">
          <Mail className="w-5 h-5 text-green-400" />
          <div>
            <p className="text-white font-medium">Email Notifications</p>
            <p className="text-slate-400 text-sm">
              You'll receive alerts at {userEmail}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-green-400 text-sm">
          <Check className="w-4 h-4" />
          Active
        </div>
      </div>
      <p className="text-slate-500 text-sm">
        Control which notifications you receive using the toggles above.
      </p>
    </div>
  );
}