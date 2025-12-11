import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Send, Loader2, UserCircle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export default function MsLindaAssistant({ isOpen, onClose, embedded = false }) {
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen && !conversationId) {
      initConversation();
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!conversationId) return;
    
    const unsubscribe = base44.agents.subscribeToConversation(conversationId, (data) => {
      setMessages(data.messages || []);
    });

    return () => unsubscribe();
  }, [conversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const initConversation = async () => {
    try {
      const conversation = await base44.agents.createConversation({
        agent_name: 'ms_linda',
        metadata: {
          name: 'Scheduler Chat',
          description: 'Chat with Ms. Linda about scheduling'
        }
      });
      setConversationId(conversation.id);
      
      // Set initial greeting
      setMessages([{
        role: 'assistant',
        content: "Good morning, dear! I'm Ms. Linda, your scheduling secretary. I've been handling shift schedules around here for longer than I care to admit! *adjusts reading glasses*\n\nI can help you with:\n- **Managing shifts** and assignments\n- **Checking coverage** for specific dates\n- **Creating and moving personnel**\n- **Time-off requests** and approvals\n- **Shift swaps** and standby lists\n- **Sending coverage alerts**\n- **Managing events**\n\nWhat can I do for you today, hon?"
      }]);
    } catch (error) {
      console.error('Error initializing conversation:', error);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || !conversationId || sending) return;
    
    const userMessage = input.trim();
    setInput('');
    
    // Add user message immediately to UI
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    
    setSending(true);
    try {
      const conversation = await base44.agents.getConversation(conversationId);
      await base44.agents.addMessage(conversation, {
        role: 'user',
        content: userMessage
      });
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: 'Oh my, something went wrong there, dear. Could you try that again for me?' 
      }]);
    } finally {
      setSending(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (embedded) {
    return (
      <div className="h-full flex flex-col bg-slate-900">
        <div className="p-4 border-b border-slate-700 flex items-center gap-2 flex-shrink-0">
          <img 
            src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/7e813ab4f_Gemini_Generated_Image_kfbaa3kfbaa3kfba.png"
            alt="Ms. Linda"
            className="w-8 h-8 rounded-full object-cover"
          />
          <h3 className="text-white font-semibold text-sm">Ms. Linda</h3>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 p-4 bg-slate-950/50">
          {messages.length === 0 ? (
            <div className="text-center text-slate-400 py-8">
              <img 
                src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/7e813ab4f_Gemini_Generated_Image_kfbaa3kfbaa3kfba.png"
                alt="Ms. Linda"
                className="w-16 h-16 mx-auto mb-3 rounded-full"
              />
              <p className="text-sm font-medium text-white mb-1">Hello dear! I'm Ms. Linda.</p>
              <p className="text-xs">I'm here to help you with scheduling, coverage alerts, time off, and more.</p>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <img 
                    src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/7e813ab4f_Gemini_Generated_Image_kfbaa3kfbaa3kfba.png"
                    alt="Ms. Linda"
                    className="w-8 h-8 rounded-full object-cover flex-shrink-0 mt-1"
                  />
                )}
                <div
                  className={`max-w-[80%] rounded-lg px-4 py-2 ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-100'
                  }`}
                >
                  {msg.content && (
                    <ReactMarkdown className="text-sm prose prose-sm prose-invert max-w-none">
                      {msg.content}
                    </ReactMarkdown>
                  )}
                  {msg.tool_calls?.map((toolCall, tcIdx) => (
                    <div key={tcIdx} className="mt-2 text-xs">
                      <div className="flex items-center gap-1 text-slate-400">
                        {toolCall.status === 'running' || toolCall.status === 'in_progress' ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : null}
                        <span className="italic">
                          {toolCall.name?.split('.').pop() || 'Processing'}...
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="flex gap-2 p-3 border-t border-slate-700 flex-shrink-0">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask Ms. Linda..."
            className="bg-slate-800 border-slate-700 text-white resize-none text-sm"
            rows={2}
            disabled={sending}
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || sending}
            className="bg-pink-600 hover:bg-pink-700 px-4"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-2xl h-[600px] flex flex-col !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <img 
              src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/7e813ab4f_Gemini_Generated_Image_kfbaa3kfbaa3kfba.png"
              alt="Ms. Linda"
              className="w-8 h-8 rounded-full object-cover"
            />
            Ms. Linda - Scheduling Assistant
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-3 p-4 bg-slate-950/50 rounded-lg">
          {messages.length === 0 ? (
            <div className="text-center text-slate-400 py-8">
              <img 
                src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/7e813ab4f_Gemini_Generated_Image_kfbaa3kfbaa3kfba.png"
                alt="Ms. Linda"
                className="w-16 h-16 mx-auto mb-3 rounded-full"
              />
              <p className="text-lg font-medium text-white mb-1">Hello dear! I'm Ms. Linda.</p>
              <p className="text-sm">I'm here to help you with scheduling, coverage alerts, time off, and more.</p>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <img 
                    src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/7e813ab4f_Gemini_Generated_Image_kfbaa3kfbaa3kfba.png"
                    alt="Ms. Linda"
                    className="w-8 h-8 rounded-full object-cover flex-shrink-0 mt-1"
                  />
                )}
                <div
                  className={`max-w-[80%] rounded-lg px-4 py-2 ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-100'
                  }`}
                >
                  {msg.content && (
                    <ReactMarkdown className="text-sm prose prose-sm prose-invert max-w-none">
                      {msg.content}
                    </ReactMarkdown>
                  )}
                  {msg.tool_calls?.map((toolCall, tcIdx) => (
                    <div key={tcIdx} className="mt-2 text-xs">
                      <div className="flex items-center gap-1 text-slate-400">
                        {toolCall.status === 'running' || toolCall.status === 'in_progress' ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : null}
                        <span className="italic">
                          {toolCall.name?.split('.').pop() || 'Processing'}...
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="flex gap-2 pt-3 border-t border-slate-700">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask Ms. Linda about scheduling..."
            className="bg-slate-800 border-slate-700 text-white resize-none"
            rows={2}
            disabled={sending}
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || sending}
            className="bg-pink-600 hover:bg-pink-700 px-6"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}