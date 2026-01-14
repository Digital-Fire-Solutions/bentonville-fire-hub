import React, { useState, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Send, Loader2, Calendar, Minimize2, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';

export default function SchedulerAssistant() {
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
      const greeting = `Good day. I am your scheduling assistant, here to help you manage shifts, time-off requests, swaps, and all scheduling operations.\n\nI can assist with:\n\n**Schedules & Shifts**\n- View who's working when\n- Check shift assignments\n- Find coverage gaps\n\n**Time Off & Leave**\n- Check time-off requests\n- View leave balances\n- Find coverage for absences\n\n**Shift Operations**\n- Review shift swaps\n- Check callback lists\n- View standby assignments\n\n**Events & Calendar**\n- Review scheduled events\n- Check training dates\n- View important dates\n\nHow may I assist you today?`;
      
      setMessages([{
        role: 'assistant',
        content: greeting
      }]);
    }
  }, [isOpen]);

  const handleSend = async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage = inputValue.trim();
    setInputValue('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      // Fetch relevant scheduling data for context
      const [shifts, stations, timeOff, events, users] = await Promise.all([
        base44.entities.EmployeeShift.list('-start_date', 100),
        base44.entities.Station.filter({ is_active: true }),
        base44.entities.TimeOffRequest.list('-created_date', 50),
        base44.entities.Event.list('-date', 20),
        base44.entities.User.list()
      ]);

      const contextData = {
        shifts: shifts.map(s => ({
          employee: s.employee_name,
          shift_type: s.shift_type,
          station: stations.find(st => st.id === s.station)?.name || s.station,
          date: s.start_date,
          role: s.role
        })),
        timeOff: timeOff.filter(t => t.status === 'pending' || t.status === 'approved').map(t => ({
          employee: t.employee_name,
          type: t.leave_type,
          dates: `${t.start_date} to ${t.end_date}`,
          status: t.status
        })),
        events: events.map(e => ({
          title: e.title,
          date: e.date,
          time: e.time,
          location: e.location,
          type: e.type
        })),
        stations: stations.map(s => ({ name: s.name, number: s.number }))
      };

      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a professional scheduling assistant for a fire department. Speak in a refined, helpful manner.

Current Scheduling Data:
- Recent Shifts (last 100): ${JSON.stringify(contextData.shifts.slice(0, 30))}
- Pending/Approved Time Off: ${JSON.stringify(contextData.timeOff)}
- Upcoming Events: ${JSON.stringify(contextData.events)}
- Stations: ${JSON.stringify(contextData.stations)}

User Question: ${userMessage}

Provide a helpful, accurate answer based on the scheduling data above. If the data doesn't fully answer the question, explain what information you have and what might be missing. Be specific about dates, names, and details. If asked about future schedules beyond what's in the data, note that limitation.

Format your response clearly with:
- Direct answers to their question
- Relevant details from the schedule
- Any important notes or considerations`,
        response_json_schema: {
          type: "object",
          properties: {
            answer: { type: "string", description: "The complete answer" }
          }
        }
      });

      const responseContent = result.answer || result;
      setMessages(prev => [...prev, { role: 'assistant', content: responseContent }]);
      setIsLoading(false);

    } catch (error) {
      console.error('Error:', error);
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: 'I apologize, but I encountered an error accessing the scheduling data. Please try again.' 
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
            <Calendar className="w-8 h-8 text-white" />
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
                  <Calendar className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-white">Schedule Assistant</h3>
                  <p className="text-xs text-white/80">Scheduling & Shift Management</p>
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
                          p: ({ children }) => <p className="my-1 leading-relaxed">{children}</p>,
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
                  placeholder="Ask about schedules, shifts, time off..."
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
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}