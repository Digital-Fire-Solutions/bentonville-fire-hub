import React, { useState, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Send, Loader2, Minimize2, Maximize2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';

const MS_LINDA_IMAGE = "https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/7e813ab4f_Gemini_Generated_Image_kfbaa3kfbaa3kfba.png";

const FunctionDisplay = ({ toolCall }) => {
  const [expanded, setExpanded] = useState(false);
  const name = toolCall?.name || 'Function';
  const status = toolCall?.status || 'pending';
  const results = toolCall?.results;
  
  const parsedResults = (() => {
    if (!results) return null;
    try {
      return typeof results === 'string' ? JSON.parse(results) : results;
    } catch {
      return results;
    }
  })();
  
  const isError = results && (
    (typeof results === 'string' && /error|failed/i.test(results)) ||
    (parsedResults?.success === false)
  );
  
  const statusConfig = {
    pending: { color: 'text-slate-400', text: 'Pending' },
    running: { color: 'text-pink-500', text: 'Working on it...', spin: true },
    in_progress: { color: 'text-pink-500', text: 'Working on it...', spin: true },
    completed: isError ? 
      { color: 'text-red-500', text: 'Failed' } : 
      { color: 'text-green-600', text: 'Done!' },
    success: { color: 'text-green-600', text: 'Done!' },
    failed: { color: 'text-red-500', text: 'Failed' },
    error: { color: 'text-red-500', text: 'Failed' }
  }[status] || { color: 'text-slate-500', text: '' };
  
  const formattedName = name.split('.').reverse().join(' ').toLowerCase();
  
  return (
    <div className="mt-2 text-xs">
      <button
        onClick={() => setExpanded(!expanded)}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all ${
          expanded ? "bg-pink-50 border-pink-300" : "bg-white border-slate-200"
        } hover:bg-pink-50`}
      >
        {statusConfig.spin && <Loader2 className="h-3 w-3 text-pink-500 animate-spin" />}
        <span className="text-slate-700">{formattedName}</span>
        {statusConfig.text && (
          <span className={statusConfig.color}>
            • {statusConfig.text}
          </span>
        )}
      </button>
      
      {expanded && !statusConfig.spin && (
        <div className="mt-1.5 ml-3 pl-3 border-l-2 border-slate-200 space-y-2">
          {toolCall.arguments_string && (
            <div>
              <div className="text-xs text-slate-500 mb-1">Parameters:</div>
              <pre className="bg-slate-50 rounded-md p-2 text-xs text-slate-600 whitespace-pre-wrap">
                {(() => {
                  try {
                    return JSON.stringify(JSON.parse(toolCall.arguments_string), null, 2);
                  } catch {
                    return toolCall.arguments_string;
                  }
                })()}
              </pre>
            </div>
          )}
          {parsedResults && (
            <div>
              <div className="text-xs text-slate-500 mb-1">Result:</div>
              <pre className="bg-slate-50 rounded-md p-2 text-xs text-slate-600 whitespace-pre-wrap max-h-48 overflow-auto">
                {typeof parsedResults === 'object' ? 
                  JSON.stringify(parsedResults, null, 2) : parsedResults}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const MessageBubble = ({ message }) => {
  const isUser = message.role === 'user';
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
    >
      {!isUser && (
        <div className="w-8 h-8 rounded-full bg-pink-600 p-0.5 flex-shrink-0">
          <img src={MS_LINDA_IMAGE} alt="" className="w-full h-full rounded-full object-cover" />
        </div>
      )}
      <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${
        isUser 
          ? 'bg-pink-600 text-white rounded-br-md' 
          : 'bg-slate-800 text-slate-200 rounded-bl-md'
      }`}>
        {message.content && (
          <ReactMarkdown className="text-sm prose prose-sm prose-invert max-w-none [&>p]:m-0">
            {message.content}
          </ReactMarkdown>
        )}
        {message.tool_calls?.length > 0 && (
          <div className="space-y-1 mt-2">
            {message.tool_calls.map((toolCall, idx) => (
              <FunctionDisplay key={idx} toolCall={toolCall} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default function MsLindaAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [hasBeenOpened, setHasBeenOpened] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (isOpen && !conversationId) {
      initConversation();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!conversationId) return;

    const unsubscribe = base44.agents.subscribeToConversation(conversationId, (data) => {
      if (data.messages && data.messages.length > 0) {
        setMessages(data.messages);
        
        // Check if we should turn off loading
        const lastMessage = data.messages[data.messages.length - 1];
        const hasActiveTools = lastMessage.tool_calls?.some(tc => 
          tc.status === 'running' || tc.status === 'in_progress' || tc.status === 'pending'
        );
        
        // Turn off loading if assistant has responded and no tools are running
        if (lastMessage.role === 'assistant' && !hasActiveTools) {
          setIsLoading(false);
        }
      }
    });

    return () => unsubscribe();
  }, [conversationId]);

  const initConversation = async () => {
    try {
      const conversation = await base44.agents.createConversation({
        agent_name: 'ms_linda',
        metadata: {
          name: 'Scheduler Chat',
          description: 'Chat with Ms. Linda'
        }
      });
      setConversationId(conversation.id);
    } catch (error) {
      console.error('Error initializing conversation:', error);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || isLoading || !conversationId) return;

    const userMessage = input.trim();
    setInput('');
    setIsLoading(true);

    try {
      const conversation = await base44.agents.getConversation(conversationId);
      await base44.agents.addMessage(conversation, {
        role: 'user',
        content: userMessage
      });
      
      // Wait a moment for the subscription to pick up the message
      setTimeout(() => {
        // If still loading after 30 seconds, something went wrong
        setTimeout(() => {
          if (isLoading) {
            setIsLoading(false);
          }
        }, 30000);
      }, 100);
    } catch (error) {
      console.error('Error sending message:', error);
      const conversation = await base44.agents.getConversation(conversationId);
      setMessages(conversation.messages || []);
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: "Oh dear, I seem to be having trouble. The error was: " + (error.message || "Unknown error") 
      }]);
      setIsLoading(false);
    }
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
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => { setIsOpen(true); setHasBeenOpened(true); }}
            className="fixed bottom-6 right-6 z-[9999] group"
          >
            <div className="relative">
              <div className="absolute inset-0 bg-pink-500/30 rounded-full blur-xl group-hover:bg-pink-400/40 transition-all" />
              <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-pink-500 to-pink-600 p-1 shadow-2xl shadow-pink-500/30 border-2 border-white/20">
                <img 
                  src={MS_LINDA_IMAGE} 
                  alt="Ms. Linda" 
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
              {!hasBeenOpened && (
                <div className="absolute -top-1 -right-1 w-5 h-5 bg-green-500 rounded-full border-2 border-slate-900 flex items-center justify-center">
                  <span className="text-[8px] text-white font-bold">?</span>
                </div>
              )}
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 100, scale: 0.9 }}
            animate={{ 
              opacity: 1, 
              y: 0, 
              scale: 1,
              height: isMinimized ? 'auto' : '500px'
            }}
            exit={{ opacity: 0, y: 100, scale: 0.9 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed bottom-6 right-6 z-[9999] w-[380px] bg-slate-900/95 backdrop-blur-xl rounded-2xl border border-white/10 shadow-2xl shadow-black/40 overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-pink-600 to-pink-700 p-4 flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-white/20 p-0.5">
                <img 
                  src={MS_LINDA_IMAGE} 
                  alt="Ms. Linda" 
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
              <div className="flex-1">
                <h3 className="text-white font-bold">Ms. Linda</h3>
                <p className="text-pink-100 text-xs">Scheduling Secretary</p>
              </div>
              <div className="flex gap-1">
                <button 
                  onClick={() => setIsMinimized(!isMinimized)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                  {isMinimized ? <Maximize2 className="w-4 h-4 text-white" /> : <Minimize2 className="w-4 h-4 text-white" />}
                </button>
                <button 
                  onClick={() => setIsOpen(false)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <X className="w-4 h-4 text-white" />
                </button>
              </div>
            </div>

            {!isMinimized && (
              <>
                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {messages.length === 0 && !isLoading && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-center py-8"
                    >
                      <div className="w-20 h-20 rounded-full bg-pink-600/20 p-1 mx-auto mb-4">
                        <img 
                          src={MS_LINDA_IMAGE} 
                          alt="Ms. Linda" 
                          className="w-full h-full rounded-full object-cover"
                        />
                      </div>
                      <h4 className="text-white font-semibold mb-2">Hello dear! I'm Ms. Linda</h4>
                      <p className="text-slate-400 text-sm">Your scheduling secretary. I can help you manage shifts, time off, coverage alerts, and more.</p>
                    </motion.div>
                  )}
                  {messages.map((msg, idx) => (
                    <MessageBubble key={idx} message={msg} />
                  ))}
                  {isLoading && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex gap-3"
                    >
                      <div className="w-8 h-8 rounded-full bg-pink-600 p-0.5 flex-shrink-0">
                        <img src={MS_LINDA_IMAGE} alt="" className="w-full h-full rounded-full object-cover" />
                      </div>
                      <div className="bg-slate-800 rounded-2xl rounded-bl-md px-4 py-3">
                        <div className="flex gap-1">
                          <span className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <span className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <span className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                      </div>
                    </motion.div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <div className="p-4 border-t border-slate-700/50">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                      placeholder="Ask me about scheduling..."
                      className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-pink-500/50"
                    />
                    <button
                      onClick={sendMessage}
                      disabled={!input.trim() || isLoading}
                      className="p-2.5 bg-pink-600 hover:bg-pink-500 disabled:bg-slate-700 disabled:text-slate-500 text-white rounded-xl transition-colors"
                    >
                      {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}