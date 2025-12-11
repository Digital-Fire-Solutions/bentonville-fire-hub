import React from 'react';
import { useLocation } from 'react-router-dom';
import MsLindaAssistant from './MsLindaAssistant';

export default function MsLindaBubble() {
  const location = useLocation();

  // Only show on scheduler page
  const isSchedulerPage = location.pathname.toLowerCase().includes('scheduler');
  
  if (!isSchedulerPage) {
    return null;
  }

  return <MsLindaAssistant />;
}