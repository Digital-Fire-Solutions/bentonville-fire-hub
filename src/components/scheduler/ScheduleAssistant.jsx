import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Send, Loader2, Bot, Minimize2, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';

export default function ScheduleAssistant() {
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
        agent_name: 'schedule_expert',
        metadata: {
          name: 'Scheduling Assistant'
        }
      });
      setConversationId(conversation.id);

      const greeting = `Hello! I'm your AI scheduling assistant.\n\nI can help you with:\n\n**Shifts & Schedules**\n- View schedules for any date or person\n- Create and modify shift assignments\n- Manage station staffing\n\n**Time Off & Leave**\n- Submit time-off requests\n- Approve/deny requests (admins)\n- Check leave balances\n\n**Shift Swaps**\n- Request shift swaps\n- Approve swap requests\n\n**Events & Calendar**\n- Create training events\n- Schedule standby assignments\n- Add daily notes\n\nWhat would you like to do?`;

      setMessages([{
        role: 'assistant',
        content: greeting
      }]);
    } catch (error) {
      console.error('Error creating conversation:', error);
    }
  };

  const handleSend = async () => {
    if (!inputValue.trim() || isLoading || !conversationId) return;

    const userMessage = inputValue.trim();
    setInputValue('');
    setMessages((prev) => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      const conversation = await base44.agents.getConversation(conversationId);

      const unsubscribe = base44.agents.subscribeToConversation(conversationId, (data) => {
        if (data.messages && data.messages.length > 0) {
          const assistantMessages = data.messages.filter((m) => m.role === 'assistant');
          if (assistantMessages.length > 0) {
            const latestAssistant = assistantMessages[assistantMessages.length - 1];
            setMessages((prev) => {
              const withoutStreaming = prev.filter((m) => !m.isStreaming);
              if (latestAssistant.content && latestAssistant.content !== withoutStreaming[withoutStreaming.length - 1]?.content) {
                return [...prev.filter((m) => !m.isStreaming), {
                  role: 'assistant',
                  content: latestAssistant.content,
                  isStreaming: true
                }];
              }
              return prev;
            });
          }
        }
      });

      await base44.agents.addMessage(conversation, {
        role: 'user',
        content: userMessage
      });

      setTimeout(() => {
        unsubscribe();
        setMessages((prev) => prev.map((m) => ({ ...m, isStreaming: false })));
        setIsLoading(false);
      }, 2000);

    } catch (error) {
      console.error('Error sending message:', error);
      setMessages((prev) => [...prev, {
        role: 'assistant',
        content: 'I encountered an error processing your request. Please try again.'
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
      {/* Floating Button */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            onClick={() => setIsOpen(true)}
            className="fixed bottom-6 right-6 z-[9999] w-16 h-16 bg-gradient-to-br from-indigo-600 to-purple-700 shadow-2xl shadow-indigo-500/50 rounded-full flex items-center justify-center transition-all hover:scale-105 border-2 border-white/20"
          >
            <Bot className="w-8 h-8 text-white" />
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
            className={`fixed z-[100] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden ${
              isExpanded ? 'inset-4 md:inset-8' : 'bottom-6 right-6 w-[380px] h-[500px] max-h-[80vh]'
            }`}
          >
            {/* Header */}
            <div className="p-4 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-indigo-600 to-purple-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
                  <Bot className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-white">Schedule AI</h3>
                  <p className="text-xs text-white/80">Scheduling Assistant</p>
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
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${
                      message.role === 'user'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 border border-slate-700 text-slate-200'
                    }`}
                  >
                    {message.role === 'assistant' ? (
                      <ReactMarkdown
                        className="text-sm prose prose-sm prose-invert max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
                        components={{
                          p: ({ children }) => <p className="my-1">{children}</p>,
                          ul: ({ children }) => <ul className="my-1 ml-4 list-disc">{children}</ul>,
                          ol: ({ children }) => <ol className="my-1 ml-4 list-decimal">{children}</ol>,
                          li: ({ children }) => <li className="my-0.5">{children}</li>,
                          strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>
                        }}
                      >
                        {message.content}
                      </ReactMarkdown>
                    ) : (
                      <p className="text-sm">{message.content}</p>
                    )}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-slate-800 border border-slate-700 rounded-2xl px-4 py-3">
                    <Loader2 className="w-5 h-5 text-slate-400 animate-spin" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-4 border-t border-slate-700 bg-slate-800/50">
              <div className="flex gap-2">
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Ask about scheduling..."
                  className="flex-1 bg-slate-700 border-slate-600 text-white placeholder:text-slate-400"
                  disabled={isLoading}
                />
                <Button
                  onClick={handleSend}
                  disabled={!inputValue.trim() || isLoading}
                  className="px-4 bg-gradient-to-r from-indigo-600 to-purple-700 hover:from-indigo-700 hover:to-purple-800"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
              <button
                onClick={resetChat}
                className="mt-2 text-xs text-slate-500 hover:text-slate-400 transition-colors"
              >
                Start new conversation
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}