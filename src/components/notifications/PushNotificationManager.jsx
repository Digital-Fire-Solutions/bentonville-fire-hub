import React, { useState, useEffect } from 'react';
import { Mail, Check, HardDrive, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';

export default function PushNotificationManager({ userEmail }) {
  const [swStatus, setSwStatus] = useState('checking');
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    checkServiceWorker();
  }, []);

  const checkServiceWorker = async () => {
    if (!('serviceWorker' in navigator)) {
      setSwStatus('unsupported');
      return;
    }

    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        setSwStatus('installed');
      } else {
        setSwStatus('not-installed');
      }
    } catch (error) {
      setSwStatus('error');
    }
  };

  const installServiceWorker = async () => {
    setIsInstalling(true);
    try {
      // Fetch the service worker script from our backend function
      const response = await base44.functions.invoke('sw');
      const swScript = response.data.script;
      
      // Create a blob URL for the service worker
      const blob = new Blob([swScript], { type: 'application/javascript' });
      const swUrl = URL.createObjectURL(blob);
      
      // Register the service worker
      const registration = await navigator.serviceWorker.register(swUrl, { scope: '/' });
      
      console.log('Service Worker registered:', registration);
      setSwStatus('installed');
    } catch (error) {
      console.error('Service Worker registration failed:', error);
      setSwStatus('error');
    }
    setIsInstalling(false);
  };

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

      {/* Offline Mode */}
      <div className="flex items-center justify-between p-4 bg-slate-700/50 rounded-lg">
        <div className="flex items-center gap-3">
          <HardDrive className={`w-5 h-5 ${swStatus === 'installed' ? 'text-green-400' : 'text-slate-400'}`} />
          <div>
            <p className="text-white font-medium">Offline Mode</p>
            <p className="text-slate-400 text-sm">
              {swStatus === 'installed' 
                ? 'App can work offline' 
                : swStatus === 'unsupported'
                ? 'Not supported on this browser'
                : 'Enable to use the app without internet'}
            </p>
          </div>
        </div>
        {swStatus === 'checking' ? (
          <Loader2 className="w-5 h-5 text-slate-400 animate-spin" />
        ) : swStatus === 'installed' ? (
          <div className="flex items-center gap-2 text-green-400 text-sm">
            <Check className="w-4 h-4" />
            Enabled
          </div>
        ) : swStatus === 'unsupported' ? (
          <span className="text-slate-500 text-sm">Unavailable</span>
        ) : (
          <Button 
            size="sm" 
            onClick={installServiceWorker}
            disabled={isInstalling}
            className="bg-cyan-600 hover:bg-cyan-700"
          >
            {isInstalling ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Enable'}
          </Button>
        )}
      </div>

      <p className="text-slate-500 text-sm">
        Control which notifications you receive using the toggles above.
      </p>
    </div>
  );
}