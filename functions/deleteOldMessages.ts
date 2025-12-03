import { base44 } from './base44Client.js';

export default async function deleteOldMessages() {
  // Calculate 48 hours ago
  const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
  
  // Fetch all messages
  const allMessages = await base44.entities.Message.list('-created_date', 1000);
  
  // Filter messages older than 48 hours
  const oldMessages = allMessages.filter(msg => new Date(msg.created_date) < fortyEightHoursAgo);
  
  // Delete old messages
  let deletedCount = 0;
  for (const msg of oldMessages) {
    await base44.entities.Message.delete(msg.id);
    deletedCount++;
  }
  
  return { 
    success: true, 
    deletedCount,
    message: `Deleted ${deletedCount} messages older than 48 hours`
  };
}