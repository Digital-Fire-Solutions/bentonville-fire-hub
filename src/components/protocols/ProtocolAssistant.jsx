import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Send, Loader2, MessageSquare, Minimize2, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';

export default function ProtocolAssistant({ protocolType = 'EMS', isHazMat = false, isFire = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const messagesEndRef = useRef(null);

  const agentName = isHazMat ? 'captain_cold' : isFire ? 'fire_assistant' : 'protocol_assistant';
  const assistantName = isHazMat ? 'Captain Cold' : isFire ? 'Captain Query' : 'Jarvis';
  const assistantTitle = isHazMat ? 'HazMat Specialist' : isFire ? 'Fire SOG Assistant' : 'Protocol Assistant';
  const assistantImage = isHazMat ?
  'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/cb702d170_Gemini_Generated_Image_mmylv5mmylv5mmyl.png' :
  isFire ? 'https://images.unsplash.com/photo-1614032686163-bdc24c13d0b6?w=150&h=150&fit=crop&crop=face' :
  'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/82dc2b4a1_8a4056df-f07f-4701-83d6-d1c0b47e2a8f.png';
  const assistantColor = isHazMat ? 'from-yellow-600 to-yellow-700' : isFire ? 'from-orange-600 to-red-700' : 'from-blue-600 to-indigo-700';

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
        agent_name: agentName,
        metadata: {
          name: assistantName,
          protocol_type: protocolType
        }
      });
      setConversationId(conversation.id);

      let greeting;
      if (isHazMat) {
        greeting = `Captain Cold here. Former Marine, 30 years in the fire service, specializing in HazMat operations.\n\nI can help you with:\n\n- **ERG lookups** - Guide numbers, isolation distances, protective actions\n- **Chemical identification** - Placard numbers, UN/NA codes, material properties\n- **Tactical operations** - Approach routes, decon procedures, PPE requirements\n- **Incident command** - Scene size-up, resource needs, safety zones\n\nI reference the 2024 ERG first, then our SOGs, then pull from my 30 years of experience. What's the situation, Marine?`;
      } else if (isFire) {
        greeting = `Hey there, buddy! Captain Query here, wicked glad you stopped by.\n\nI can help you with:\n\n- **Fire SOG lookups** - Find any standard operating guideline\n- **Procedures** - Step-by-step tactical guidance\n- **Policy questions** - Department rules and regs\n\nJust ask away, kid. I'll search the indexed SOGs and get you the right answer, wicked fast.`;
      } else {
        greeting = `Good day! I'm Jarvis, your ${protocolType} protocol assistant. I can help you:\n\n- **Answer questions** about specific protocols\n- **Summarize** complex procedures\n- **Find related protocols** for your situation\n\nHow may I be of service?`;, your ${protocolType} protocol assistant. I can help you:\n\n- **Answer questions** about specific protocols\n- **Summarize** complex procedures\n- **Find related protocols** for your situation\n\nHow may I be of service?`;
      }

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

      // Subscribe to updates for streaming
      const unsubscribe = base44.agents.subscribeToConversation(conversationId, (data) => {
        if (data.messages && data.messages.length > 0) {
          const assistantMessages = data.messages.filter((m) => m.role === 'assistant');
          if (assistantMessages.length > 0) {
            const latestAssistant = assistantMessages[assistantMessages.length - 1];
            setMessages((prev) => {
              const withoutStreaming = prev.filter((m) => !m.isStreaming);
              const userMsgs = withoutStreaming.filter((m) => m.role === 'user');
              const existingAssistant = withoutStreaming.filter((m) => m.role === 'assistant' && !m.isStreaming);

              // Check if this is a new message
              if (latestAssistant.content && latestAssistant.content !== existingAssistant[existingAssistant.length - 1]?.content) {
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
        content: `Context: The user is browsing ${protocolType} protocols. Please search the Protocol entity to find relevant information.\n\nUser question: ${userMessage}`
      });

      // Wait a moment then unsubscribe and finalize
      setTimeout(() => {
        unsubscribe();
        setMessages((prev) => prev.map((m) => ({ ...m, isStreaming: false })));
        setIsLoading(false);
      }, 2000);

    } catch (error) {
      console.error('Error sending message:', error);
      setMessages((prev) => [...prev, {
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.'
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
        {!isOpen &&
        <motion.button
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          onClick={() => setIsOpen(true)} 
          className={`bg-gradient-to-br mx-1 my-1 rounded-full fixed bottom-20 md:bottom-6 right-6 z-[9999] w-16 h-16 ${assistantColor} shadow-2xl ${isHazMat ? 'shadow-yellow-500/50' : isFire ? 'shadow-orange-500/50' : 'shadow-blue-500/50'} flex items-center justify-center transition-all hover:scale-105 border-2 border-white/20`}>


            <img
            src={assistantImage}
            alt={assistantName} className="mx-1 my-1 rounded-full w-14 h-14 object-cover" />


          </motion.button>
        }
      </AnimatePresence>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen &&
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          className={`fixed z-[100] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden ${
          isExpanded ?
          'inset-4 md:inset-8' :
          'bottom-20 md:bottom-6 right-6 w-[380px] h-[500px] max-h-[80vh]'}`
          }>

            {/* Header */}
            <div className={`p-4 border-b border-white/10 flex items-center justify-between bg-gradient-to-r ${assistantColor}`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
                  <img
                  src={assistantImage}
                  alt={assistantName}
                  className="w-10 h-10 rounded-full object-cover" />

                </div>
                <div>
                  <h3 className="font-bold text-white">{assistantName}</h3>
                  <p className="text-xs text-white/80">{assistantTitle}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-2 hover:bg-white/20 rounded-lg transition-colors text-white">

                  {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button
                onClick={() => setIsOpen(false)}
                className="p-2 hover:bg-white/20 rounded-lg transition-colors text-white">

                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((message, index) =>
            <div
              key={index}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>

                  <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${
                message.role === 'user' ?
                'bg-slate-700 text-white' :
                'bg-slate-800 border border-slate-700 text-slate-200'}`
                }>

                    {message.role === 'assistant' ?
                <ReactMarkdown
                  className="text-sm prose prose-sm prose-invert max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
                  components={{
                    p: ({ children }) => <p className="my-1">{children}</p>,
                    ul: ({ children }) => <ul className="my-1 ml-4 list-disc">{children}</ul>,
                    ol: ({ children }) => <ol className="my-1 ml-4 list-decimal">{children}</ol>,
                    li: ({ children }) => <li className="my-0.5">{children}</li>,
                    strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>
                  }}>

                        {message.content}
                      </ReactMarkdown> :

                <p className="text-sm">{message.content}</p>
                }
                  </div>
                </div>
            )}
              {isLoading &&
            <div className="flex justify-start">
                  <div className="bg-slate-800 border border-slate-700 rounded-2xl px-4 py-3">
                    <Loader2 className="w-5 h-5 text-slate-400 animate-spin" />
                  </div>
                </div>
            }
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-4 border-t border-slate-700 bg-slate-800/50">
              <div className="flex gap-2">
                <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={isHazMat ? "Ask about HazMat..." : "Ask about protocols..."}
                className="flex-1 bg-slate-700 border-slate-600 text-white placeholder:text-slate-400"
                disabled={isLoading} />

                <Button
                onClick={handleSend}
                disabled={!inputValue.trim() || isLoading}
                className={`px-4 bg-gradient-to-r ${assistantColor} ${isHazMat ? 'hover:from-yellow-700 hover:to-yellow-800' : isFire ? 'hover:from-orange-700 hover:to-red-800' : 'hover:from-blue-700 hover:to-indigo-800'}`}>

                  <Send className="w-4 h-4" />
                </Button>
              </div>
              <button
              onClick={resetChat}
              className="mt-2 text-xs text-slate-500 hover:text-slate-400 transition-colors">

                Start new conversation
              </button>
            </div>
          </motion.div>
        }
      </AnimatePresence>
    </>);

}