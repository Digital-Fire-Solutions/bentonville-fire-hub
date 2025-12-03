import React, { useState, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useOfflineProtocols } from './OfflineManager';
import { X, Send, Loader2, WifiOff, Minimize2, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';

export default function OfflineJarvis({ protocolType = 'EMS' }) {
  const { isOnline, offlineProtocols, offlineIndex } = useOfflineProtocols();
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      const offlineCount = offlineIndex.filter(p => p.type === protocolType).length;
      setMessages([{
        role: 'assistant',
        content: isOnline 
          ? `Good day! I'm Jarvis, your ${protocolType} protocol assistant. I have access to all protocols. How may I assist you?`
          : `I'm operating in **offline mode**. I have access to ${offlineCount} downloaded ${protocolType} protocols.\n\nI can help you:\n- Search through downloaded protocols\n- Answer questions based on cached content\n- Find specific information\n\n*Note: My capabilities are limited to downloaded content only.*`
      }]);
    }
  }, [isOpen, isOnline, protocolType]);

  const searchOfflineProtocols = (query) => {
    const queryLower = query.toLowerCase();
    const results = [];

    Object.values(offlineProtocols).forEach(protocol => {
      if (protocol.type !== protocolType) return;
      
      let score = 0;
      const matches = [];

      // Check title
      if (protocol.title.toLowerCase().includes(queryLower)) {
        score += 10;
        matches.push(`Title: ${protocol.title}`);
      }

      // Check section
      if (protocol.section.toLowerCase().includes(queryLower)) {
        score += 5;
        matches.push(`Section: ${protocol.section}`);
      }

      // Check indexed content if available
      if (protocol.indexData) {
        if (protocol.indexData.keywords?.some(k => k.toLowerCase().includes(queryLower))) {
          score += 8;
          matches.push('Matched keywords');
        }
        if (protocol.indexData.content_text?.toLowerCase().includes(queryLower)) {
          score += 3;
          // Extract snippet around match
          const idx = protocol.indexData.content_text.toLowerCase().indexOf(queryLower);
          const start = Math.max(0, idx - 50);
          const end = Math.min(protocol.indexData.content_text.length, idx + query.length + 50);
          const snippet = '...' + protocol.indexData.content_text.slice(start, end) + '...';
          matches.push(`Content: "${snippet}"`);
        }
      }

      if (score > 0) {
        results.push({ protocol, score, matches });
      }
    });

    return results.sort((a, b) => b.score - a.score).slice(0, 5);
  };

  const generateOfflineResponse = (query) => {
    const results = searchOfflineProtocols(query);
    
    if (results.length === 0) {
      return `I couldn't find any relevant information in your downloaded protocols for "${query}".\n\nTry:\n- Using different keywords\n- Downloading more protocols when online\n- Checking if the protocol you need is available offline`;
    }

    let response = `Based on your downloaded protocols, here's what I found:\n\n`;
    
    results.forEach((result, i) => {
      response += `**${i + 1}. ${result.protocol.title}**\n`;
      response += `*${result.protocol.section}${result.protocol.subcategory ? ` > ${result.protocol.subcategory}` : ''}*\n`;
      result.matches.forEach(match => {
        if (match.startsWith('Content:')) {
          response += `${match}\n`;
        }
      });
      response += '\n';
    });

    response += `\n*Showing ${results.length} result(s) from offline protocols. Connect to the internet for full Jarvis capabilities.*`;
    
    return response;
  };

  const handleSend = async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage = inputValue.trim();
    setInputValue('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    if (!isOnline) {
      // Offline mode - search local protocols
      setTimeout(() => {
        const response = generateOfflineResponse(userMessage);
        setMessages(prev => [...prev, { role: 'assistant', content: response }]);
        setIsLoading(false);
      }, 500);
    } else {
      // Online mode - use full Jarvis via agent
      try {
        const conversation = await base44.agents.createConversation({
          agent_name: 'protocol_assistant',
          metadata: { name: `${protocolType} Query`, type: protocolType }
        });

        const unsubscribe = base44.agents.subscribeToConversation(conversation.id, (data) => {
          if (data.messages?.length > 0) {
            const assistantMessages = data.messages.filter(m => m.role === 'assistant');
            if (assistantMessages.length > 0) {
              const latest = assistantMessages[assistantMessages.length - 1];
              if (latest.content) {
                setMessages(prev => {
                  const filtered = prev.filter(m => !m.isStreaming);
                  return [...filtered, { role: 'assistant', content: latest.content, isStreaming: true }];
                });
              }
            }
          }
        });

        await base44.agents.addMessage(conversation, {
          role: 'user',
          content: `Context: User is browsing ${protocolType} protocols.\n\nQuestion: ${userMessage}`
        });

        setTimeout(() => {
          unsubscribe();
          setMessages(prev => prev.map(m => ({ ...m, isStreaming: false })));
          setIsLoading(false);
        }, 2000);
      } catch (error) {
        console.error('Error:', error);
        setMessages(prev => [...prev, { 
          role: 'assistant', 
          content: 'Sorry, I encountered an error. Please try again.' 
        }]);
        setIsLoading(false);
      }
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const accentColor = protocolType === 'EMS' ? 'blue' : 'orange';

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
            className="fixed bottom-6 right-6 z-50 p-4 rounded-full text-white shadow-lg transition-all hover:scale-105"
            style={{ backgroundColor: protocolType === 'EMS' ? '#2563eb' : '#ea580c' }}
          >
            <div className="relative">
              <span className="text-2xl">🎩</span>
              {!isOnline && (
                <WifiOff className="w-4 h-4 absolute -top-1 -right-1 text-amber-400" />
              )}
            </div>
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
            className={`fixed z-50 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden ${
              isExpanded 
                ? 'inset-4 md:inset-8' 
                : 'bottom-6 right-6 w-[380px] h-[500px] max-h-[80vh]'
            }`}
          >
            {/* Header */}
            <div 
              className="p-4 border-b border-slate-700 flex items-center justify-between"
              style={{ backgroundColor: protocolType === 'EMS' ? '#1e40af' : '#c2410c' }}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                  <span className="text-xl">🧐</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-white">Jarvis</h3>
                    {!isOnline && (
                      <span className="text-xs bg-amber-500/30 text-amber-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <WifiOff className="w-3 h-3" /> Offline
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-white/70">{protocolType} Protocol Assistant</p>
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

            {/* Offline banner */}
            {!isOnline && (
              <div className="px-4 py-2 bg-amber-600/20 border-b border-amber-500/30">
                <p className="text-amber-200 text-xs flex items-center gap-2">
                  <WifiOff className="w-3 h-3" />
                  Limited to {offlineIndex.filter(p => p.type === protocolType).length} downloaded protocols
                </p>
              </div>
            )}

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
                        ? 'bg-slate-700 text-white'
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
                          strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
                          em: ({ children }) => <em className="text-slate-400">{children}</em>,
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
                  placeholder={isOnline ? "Ask about protocols..." : "Search offline protocols..."}
                  className="flex-1 bg-slate-700 border-slate-600 text-white placeholder:text-slate-400"
                  disabled={isLoading}
                />
                <Button
                  onClick={handleSend}
                  disabled={!inputValue.trim() || isLoading}
                  className="px-3"
                  style={{ backgroundColor: protocolType === 'EMS' ? '#2563eb' : '#ea580c' }}
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}