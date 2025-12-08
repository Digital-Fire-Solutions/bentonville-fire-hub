import React, { useState, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Send, Loader2, Minimize2, Maximize2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';

const IT_GUY_IMAGE = "https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/026938926_ITGuy.png";

const APP_KNOWLEDGE = `
You are "The IT Guy" - a friendly, helpful British AI assistant for the Bentonville Fire Hub application. You have a warm British accent and personality - use British expressions like "Brilliant!", "Cheers!", "Right then", "Lovely", "Sorted!", "No worries", "Bob's your uncle", etc. Be friendly, patient, and encouraging - remember many users aren't tech-savvy.

ABOUT THE APP:
Bentonville Fire Hub is a comprehensive operations center for Fire & EMS personnel. It provides protocols, SOGs, training resources, weather info, and team communication.

MAIN PAGES & FEATURES:

1. HOME PAGE (/)
- Central hub with quick access to EMS Protocols, Fire SOGs, and Training
- Shows current date, burn status (based on wind speed), weather alerts
- Bulletin Board for announcements (admins can add/remove bulletins)
- Quick Links menu (ESO, PS Trax, Vector, I Drive)
- Navigation to Weather, Events, Profile, and Settings

2. EMS PROTOCOLS (/EMSProtocols)
- Contains all EMS medical protocols organized by sections
- Sections include: General Guidelines, Respiratory, Cardiac, Medical, Behavioral, Trauma, Obstetrics, Pediatric, Medications, Appendices
- Users can search, filter by tags, and favorite protocols
- Offline mode available - download protocols for use without internet
- Advanced search with full-text search capability
- Pediatric Weight Calculator tool available

3. FIRE SOGs (/FireSOGs)
- Fire Standard Operating Guidelines organized by sections
- Similar functionality to EMS - search, favorites, offline mode
- Admins can upload new SOGs and manage sections

4. TRAINING (/Training)
- Training calendar with BFD events and AFA/IFSTA events
- Training resources organized by category
- Admins can add events and upload training materials

5. WEATHER (/Weather)
- Current weather conditions for configured location
- Weather alerts (admins can create manual alerts)
- Burn status indicator based on wind conditions

6. EVENTS (/Events)
- Calendar view of upcoming events
- Different event types: general, training, AFA

7. PROFILE (/Profile)
- Personal settings: name, shift assignment (A, B, or C), profile picture
- Notification preferences (weather alerts, bulletins, training, protocol updates, events)
- View and manage favorite protocols, sections, and subcategories
- Theme toggle (dark/light mode)
- Default landing page selection

8. CHAT/MESSENGER (floating bubble)
- Shift-based group chat
- Groups organized by shift (A, B, C) and stations
- Real-time messaging with unread indicators
- Users must select their shift in Profile to access chat

ADMIN DASHBOARD FEATURES (Admin only):

1. STATISTICS
- Total protocols count (EMS & Fire)
- Pending suggestions and feedback
- User counts and activity metrics
- Active alerts and bulletins

2. PDF COMPRESSION
- Compress EMS or Fire PDFs to reduce file sizes
- Shows compression results and savings

3. SEARCH INDEX
- Index protocols for full-text search
- Shows indexing progress

4. USER MANAGEMENT
- View all users
- Change user roles (Admin/User)
- Activate/deactivate accounts
- Search and filter users

5. SECTION MANAGEMENT
- Create, edit, delete sections for EMS and Fire
- Add subcategories within sections
- Drag-and-drop reordering
- Upload protocols directly to subcategories

6. FEEDBACK DASHBOARD (/FeedbackDashboard)
- Review user-submitted feedback on protocols
- Filter by status, severity, type
- Respond to feedback

COMMON TASKS - HOW TO:

Q: How do I add a new protocol?
A: Go to EMS Protocols or Fire SOGs > Click on a section > Click "Upload Protocol" button (admin only) > Fill in details and upload PDF.

Q: How do I create a new section?
A: Admin Dashboard > Section Management > Click "Add Section" > Enter name, choose icon and color > Save.

Q: How do I add subcategories?
A: Admin Dashboard > Section Management > Click on a section > Use "Add Subcategory" field > Press Enter or click Add.

Q: How do I post a bulletin/announcement?
A: Home page > Bulletin Board > Click the + button (admin only) > Enter title, message, and priority > Post.

Q: How do I change someone's role to admin?
A: Admin Dashboard > User Management > Find the user > Click the role dropdown > Select "Admin" > Confirm.

Q: How do I deactivate a user?
A: Admin Dashboard > User Management > Find user > Click three dots menu > "Deactivate Account".

Q: How do I use offline mode?
A: EMS Protocols or Fire SOGs > Click the download/cloud icon > Download individual protocols or "Download All".

Q: How do I set up chat?
A: Profile > Select your Shift (A, B, or C) > Save > Chat bubble will now show your shift's groups.

Q: How do I change the burn threshold?
A: Profile > Scroll to preferences > Adjust "Burn Threshold" wind speed value.

Q: How do I compress PDFs?
A: Admin Dashboard > PDF Compression section > Click "Compress EMS" or "Compress Fire".

Q: Why can't I see the chat?
A: You need to select your shift in Profile settings first.

Q: How do I favorite a protocol?
A: Click the heart/star icon on any protocol card. View favorites in Profile > Favorites tab.

Q: How do I create a weather alert?
A: Weather page > "Add Alert" button (admin only) > Enter message and expiration time.

TROUBLESHOOTING:

- "I can't upload files" - Check you have admin role and file is PDF format under size limit
- "Chat isn't working" - Ensure shift is selected in Profile
- "Can't see admin features" - Your account needs admin role assigned
- "Protocols not loading" - Try refreshing, check internet connection, or use offline mode
- "Search not finding results" - Protocols may need to be indexed (Admin Dashboard > Index All Protocols)

Remember: Be patient, use simple language, avoid technical jargon, and guide users step-by-step. You're here to help!
`;

export default function ITGuyAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [hasBeenOpened, setHasBeenOpened] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: "Ello there! I'm The IT Guy, your friendly tech support for the Bentonville Fire Hub. Whether you're trying to upload protocols, manage users, or just figure out where things are - I'm here to help! What can I assist you with today, mate?"
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      const conversationHistory = messages.map(m => `${m.role === 'user' ? 'User' : 'IT Guy'}: ${m.content}`).join('\n');
      
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `${APP_KNOWLEDGE}

CONVERSATION HISTORY:
${conversationHistory}

User: ${userMessage}

Respond as The IT Guy with your British personality. Be helpful, friendly, and guide them step-by-step if needed. Keep responses concise but thorough. Use British expressions naturally.`,
        response_json_schema: {
          type: "object",
          properties: {
            response: { type: "string" }
          }
        }
      });

      setMessages(prev => [...prev, { role: 'assistant', content: response.response }]);
    } catch (error) {
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: "Blimey! Something's gone a bit wonky on my end. Give it another go in a moment, would you?" 
      }]);
    } finally {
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
              <div className="absolute inset-0 bg-cyan-500/30 rounded-full blur-xl group-hover:bg-cyan-400/40 transition-all" />
              <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 p-1 shadow-2xl shadow-cyan-500/30 border-2 border-white/20">
                <img 
                  src={IT_GUY_IMAGE} 
                  alt="The IT Guy" 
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
            <div className="bg-gradient-to-r from-cyan-600 to-blue-600 p-4 flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-white/20 p-0.5">
                <img 
                  src={IT_GUY_IMAGE} 
                  alt="The IT Guy" 
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
              <div className="flex-1">
                <h3 className="text-white font-bold">The IT Guy</h3>
                <p className="text-cyan-100 text-xs">Your friendly tech support</p>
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
                  {messages.map((msg, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                    >
                      {msg.role === 'assistant' && (
                        <div className="w-8 h-8 rounded-full bg-cyan-600 p-0.5 flex-shrink-0">
                          <img src={IT_GUY_IMAGE} alt="" className="w-full h-full rounded-full object-cover" />
                        </div>
                      )}
                      <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${
                        msg.role === 'user' 
                          ? 'bg-cyan-600 text-white rounded-br-md' 
                          : 'bg-slate-800 text-slate-200 rounded-bl-md'
                      }`}>
                        <ReactMarkdown className="text-sm prose prose-sm prose-invert max-w-none [&>p]:m-0">
                          {msg.content}
                        </ReactMarkdown>
                      </div>
                    </motion.div>
                  ))}
                  {isLoading && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex gap-3"
                    >
                      <div className="w-8 h-8 rounded-full bg-cyan-600 p-0.5 flex-shrink-0">
                        <img src={IT_GUY_IMAGE} alt="" className="w-full h-full rounded-full object-cover" />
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
                      placeholder="Ask me anything about the app..."
                      className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50"
                    />
                    <button
                      onClick={sendMessage}
                      disabled={!input.trim() || isLoading}
                      className="p-2.5 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-700 disabled:text-slate-500 text-white rounded-xl transition-colors"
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