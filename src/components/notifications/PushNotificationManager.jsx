import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Bell, BellOff, Loader2, Check, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function PushNotificationManager({ userEmail }) {
  const [permission, setPermission] = useState('default');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    checkSubscriptionStatus();
  }, [userEmail]);

  const checkSubscriptionStatus = async () => {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setIsLoading(false);
        return;
      }

      if ('Notification' in window) {
        setPermission(Notification.permission);
      }

      // Check if there's an existing service worker registration
      const registrations = await navigator.serviceWorker.getRegistrations();
      if (registrations.length > 0) {
        const registration = registrations[0];
        const subscription = await registration.pushManager.getSubscription();
        
        if (subscription) {
          const subs = await base44.entities.PushSubscription.filter({
            user_email: userEmail,
            endpoint: subscription.endpoint,
            is_active: true
          });
          setIsSubscribed(subs.length > 0);
        }
      }
    } catch (err) {
      console.error('Error checking subscription:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const subscribe = async () => {
    setIsProcessing(true);
    setError(null);
    try {
      // Request permission
      const permissionResult = await Notification.requestPermission();
      setPermission(permissionResult);

      if (permissionResult !== 'granted') {
        toast.error('Notification permission denied');
        setIsProcessing(false);
        return;
      }

      // Get VAPID public key
      const { data } = await base44.functions.invoke('getVapidPublicKey');
      if (!data?.publicKey) {
        throw new Error('Could not get VAPID key');
      }

      // Register service worker - use the backend function that serves sw.js
      const { data: swData } = await base44.functions.invoke('sw');
      const swBlob = new Blob([swData.script], { type: 'application/javascript' });
      const swUrl = URL.createObjectURL(swBlob);
      const registration = await navigator.serviceWorker.register(swUrl);
      await registration.update();
      
      // Wait for the service worker to be ready
      const readyRegistration = await navigator.serviceWorker.ready;

      // Subscribe to push notifications
      const subscription = await readyRegistration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(data.publicKey)
      });

      const subscriptionJson = subscription.toJSON();

      // Check if subscription already exists
      const existingSubs = await base44.entities.PushSubscription.filter({
        user_email: userEmail,
        endpoint: subscriptionJson.endpoint
      });

      if (existingSubs.length > 0) {
        await base44.entities.PushSubscription.update(existingSubs[0].id, {
          is_active: true,
          keys_p256dh: subscriptionJson.keys.p256dh,
          keys_auth: subscriptionJson.keys.auth
        });
      } else {
        await base44.entities.PushSubscription.create({
          user_email: userEmail,
          endpoint: subscriptionJson.endpoint,
          keys_p256dh: subscriptionJson.keys.p256dh,
          keys_auth: subscriptionJson.keys.auth,
          device_info: navigator.userAgent,
          is_active: true
        });
      }

      setIsSubscribed(true);
      toast.success('Push notifications enabled!');
    } catch (err) {
      console.error('Subscription error:', err);
      setError(err.message);
      toast.error('Failed to enable notifications');
    } finally {
      setIsProcessing(false);
    }
  };

  const unsubscribe = async () => {
    setIsProcessing(true);
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const registration of registrations) {
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          await subscription.unsubscribe();
          
          const subs = await base44.entities.PushSubscription.filter({
            user_email: userEmail,
            endpoint: subscription.endpoint
          });
          for (const sub of subs) {
            await base44.entities.PushSubscription.update(sub.id, { is_active: false });
          }
        }
      }

      setIsSubscribed(false);
      toast.success('Push notifications disabled');
    } catch (err) {
      console.error('Unsubscribe error:', err);
      toast.error('Failed to disable notifications');
    } finally {
      setIsProcessing(false);
    }
  };

  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span className="text-sm">Checking notification status...</span>
      </div>
    );
  }

  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-amber-400">
          <Info className="w-4 h-4" />
          <span className="text-sm">To enable push notifications, add this app to your home screen first.</span>
        </div>
        <ul className="text-slate-400 text-sm space-y-1 list-disc list-inside ml-6">
          <li><strong>iPhone:</strong> Tap Share → "Add to Home Screen"</li>
          <li><strong>Android:</strong> Tap Menu → "Install App"</li>
        </ul>
      </div>
    );
  }

  if (permission === 'denied') {
    return (
      <div className="flex items-center gap-2 text-red-400">
        <BellOff className="w-4 h-4" />
        <span className="text-sm">Notifications blocked. Please enable in browser settings.</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between p-4 bg-slate-700/50 rounded-lg">
        <div className="flex items-center gap-3">
          {isSubscribed ? (
            <Bell className="w-5 h-5 text-green-400" />
          ) : (
            <BellOff className="w-5 h-5 text-slate-400" />
          )}
          <div>
            <p className="text-white font-medium">Push Notifications</p>
            <p className="text-slate-400 text-sm">
              {isSubscribed ? 'Enabled on this device' : 'Get notified even when the app is closed'}
            </p>
          </div>
        </div>
        <Button
          onClick={isSubscribed ? unsubscribe : subscribe}
          disabled={isProcessing}
          variant={isSubscribed ? 'outline' : 'default'}
          className={isSubscribed ? 'border-slate-600' : 'bg-blue-600 hover:bg-blue-700'}
        >
          {isProcessing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : isSubscribed ? (
            <>
              <Check className="w-4 h-4 mr-2" />
              Enabled
            </>
          ) : (
            'Enable'
          )}
        </Button>
      </div>
      {error && (
        <p className="text-red-400 text-sm">Error: {error}</p>
      )}
    </div>
  );
}