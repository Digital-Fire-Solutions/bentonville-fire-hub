import React, { useState, useEffect } from 'react';
import { Mail, Check, Bell, Loader2, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { initializeApp } from 'firebase/app';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';

export default function PushNotificationManager({ userEmail }) {
  const [pushEnabled, setPushEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);

  useEffect(() => {
    checkPushStatus();
  }, [userEmail]);

  const checkPushStatus = async () => {
    try {
      const subscriptions = await base44.entities.PushSubscription.filter({ 
        user_email: userEmail,
        is_active: true 
      });
      setPushEnabled(subscriptions.length > 0);
    } catch (error) {
      console.error('Error checking push status:', error);
    } finally {
      setCheckingStatus(false);
    }
  };

  const enablePushNotifications = async () => {
    setLoading(true);
    try {
      const permission = await Notification.requestPermission();
      
      if (permission !== 'granted') {
        toast.error('Notification permission denied');
        setLoading(false);
        return;
      }

      const vapidResponse = await base44.functions.invoke('getFirebaseVapidKey');
      const vapidKey = vapidResponse.data.vapidKey;
      
      // Initialize Firebase with minimal config (only messaging is used)
      const firebaseConfig = {
        apiKey: "AIzaSyDummy",
        projectId: "bentonville-fire",
        messagingSenderId: "123456789",
        appId: "1:123456789:web:abc123"
      };
      
      const app = initializeApp(firebaseConfig, 'push-notifications-' + Date.now());
      const messaging = getMessaging(app);
      
      // Get FCM token
      const token = await getToken(messaging, { vapidKey });
      
      if (token) {
        await base44.entities.PushSubscription.create({
          user_email: userEmail,
          endpoint: token,
          keys_p256dh: 'fcm',
          keys_auth: 'fcm',
          device_info: navigator.userAgent,
          is_active: true
        });

        // Listen for foreground messages
        onMessage(messaging, (payload) => {
          toast.info(payload.notification.title, {
            description: payload.notification.body
          });
        });

        setPushEnabled(true);
        toast.success('Push notifications enabled!');
      }
    } catch (error) {
      console.error('Error enabling push:', error);
      toast.error('Failed to enable push notifications: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const disablePushNotifications = async () => {
    setLoading(true);
    try {
      const subscriptions = await base44.entities.PushSubscription.filter({ 
        user_email: userEmail,
        is_active: true 
      });
      
      for (const sub of subscriptions) {
        await base44.entities.PushSubscription.update(sub.id, { is_active: false });
      }
      
      setPushEnabled(false);
      toast.success('Push notifications disabled');
    } catch (error) {
      console.error('Error disabling push:', error);
      toast.error('Failed to disable push notifications');
    } finally {
      setLoading(false);
    }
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

      <div className="flex items-center justify-between p-4 bg-slate-700/50 rounded-lg">
        <div className="flex items-center gap-3">
          <Bell className={`w-5 h-5 ${pushEnabled ? 'text-green-400' : 'text-slate-400'}`} />
          <div>
            <p className="text-white font-medium">Push Notifications</p>
            <p className="text-slate-400 text-sm">
              {checkingStatus ? 'Checking status...' : pushEnabled ? 'Real-time alerts enabled' : 'Enable browser notifications'}
            </p>
          </div>
        </div>
        {!checkingStatus && (
          <button
            onClick={pushEnabled ? disablePushNotifications : enablePushNotifications}
            disabled={loading}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              pushEnabled 
                ? 'bg-red-600 hover:bg-red-700 text-white' 
                : 'bg-green-600 hover:bg-green-700 text-white'
            } disabled:opacity-50`}
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : pushEnabled ? (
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
        )}
      </div>

      <p className="text-slate-500 text-sm">
        Control which notifications you receive using the toggles above.
      </p>
    </div>
  );
}