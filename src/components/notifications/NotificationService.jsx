import { base44 } from '@/api/base44Client';

/**
 * Send notifications to users based on their preferences
 */
export const NotificationService = {
  /**
   * Send a notification to specific users
   */
  async sendToUsers(userEmails, notification) {
    const notifications = userEmails.map(email => ({
      user_email: email,
      ...notification
    }));
    
    if (notifications.length > 0) {
      await base44.entities.Notification.bulkCreate(notifications);
      
      // Get user preferences for notification vectors
      const allPrefs = await base44.entities.UserPreferences.list();
      
      // Send to each user based on their preferences
      for (const email of userEmails) {
        const userPref = allPrefs.find(p => p.created_by === email);
        
        // Push notifications
        if (userPref?.push_notifications_enabled !== false) {
          try {
            await base44.functions.invoke('sendPushNotification', {
              user_email: email,
              title: notification.title,
              body: notification.message,
              url: notification.link || '/'
            });
          } catch (error) {
            console.error('Failed to send push notification:', error);
          }
        }
        
        // SMS notifications
        if (userPref?.sms_notifications_enabled && userPref?.phone_number) {
          try {
            await base44.functions.invoke('sendSMS', {
              to: userPref.phone_number,
              message: `${notification.title}: ${notification.message}`
            });
          } catch (error) {
            console.error('Failed to send SMS:', error);
          }
        }
      }
    }
  },

  /**
   * Send a notification to all users who have a specific preference enabled
   */
  async sendByPreference(preferenceKey, notification) {
    try {
      // Get all user preferences
      const allPrefs = await base44.entities.UserPreferences.list();
      
      // Filter users who have the preference enabled (or don't have preferences set, default to true)
      const eligibleUsers = allPrefs.filter(pref => pref[preferenceKey] !== false);
      
      if (eligibleUsers.length > 0) {
        const notifications = eligibleUsers.map(pref => ({
          user_email: pref.created_by,
          ...notification
        }));
        
        await base44.entities.Notification.bulkCreate(notifications);
        
        // Send to each user based on their notification vector preferences
        for (const pref of eligibleUsers) {
          // Push notifications
          if (pref.push_notifications_enabled !== false) {
            try {
              await base44.functions.invoke('sendPushNotification', {
                user_email: pref.created_by,
                title: notification.title,
                body: notification.message,
                url: notification.link || '/'
              });
            } catch (error) {
              console.error('Failed to send push notification:', error);
            }
          }
          
          // SMS notifications
          if (pref.sms_notifications_enabled && pref.phone_number) {
            try {
              await base44.functions.invoke('sendSMS', {
                to: pref.phone_number,
                message: `${notification.title}: ${notification.message}`
              });
            } catch (error) {
              console.error('Failed to send SMS:', error);
            }
          }
        }
      }
    } catch (error) {
      console.error('Error sending notifications:', error);
    }
  },

  /**
   * Send weather alert notification
   */
  async sendWeatherAlert(title, message, priority = 'high') {
    return this.sendByPreference('weather_alerts_enabled', {
      type: 'weather_alert',
      title,
      message,
      priority,
      link: '/Weather'
    });
  },

  /**
   * Send bulletin notification
   */
  async sendBulletinNotification(title, message, priority = 'normal') {
    return this.sendByPreference('bulletin_notifications_enabled', {
      type: 'bulletin',
      title,
      message,
      priority,
      link: '/Home'
    });
  },

  /**
   * Send training notification
   */
  async sendTrainingNotification(title, message, resourceId = null) {
    return this.sendByPreference('training_notifications_enabled', {
      type: 'training',
      title,
      message,
      priority: 'normal',
      link: '/Training',
      related_entity_id: resourceId
    });
  },

  /**
   * Send protocol update notification
   */
  async sendProtocolUpdateNotification(title, message, protocolId, protocolType) {
    const preferenceKey = protocolType === 'EMS' 
      ? 'ems_notifications_enabled' 
      : 'fire_notifications_enabled';
    
    return this.sendByPreference(preferenceKey, {
      type: 'protocol_update',
      title,
      message,
      priority: 'normal',
      link: `/${protocolType === 'EMS' ? 'EMSProtocols' : 'FireSOGs'}`,
      related_entity_id: protocolId,
      metadata: { protocolType }
    });
  },

  /**
   * Send event notification
   */
  async sendEventNotification(title, message, eventId = null) {
    return this.sendByPreference('event_notifications_enabled', {
      type: 'event',
      title,
      message,
      priority: 'normal',
      link: '/Events',
      related_entity_id: eventId
    });
  },

  /**
   * Send system notification to specific user
   */
  async sendSystemNotification(userEmail, title, message, link = null) {
    return base44.entities.Notification.create({
      user_email: userEmail,
      type: 'system',
      title,
      message,
      priority: 'normal',
      link
    });
  }
};

export default NotificationService;