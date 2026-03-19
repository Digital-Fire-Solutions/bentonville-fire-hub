import { base44 } from './base44Client.js';

export default async function sendChatNotification({ groupId, senderName, messageContent }) {
  // Get all users with preferences that include this shift
  const shift = groupId.split('-')[0]; // e.g., "A" from "A-Station 1"
  
  // Get all user preferences for users on this shift
  const allPreferences = await base44.entities.UserPreferences.filter({ shift });
  
  // Create notifications for each user (except the sender would be handled client-side)
  const notifications = [];
  
  for (const pref of allPreferences) {
    // Check if user has hidden this group
    const hiddenGroups = pref.hidden_chat_groups || [];
    if (hiddenGroups.includes(groupId)) continue;
    
    // Create notification
    const notification = await base44.entities.Notification.create({
      user_email: pref.created_by,
      type: 'system',
      title: `New message in ${groupId}`,
      message: `${senderName}: ${messageContent.substring(0, 100)}${messageContent.length > 100 ? '...' : ''}`,
      priority: 'normal',
      link: '/', // Chat is accessed via bubble
      metadata: { groupId, type: 'chat_message' }
    });
    
    notifications.push(notification);
  }
  
  return {
    success: true,
    notificationsSent: notifications.length
  };
}