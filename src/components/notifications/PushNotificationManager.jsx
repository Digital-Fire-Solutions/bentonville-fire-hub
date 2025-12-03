import React from 'react';
import { Bell, Info } from 'lucide-react';

export default function PushNotificationManager({ userEmail }) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 p-4 bg-slate-700/50 rounded-lg">
        <Bell className="w-5 h-5 text-blue-400 mt-0.5" />
        <div>
          <p className="text-white font-medium">Mobile Notifications</p>
          <p className="text-slate-400 text-sm mt-1">
            To receive notifications on your mobile device, add this app to your home screen:
          </p>
          <ul className="text-slate-400 text-sm mt-2 space-y-1 list-disc list-inside">
            <li><strong>iPhone:</strong> Tap Share → "Add to Home Screen"</li>
            <li><strong>Android:</strong> Tap Menu → "Add to Home Screen" or "Install App"</li>
          </ul>
        </div>
      </div>
      
      <div className="flex items-start gap-3 p-4 bg-blue-900/30 border border-blue-700/50 rounded-lg">
        <Info className="w-5 h-5 text-blue-400 mt-0.5" />
        <div>
          <p className="text-blue-300 text-sm">
            Once installed, you'll receive in-app notifications for bulletins, weather alerts, and other important updates when you open the app.
          </p>
        </div>
      </div>
    </div>
  );
}