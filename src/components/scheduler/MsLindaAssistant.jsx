import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Send, Loader2, Minimize2, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';

export default function MsLindaAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (isOpen && !conversationId) {
      initConversation();
    }
  }, [isOpen]);

  const initConversation = async () => {
    try {
      const conversation = await base44.agents.createConversation({
        agent_name: 'ms_linda',
        metadata: {
          name: 'Ms. Linda - Scheduling Help',
          type: 'scheduling'
        }
      });
      setConversationId(conversation.id);
      setMessages([{
        role: 'assistant',
        content: `Well hello there, dear! I'm Ms. Linda, your scheduling secretary. I've been managing these schedules for more years than I care to admit! ☕\n\nI can help you with:\n\n- **Shift changes** and station assignments\n- **Time-off requests** (vacation, sick leave, personal days)\n- **Shift swaps** between employees  \n- **Staffing coverage** and open shifts\n- **Leave balances** and scheduling questions\n\nWhat can I help you with today, sweetie?\n\nxoxo, Ms. Linda 💕`
      }]);
    } catch (error) {
      console.error('Error creating conversation:', error);
    }
  };

  const handleSend = async () => {
    if (!inputValue.trim() || isLoading || !conversationId) return;

    const userMessage = inputValue.trim();
    setInputValue('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      const conversation = await base44.agents.getConversation(conversationId);
      let responseComplete = false;
      
      const unsubscribe = base44.agents.subscribeToConversation(conversationId, (data) => {
        if (data.messages && data.messages.length > 0) {
          const allMessages = data.messages;
          const lastMessage = allMessages[allMessages.length - 1];
          
          // Check if this is a new assistant message
          if (lastMessage.role === 'assistant' && lastMessage.content) {
            setMessages(prev => {
              // Remove any streaming messages
              const withoutStreaming = prev.filter(m => !m.isStreaming);
              
              // Check if we already have this message
              const lastAssistantMsg = withoutStreaming.filter(m => m.role === 'assistant').pop();
              if (lastAssistantMsg?.content !== lastMessage.content) {
                return [...withoutStreaming, { 
                  role: 'assistant', 
                  content: lastMessage.content,
                  tool_calls: lastMessage.tool_calls,
                  isStreaming: true 
                }];
              }
              return prev;
            });
            
            // Check if message is complete (no pending tool calls)
            if (!lastMessage.tool_calls || lastMessage.tool_calls.every(tc => tc.status === 'completed' || tc.status === 'success' || tc.status === 'failed' || tc.status === 'error')) {
              responseComplete = true;
            }
          }
        }
      });

      await base44.agents.addMessage(conversation, {
        role: 'user',
        content: userMessage
      });

      // Wait for response to complete
      const checkComplete = setInterval(() => {
        if (responseComplete) {
          clearInterval(checkComplete);
          unsubscribe();
          setMessages(prev => prev.map(m => ({ ...m, isStreaming: false })));
          setIsLoading(false);
        }
      }, 300);
      
      // Timeout after 30 seconds
      setTimeout(() => {
        clearInterval(checkComplete);
        unsubscribe();
        setMessages(prev => prev.map(m => ({ ...m, isStreaming: false })));
        setIsLoading(false);
      }, 30000);

    } catch (error) {
      console.error('Error sending message:', error);
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: 'Oh dear, I seem to be having some technical difficulties. Could you try that again, sweetie?' 
      }]);
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const resetChat = () => {
    setConversationId(null);
    setMessages([]);
    initConversation();
  };

  return (
    <>
      {/* Floating Button - Higher z-index than messenger */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            onClick={() => setIsOpen(true)}
            className="fixed bottom-6 right-6 z-[10001] rounded-full shadow-2xl shadow-pink-500/50 transition-all hover:scale-105 border-4 border-pink-400 overflow-hidden w-20 h-20 bg-white"
          >
            <img 
              src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/bd9daf8d8_unnamed.jpg" 
              alt="Ms. Linda"
              className="w-full h-full object-cover"
            />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed z-[10001] bg-gradient-to-br from-slate-900 to-slate-800 border-2 border-pink-500/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden ${
              isExpanded 
                ? 'inset-4 md:inset-8' 
                : 'bottom-6 right-6 w-[400px] h-[550px] max-h-[80vh]'
            }`}
          >
            {/* Header */}
            <div className="p-4 border-b border-pink-500/30 flex items-center justify-between bg-gradient-to-r from-pink-600 to-rose-600">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-white overflow-hidden shadow-lg border-2 border-white/50">
                  <img 
                    src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/bd9daf8d8_unnamed.jpg" 
                    alt="Ms. Linda"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <h3 className="font-bold text-white text-lg">Ms. Linda</h3>
                  <p className="text-xs text-pink-100">Scheduling Secretary</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="p-2 hover:bg-white/20 rounded-lg transition-colors text-white"
                >
                  {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-2 hover:bg-white/20 rounded-lg transition-colors text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gradient-to-b from-slate-900/50 to-slate-800/50">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                      message.role === 'user'
                        ? 'bg-gradient-to-br from-pink-600 to-rose-600 text-white shadow-lg'
                        : 'bg-white/95 border-2 border-pink-200 text-slate-800 shadow-lg'
                    }`}
                  >
                    {message.role === 'assistant' ? (
                      <ReactMarkdown 
                        className="text-sm prose prose-sm prose-slate max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
                        components={{
                          p: ({ children }) => <p className="my-1.5 leading-relaxed">{children}</p>,
                          ul: ({ children }) => <ul className="my-2 ml-4 list-disc space-y-1">{children}</ul>,
                          ol: ({ children }) => <ol className="my-2 ml-4 list-decimal space-y-1">{children}</ol>,
                          li: ({ children }) => <li className="my-0.5">{children}</li>,
                          strong: ({ children }) => <strong className="font-bold text-pink-700">{children}</strong>,
                        }}
                      >
                        {message.content}
                      </ReactMarkdown>
                    ) : (
                      <p className="text-sm leading-relaxed">{message.content}</p>
                    )}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-white/95 border-2 border-pink-200 rounded-2xl px-4 py-3 shadow-lg">
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 text-pink-600 animate-spin" />
                      <span className="text-xs text-slate-600 italic">Ms. Linda is typing...</span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-4 border-t border-pink-500/30 bg-gradient-to-r from-slate-800 to-slate-900">
              <div className="flex gap-2">
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Ask Ms. Linda about scheduling..."
                  className="flex-1 bg-slate-700 border-pink-500/30 text-white placeholder:text-slate-400 focus:border-pink-500"
                  disabled={isLoading}
                />
                <Button
                  onClick={handleSend}
                  disabled={!inputValue.trim() || isLoading}
                  className="px-4 bg-gradient-to-br from-pink-600 to-rose-600 hover:from-pink-700 hover:to-rose-700"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
              <button
                onClick={resetChat}
                className="mt-2 text-xs text-pink-400 hover:text-pink-300 transition-colors"
              >
                Start fresh conversation
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}