import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Send, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';

export default function ProtocolAssistant({ protocolType = 'EMS', isHazMat = false, isFire = false }) {
  const [isOpen, setIsOpen] = useState(false);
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
  isFire ? 'https://media.base44.com/images/public/691e6615851305b0a2ce7c54/9534d0fc2_generated_image.png' :
  'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/82dc2b4a1_8a4056df-f07f-4701-83d6-d1c0b47e2a8f.png';
  const assistantHeader = isHazMat ? '#ca8a04' : isFire ? '#c2410c' : '#1e40af';
  const assistantBorder = isHazMat ? '#eab308' : isFire ? '#f97316' : '#3b82f6';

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
        greeting = "Good day! I'm Jarvis, your " + protocolType + " protocol assistant. I can help you:\n\n- **Answer questions** about specific protocols\n- **Summarize** complex procedures\n- **Find related protocols** for your situation\n\nHow may I be of service?";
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
        content: `Context: The user is browsing ${protocolType} protocols. Search the ProtocolPageIndex entity first (its \`content\` field holds indexed PDF page text) to find exact page content matching the question, then use Protocol for metadata.\n\nUser question: ${userMessage}`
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
          className="fixed bottom-20 md:bottom-6 right-4 z-[9999] w-16 h-16 rounded-full shadow-lg overflow-hidden border-2 bg-slate-900 transition-all hover:scale-105"
          style={{ borderColor: assistantBorder }}>
            <img src={assistantImage} alt={assistantName} className="w-full h-full object-cover" />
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
          className="fixed left-3 right-3 bottom-24 max-h-[72vh] h-[460px] md:left-auto md:right-6 md:bottom-6 md:w-[340px] md:h-[460px] md:max-h-[78vh] z-[9999] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >

            {/* Header */}
            <div className="flex items-center justify-between p-3 shrink-0" style={{ backgroundColor: assistantHeader }}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 border-2 border-white/30">
                  <img src={assistantImage} alt={assistantName} className="w-full h-full object-cover" />
                </div>
                <div>
                  <h3 className="text-white text-sm font-semibold">{assistantName}</h3>
                  <p className="text-white/70 text-xs">{assistantTitle}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={resetChat} className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors" title="New conversation">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  aria-label="Close chat"
                  title="Close"
                  className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-2">
              {messages.map((message, index) =>
            <div key={index} className={message.role === 'user' ? 'flex justify-end' : 'flex flex-col items-start'}>

                  <div
                className={`max-w-[85%] min-w-0 break-words ${
                message.role === 'user' ?
                'bg-indigo-500/20 border border-indigo-500/30 rounded-2xl rounded-tr-sm px-3 py-2 text-white' :
                'bg-slate-800/60 border border-slate-700/50 rounded-xl rounded-tl-sm px-2.5 py-1.5 text-slate-200'}`
                }>

                    {message.role === 'assistant' ?
                <ReactMarkdown
                  className="text-slate-200 text-[13px] leading-snug prose prose-sm prose-invert prose-p:my-0.5 prose-ul:my-0.5 prose-li:my-0 max-w-none whitespace-pre-wrap break-words"
                  components={{
                    p: ({ children }) => <p className="my-0.5">{children}</p>,
                    ul: ({ children }) => <ul className="my-0.5 ml-4 list-disc">{children}</ul>,
                    ol: ({ children }) => <ol className="my-0.5 ml-4 list-decimal">{children}</ol>,
                    li: ({ children }) => <li className="my-0">{children}</li>,
                    strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>
                  }}>

                        {message.content}
                      </ReactMarkdown> :

                <p className="text-white text-sm whitespace-pre-wrap break-words">{message.content}</p>
                }
                  </div>
                </div>
            )}
              {isLoading &&
            <div className="flex items-center gap-2 text-slate-400 text-xs pl-2">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>One moment…</span>
                </div>
            }
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-3 border-t border-slate-700 bg-slate-800/50 shrink-0">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyPress}
                  placeholder={isHazMat ? "Ask about HazMat..." : "Ask about protocols..."}
                  disabled={isLoading}
                  className="flex-1 bg-slate-800/60 border border-slate-700/50 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/50 transition-colors disabled:opacity-50"
                />
                <button
                  onClick={handleSend}
                  disabled={!inputValue.trim() || isLoading}
                  className="px-3 py-2 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-600 text-white disabled:opacity-40 transition-opacity"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        }
      </AnimatePresence>
    </>);

}