import React from 'react';
import ChatBubble from './components/chat/ChatBubble';

export default function Layout({ children }) {
  return (
    <div className="min-h-screen">
      {children}
      <ChatBubble />
    </div>
  );
}