import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Send, Loader2, Mic, Check } from 'lucide-react';
import useSpeechRecognition from '@/hooks/useSpeechRecognition';
import AssistantStarters from '@/components/scheduler/AssistantStarters';
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { linkifyPhones, safeUrlTransform } from '@/utils/phoneLink';

const WELCOME = {
  role: 'assistant',
  content: "Morning, dear. Mrs. Linda here — I keep the roster for this house.\n\n- **Time off** — tell me the dates and I'll file it\n- **Shift swaps** — say who and which shift\n- **Your schedule** — next shifts, leave balance\n- **Coverage** — who's short and where\n\nTell me what you need and I'll enter it straight away.",
};

const LINDA_AVATAR = 'https://base44.app/api/apps/691e6615851305b0a2ce7c54/files/mp/public/691e6615851305b0a2ce7c54/a21c09739_MrsLinda.jpg';

const RUNNING_STATUSES = ['pending', 'running', 'in_progress'];
const POLL_MS = 700;         // backup fetch so a missed live update never loses a reply
const HARD_STOP_MS = 300000; // last-resort unlock so the input can never lock up
const STORAGE_PREFIX = 'mrs-linda-conversation::';

export default function SchedulingAssistantChat({ bubbleClassName = 'bottom-20 md:bottom-6 right-4' }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [storageKey, setStorageKey] = useState(null);
  const messagesEndRef = useRef(null);
  const unsubscribeRef = useRef(null);
  const pollTimerRef = useRef(null);
  const hardTimerRef = useRef(null);
  const latestServerMessagesRef = useRef([]);
  const pendingUserMessageRef = useRef(null);
  const sentMessageRef = useRef(null);
  const messageStoreRef = useRef({ conversationId: null, messages: [] });
  const lastSignatureRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: isLoading ? 'auto' : 'smooth' });
  }, [messages]);

  useEffect(() => () => stopListening(), []);

  // Her thread follows the person, not the page. Keyed by the signed-in user so a shared
  // station tablet never hands one crew member another's conversation.
  useEffect(() => {
    let cancelled = false;
    base44.auth
      .me()
      .then((user) => {
        if (!cancelled) setStorageKey(user?.email ? `${STORAGE_PREFIX}${user.email}` : '');
      })
      .catch(() => {
        if (!cancelled) setStorageKey('');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (isOpen && !conversationId && storageKey !== null) openConversation();
  }, [isOpen, conversationId, storageKey]);

  const stopListening = () => {
    if (unsubscribeRef.current) unsubscribeRef.current();
    unsubscribeRef.current = null;
    clearInterval(pollTimerRef.current);
    pollTimerRef.current = null;
    clearTimeout(hardTimerRef.current);
  };

  // Builds the transcript from the server's own message list so tool call states
  // update live, plus the message the user just sent that the server hasn't echoed yet.
  const buildTranscript = (serverMessages = [], pending = null) => {
    const rendered = serverMessages
      .filter((m) => (m.content || '').trim() || m.tool_calls?.length)
      .map((m) => ({
        key: m.id || `${m.role}-${m.content || ''}`,
        role: m.role,
        content: (m.content || '').trim(),
        tool_calls: m.tool_calls,
      }));
    const echoed = pending && serverMessages.some((m) => m.role === 'user' && m.content === pending);
    const transcript = [WELCOME, ...rendered];
    if (pending && !echoed) transcript.push({ key: 'pending', role: 'user', content: pending });
    return transcript;
  };

  const transcriptSignature = (list = []) =>
    list
      .map((m) => `${m.role}|${m.content}|${(m.tool_calls || []).map((tc) => tc.status).join(',')}`)
      .join('~');

  // She answers in several assistant messages, and the in-between ones are placeholders: blank
  // text with the tool already marked done. Reading any of those as the final answer closed the
  // live feed mid-run, so the rest of her reply only appeared on the next message. A reply now
  // has to sit after our request, carry real text, have no tool still running, and hold that
  // same state across two checks.
  const replyComplete = (serverMessages = []) => {
    const sent = sentMessageRef.current;
    if (!sent) return false;
    let lastUserIndex = -1;
    serverMessages.forEach((m, i) => {
      if (m.role === 'user') lastUserIndex = i;
    });
    const lastUser = lastUserIndex >= 0 ? serverMessages[lastUserIndex] : null;
    if (!lastUser || lastUser.content !== sent) return false;
    const replies = serverMessages.slice(lastUserIndex + 1).filter((m) => m.role === 'assistant');
    if (!replies.length) return false;
    const lastReply = replies[replies.length - 1];
    const hasRunningTool = (lastReply.tool_calls || []).some((tc) => RUNNING_STATUSES.includes(tc.status));
    return (lastReply.content || '').trim().length > 0 && !hasRunningTool;
  };

  const messageSignature = (serverMessages = []) => {
    const last = serverMessages[serverMessages.length - 1] || {};
    const tools = (last.tool_calls || []).map((tc) => tc.status).join(',');
    return `${serverMessages.length}|${last.role || ''}|${(last.content || '').length}|${tools}`;
  };

  // She streams updates over the socket while a slower poll reads the whole thread, and the two
  // views arrive in different shapes. Painting either one straight to the screen made finished
  // bubbles blink out and back. Both now feed one store keyed by message id that only ever grows.
  const applyServerMessages = (id, incoming = []) => {
    if (messageStoreRef.current.conversationId !== id) {
      messageStoreRef.current = { conversationId: id, messages: [] };
    }
    const store = messageStoreRef.current;
    const index = new Map(store.messages.map((m, i) => [m.id, i]));
    incoming.forEach((m) => {
      if (!m?.id) return;
      const at = index.get(m.id);
      if (at === undefined) {
        index.set(m.id, store.messages.length);
        store.messages.push(m);
        return;
      }
      const prev = store.messages[at];
      store.messages[at] = {
        ...prev,
        ...m,
        // A placeholder update must never blank out text already on screen.
        content: (m.content || '').trim() ? m.content : prev.content,
      };
    });
    latestServerMessagesRef.current = store.messages;

    const pending = pendingUserMessageRef.current;
    if (pending && store.messages.some((m) => m.role === 'user' && m.content === pending)) {
      pendingUserMessageRef.current = null;
    }

    const next = buildTranscript(store.messages, pendingUserMessageRef.current);
    const signature = transcriptSignature(next);
    if (signature === lastSignatureRef.current) return;
    lastSignatureRef.current = signature;
    setMessages(next);
  };

  // Fetch the conversation one last time so the finished reply is on screen even when the
  // final live update never landed.
  const settle = async (id) => {
    stopListening();
    pendingUserMessageRef.current = null;
    sentMessageRef.current = null;
    setIsLoading(false);
    if (!id) return;
    try {
      const conversation = await base44.agents.getConversation(id);
      if (conversation?.messages) applyServerMessages(id, conversation.messages);
    } catch {
      // keep whatever is already on screen
    }
  };

  // The poll decides when she is finished; live updates only paint the transcript. That way no
  // single streaming event can end the wait too early.
  const pollUntilDone = (id) => {
    clearInterval(pollTimerRef.current);
    let lastSignature = null;
    let stableTicks = 0;
    pollTimerRef.current = setInterval(async () => {
      let conversation = null;
      try {
        conversation = await base44.agents.getConversation(id);
      } catch {
        return;
      }
      if (!conversation?.messages) return;
      applyServerMessages(id, conversation.messages);

      // Judge completion on the merged thread, never on one view's snapshot.
      const merged = latestServerMessagesRef.current;
      const signature = messageSignature(merged);
      stableTicks = signature === lastSignature ? stableTicks + 1 : 0;
      lastSignature = signature;

      const lastMessage = merged[merged.length - 1] || {};
      const noRunningTool = (lastMessage.tool_calls || []).every(
        (tc) => !RUNNING_STATUSES.includes(tc.status)
      );
      if (replyComplete(merged) && stableTicks >= 1) {
        settle(id);
        return;
      }
      // Nothing has moved and no tool is still working — give the input back rather than holding
      // it on a run that ended on a bare tool step, while still listening in case she continues.
      if (noRunningTool && stableTicks >= 5) setIsLoading(false);
    }, POLL_MS);
  };

  const listen = (id) => {
    stopListening();
    unsubscribeRef.current = base44.agents.subscribeToConversation(id, (data) => {
      if (!data?.messages || !sentMessageRef.current) return;
      applyServerMessages(id, data.messages);
    });
    pollUntilDone(id);
    hardTimerRef.current = setTimeout(() => settle(id), HARD_STOP_MS);
  };

  const remember = (id) => {
    if (storageKey) localStorage.setItem(storageKey, id);
  };

  const createConversation = async () => {
    try {
      const conversation = await base44.agents.createConversation({
        agent_name: 'scheduling_assistant',
        metadata: { name: 'Mrs. Linda' },
      });
      setConversationId(conversation.id);
      messageStoreRef.current = { conversationId: null, messages: [] };
      lastSignatureRef.current = null;
      setMessages([WELCOME]);
      remember(conversation.id);
      return conversation.id;
    } catch (error) {
      console.error('Error creating conversation:', error);
      toast.error('Could not start assistant');
      return null;
    }
  };

  // Pick the thread back up where she left it — home, schedule or training, same conversation.
  const openConversation = async () => {
    const saved = storageKey ? localStorage.getItem(storageKey) : null;
    if (saved) {
      try {
        const conversation = await base44.agents.getConversation(saved);
        if (conversation?.id) {
          setConversationId(conversation.id);
          applyServerMessages(conversation.id, conversation.messages || []);
          return conversation.id;
        }
      } catch {
        // Stale or removed thread — a fresh one starts below.
      }
      localStorage.removeItem(storageKey);
    }
    return createConversation();
  };

  const handleSend = async (text) => {
    const userMessage = (typeof text === 'string' ? text : inputValue).trim();
    if (!userMessage || isLoading) return;

    let id = conversationId;
    if (!id) {
      id = await openConversation();
      if (!id) return;
    }

    setInputValue('');
    setMessages((prev) => [...prev, { role: 'user', content: userMessage }]);
    pendingUserMessageRef.current = userMessage;
    sentMessageRef.current = userMessage;
    setIsLoading(true);
    listen(id);

    try {
      const conversation = await base44.agents.getConversation(id);
      await base44.agents.addMessage(conversation, { role: 'user', content: userMessage });
    } catch (error) {
      console.error('Error sending message:', error);
      stopListening();
      pendingUserMessageRef.current = null;
      sentMessageRef.current = null;
      setMessages((prev) => [...prev, {
        role: 'assistant',
        content: 'Sorry, I could not reach the scheduler. Please try again.',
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

  const { isSupported: voiceSupported, isListening, interimText, start: startVoice, stop: stopVoice } = useSpeechRecognition(handleSend);

  const resetChat = () => {
    stopListening();
    pendingUserMessageRef.current = null;
    sentMessageRef.current = null;
    messageStoreRef.current = { conversationId: null, messages: [] };
    lastSignatureRef.current = null;
    setIsLoading(false);
    if (storageKey) localStorage.removeItem(storageKey);
    setConversationId(null);
    setMessages([WELCOME]);
    createConversation();
  };

  return (
    <>
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            onClick={() => setIsOpen(true)}
            className={`fixed z-[9999] w-16 h-16 rounded-full shadow-lg overflow-hidden border-2 border-indigo-400 bg-slate-900 transition-all hover:scale-105 ${bubbleClassName}`}
          >
            <img src={LINDA_AVATAR} alt="Mrs. Linda" className="w-full h-full object-cover" />
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed left-3 right-3 bottom-24 max-h-[72vh] h-[460px] md:left-auto md:right-6 md:bottom-6 md:w-[340px] md:h-[460px] md:max-h-[78vh] z-[9999] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-3 shrink-0" style={{ backgroundColor: '#4f46e5' }}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 border-2 border-white/30">
                  <img src={LINDA_AVATAR} alt="Mrs. Linda" className="w-full h-full object-cover" />
                </div>
                <div>
                  <h3 className="text-white text-sm font-semibold">Mrs. Linda</h3>
                  <p className="text-white/70 text-xs">Time off, swaps, coverage, callbacks</p>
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
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {messages.map((msg, i) => (
                <MessageBubble key={msg.key ?? i} message={msg} />
              ))}
              {isLoading && (
                <div className="flex items-center gap-2 text-slate-400 text-xs pl-2">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>One moment, dear…</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-3 border-t border-slate-700 bg-slate-800/50 shrink-0">
              {messages.length === 1 && <AssistantStarters onSelect={handleSend} disabled={isLoading} />}
              {isListening && (
                <div className="flex items-center gap-2 text-red-300 text-xs mb-2">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Listening… take your time, tap the red button when you're done.</span>
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={isListening ? interimText : inputValue}
                  readOnly={isListening}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyPress}
                  placeholder="Ask about schedules, time off, swaps..."
                  className="flex-1 bg-slate-800/60 border border-slate-700/50 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/50 transition-colors"
                />
                {voiceSupported && (
                  <button
                    type="button"
                    onClick={isListening ? stopVoice : startVoice}
                    disabled={isLoading}
                    title={isListening ? 'Done talking — send it' : 'Speak your request'}
                    className={`px-3 py-2 rounded-lg border transition-colors disabled:opacity-40 ${
                      isListening
                        ? 'bg-red-500/20 border-red-500/50 text-red-300 animate-pulse'
                        : 'bg-slate-800/60 border-slate-700/50 text-slate-300 hover:text-white hover:border-indigo-500/50'
                    }`}
                  >
                    {isListening ? <Check className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                )}
                <button
                  onClick={() => handleSend()}
                  disabled={!inputValue.trim() || isLoading}
                  className="px-3 py-2 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-600 text-white disabled:opacity-40 transition-opacity"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function MessageBubble({ message }) {
  const isUser = message.role === 'user';
  return (
    <div className={isUser ? 'flex justify-end' : 'flex flex-col items-start'}>
      {message.content && (
        isUser ? (
          <div className="bg-indigo-500/20 border border-indigo-500/30 rounded-2xl rounded-tr-sm px-3 py-2 max-w-[85%]">
            <p className="text-white text-sm whitespace-pre-wrap break-words">{message.content}</p>
          </div>
        ) : (
          <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl rounded-tl-sm px-2.5 py-1.5 max-w-[85%]">
            <ReactMarkdown
              className="text-slate-200 text-[13px] leading-snug prose prose-sm prose-invert prose-p:my-0.5 prose-ul:my-0.5 prose-li:my-0 whitespace-pre-wrap break-words"
              urlTransform={safeUrlTransform}
              components={{
                a: ({ node, ...props }) => (
                  <a {...props} className="text-indigo-300 font-semibold underline underline-offset-2" />
                )
              }}
            >{linkifyPhones(message.content)}</ReactMarkdown>
          </div>
        )
      )}
      {message.tool_calls?.map((tc, i) => <ToolCallDisplay key={i} toolCall={tc} />)}
    </div>
  );
}

function ToolCallDisplay({ toolCall }) {
  const [expanded, setExpanded] = useState(false);
  const status = toolCall.status;
  const isFailed = status === 'failed' || status === 'error';
  const isRunning = RUNNING_STATUSES.includes(status);

  let icon = '⏳';
  let color = 'text-slate-400';
  if (status === 'success' || status === 'completed') { icon = '✓'; color = 'text-emerald-400'; }
  else if (isFailed) { icon = '✗'; color = 'text-red-400'; }
  else if (isRunning) { icon = '⟳'; color = 'text-indigo-400'; }

  const name = toolCall.name || 'tool';
  const displayName = name.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  return (
    <div className="mt-1 text-xs">
      <button onClick={() => setExpanded(!expanded)} className={`flex items-center gap-1.5 ${color} hover:opacity-80`}>
        <span className="text-xs">{isRunning ? <Loader2 className="w-3 h-3 animate-spin inline" /> : icon}</span>
        <span className="font-medium">{displayName}</span>
      </button>
      {expanded && (
        <div className="mt-1 ml-5 space-y-1 text-xs">
          {toolCall.arguments_string && (
            <div className="text-slate-500">
              <span className="text-slate-600">args: </span>{toolCall.arguments_string}
            </div>
          )}
          {toolCall.results && (
            <div className="text-slate-500 break-all">
              <span className="text-slate-600">result: </span>{typeof toolCall.results === 'string' ? toolCall.results : JSON.stringify(toolCall.results).slice(0, 200)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}