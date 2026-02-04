import React, { useState, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useOfflineProtocols } from './OfflineManager';
import { X, Send, Loader2, WifiOff, Minimize2, Maximize2, ExternalLink, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { createPageUrl } from '@/utils';

// Medical synonyms for EMS
const EMS_SYNONYMS = {
  'heart attack': ['mi', 'myocardial infarction', 'stemi', 'nstemi', 'acute coronary syndrome', 'acs', 'cardiac arrest'],
  'stroke': ['cva', 'cerebrovascular accident', 'tia', 'transient ischemic attack', 'brain attack'],
  'breathing': ['respiratory', 'dyspnea', 'shortness of breath', 'sob', 'airway', 'ventilation'],
  'sugar': ['glucose', 'diabetic', 'hypoglycemia', 'hyperglycemia', 'blood sugar', 'dka'],
  'allergic': ['anaphylaxis', 'allergy', 'allergic reaction', 'epipen', 'epinephrine'],
  'pain': ['analgesia', 'pain management', 'pain control', 'narcotic'],
  'seizure': ['convulsion', 'epilepsy', 'status epilepticus', 'postictal'],
  'overdose': ['od', 'poisoning', 'toxic', 'narcan', 'naloxone', 'ingestion'],
  'trauma': ['injury', 'accident', 'mva', 'mvc', 'fall', 'wound', 'bleeding'],
  'pediatric': ['child', 'children', 'infant', 'baby', 'neonate', 'peds'],
  'cardiac': ['heart', 'cardiovascular', 'arrhythmia', 'bradycardia', 'tachycardia', 'afib'],
  'cpr': ['resuscitation', 'code', 'acls', 'bls', 'chest compressions'],
  'intubation': ['airway management', 'eti', 'rsi', 'supraglottic', 'king airway', 'igel'],
  'blood pressure': ['bp', 'hypotension', 'hypertension', 'shock'],
  'iv': ['intravenous', 'io', 'intraosseous', 'vascular access', 'line']
};

// Fire/rescue synonyms for Captain Query
const FIRE_SYNONYMS = {
  'fire': ['blaze', 'flames', 'burn', 'combustion', 'ignition', 'structure fire'],
  'hazmat': ['hazardous materials', 'chemical', 'toxic', 'spill', 'decon', 'decontamination', 'cbrne'],
  'rescue': ['extrication', 'entrapment', 'confined space', 'trench', 'rope rescue', 'water rescue', 'swift water'],
  'ventilation': ['vent', 'ppa', 'ppv', 'positive pressure', 'roof ops', 'horizontal vent', 'vertical vent'],
  'attack': ['fire attack', 'suppression', 'hoseline', 'nozzle', 'interior attack', 'offensive'],
  'defensive': ['exterior', 'surround and drown', 'master stream', 'defensive operations'],
  'search': ['primary search', 'secondary search', 'rit', 'rapid intervention', 'ric', 'victim search'],
  'ladder': ['aerial', 'ground ladder', 'truck ops', 'truck company', 'extension ladder'],
  'engine': ['pump', 'pumper', 'engine company', 'water supply', 'hydrant'],
  'ppe': ['bunker gear', 'turnouts', 'scba', 'self contained breathing', 'protective equipment'],
  'mayday': ['firefighter down', 'emergency', 'rescue', 'trapped firefighter', 'lunar'],
  'incident command': ['ics', 'command', 'ic', 'nims', 'unified command', 'staging'],
  'overhaul': ['salvage', 'mop up', 'fire investigation', 'cause and origin'],
  'size up': ['size-up', 'assessment', 'recon', 'reconnaissance', '360'],
  'exposure': ['exposures', 'adjacent', 'protect in place', 'evacuation'],
  'accountability': ['passport', 'par', 'personnel accountability', 'roll call'],
  'water supply': ['hydrant', 'tanker', 'tender', 'drafting', 'relay', 'water shuttle'],
  'forcible entry': ['forced entry', 'irons', 'halligan', 'axe', 'through the lock', 'breach'],
  'apparatus': ['truck', 'engine', 'rescue', 'quint', 'squad', 'unit'],
  'hose': ['hoseline', 'attack line', 'supply line', 'preconnect', 'handline', 'blitz'],
  'alarm': ['dispatch', 'response', 'first alarm', 'second alarm', 'mutual aid', 'automatic aid'],
  'flashover': ['rollover', 'backdraft', 'fire behavior', 'smoke reading', 'flow path'],
  'thermal imaging': ['tic', 'thermal camera', 'infrared']
};

// Function to expand search terms with synonyms
const expandSearchTerms = (query, protocolType) => {
  const synonyms = protocolType === 'Fire' ? FIRE_SYNONYMS : EMS_SYNONYMS;
  const terms = new Set(query.toLowerCase().split(/\s+/).filter(t => t.length > 2));
  
  // Add original terms
  const expanded = new Set(terms);
  
  // Check each term against synonym keys and values
  terms.forEach(term => {
    // Check if term is a key
    if (synonyms[term]) {
      synonyms[term].forEach(syn => expanded.add(syn));
    }
    
    // Check if term appears in any synonym list
    Object.entries(synonyms).forEach(([key, values]) => {
      if (values.some(v => v.includes(term) || term.includes(v))) {
        expanded.add(key);
        values.forEach(syn => expanded.add(syn));
      }
    });
  });
  
  return Array.from(expanded);
};

const BOT_CONFIG = {
  EMS: {
    name: 'Jarvis',
    icon: '🧐',
    image: 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/38a7800ae_Gemini_Generated_Image_iks677iks677iks6.png',
    description: 'EMS Protocol Assistant',
    headerColor: '#1e40af',
    buttonColor: '#2563eb'
  },
  Fire: {
    name: 'Captain Query',
    icon: '👨‍🚒',
    image: 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/58895e8fa_Gemini_Generated_Image_x57wnex57wnex57w.png',
    description: 'Fire SOG Assistant',
    headerColor: '#c2410c',
    buttonColor: '#ea580c'
  }
};

export default function OfflineJarvis({ protocolType = 'EMS' }) {
  const botConfig = BOT_CONFIG[protocolType] || BOT_CONFIG.EMS;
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
      const greeting = protocolType === 'Fire'
        ? `Hey there, buddy! Captain Query here. I've been fightin' fires in this department for years, and I'm wicked happy to help ya out. Whether you need info on SOGs, hazmat, rescue ops, or anything fire-related, I got ya covered, kid. What can I do for ya?`
        : `Good day to you. I am Jarvis, at your service. It would be my distinct pleasure to assist you with any matters pertaining to emergency medical protocols, medications, or patient care procedures. I have access to our comprehensive protocol library as well as the most current medical resources. How may I be of assistance?`;
      
      setMessages([{
        role: 'assistant',
        content: isOnline 
          ? greeting
          : `I'm operating in **offline mode**. I have access to ${offlineCount} downloaded ${protocolType} protocols.\n\nI can help you:\n- Search through downloaded protocols\n- Answer questions based on cached content\n- Find specific information\n\n*Note: My capabilities are limited to downloaded content only.*`
      }]);
    }
  }, [isOpen, isOnline, protocolType]);

  const searchOfflineProtocols = (query) => {
    const expandedTerms = expandSearchTerms(query, protocolType);
    const results = [];

    Object.values(offlineProtocols).forEach(protocol => {
      if (protocol.type !== protocolType) return;
      
      let score = 0;
      const matches = [];
      const titleLower = protocol.title.toLowerCase();
      const sectionLower = protocol.section.toLowerCase();

      // Check each expanded term
      expandedTerms.forEach(term => {
        // Check title
        if (titleLower.includes(term)) {
          score += 10;
          if (!matches.some(m => m.startsWith('Title:'))) {
            matches.push(`Title: ${protocol.title}`);
          }
        }

        // Check section
        if (sectionLower.includes(term)) {
          score += 5;
          if (!matches.some(m => m.startsWith('Section:'))) {
            matches.push(`Section: ${protocol.section}`);
          }
        }

        // Check indexed content if available
        if (protocol.indexData) {
          if (protocol.indexData.keywords?.some(k => k.toLowerCase().includes(term))) {
            score += 8;
            if (!matches.includes('Matched keywords')) {
              matches.push('Matched keywords');
            }
          }
          if (protocol.indexData.content_text?.toLowerCase().includes(term)) {
            score += 3;
            // Extract snippet around match
            const idx = protocol.indexData.content_text.toLowerCase().indexOf(term);
            if (idx !== -1 && !matches.some(m => m.startsWith('Content:'))) {
              const start = Math.max(0, idx - 50);
              const end = Math.min(protocol.indexData.content_text.length, idx + term.length + 50);
              const snippet = '...' + protocol.indexData.content_text.slice(start, end) + '...';
              matches.push(`Content: "${snippet}"`);
            }
          }
        }
      });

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
      // Online mode - use agent for admin actions or LLM for general queries
      try {
        const agentName = protocolType === 'Fire' ? 'fire_assistant' : 'ems_assistant';
        const isAdminAction = /bulletin|event|calendar|weather alert|create|add|update|delete|change|post|schedule/i.test(userMessage);

        if (isAdminAction) {
          // Use agent for potential admin actions
          const conversation = await base44.agents.createConversation({
            agent_name: agentName,
            metadata: { name: `${protocolType} Admin Action`, type: protocolType }
          });

          let finalResponse = '';
          const unsubscribe = base44.agents.subscribeToConversation(conversation.id, (data) => {
            if (data.messages?.length > 0) {
              const assistantMessages = data.messages.filter(m => m.role === 'assistant');
              if (assistantMessages.length > 0) {
                const latest = assistantMessages[assistantMessages.length - 1];
                if (latest.content) {
                  finalResponse = latest.content;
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
            content: userMessage
          });

          setTimeout(() => {
            unsubscribe();
            setMessages(prev => prev.map(m => ({ ...m, isStreaming: false })));
            setIsLoading(false);
          }, 5000);
        } else {
          // First, search indexed protocols
          const searchIndex = await base44.entities.ProtocolSearchIndex.filter({ protocol_type: protocolType });
          const protocols = await base44.entities.Protocol.filter({ type: protocolType });
          
          // Check if user wants to view a specific protocol
          const viewPatterns = /(?:show|open|view|see|display|pull up|bring up|find|get|look at|take me to)\s+(?:the\s+)?(.+?)(?:\s+protocol|\s+sog)?$/i;
          const viewMatch = userMessage.match(viewPatterns);
          
          // Search for matching protocols in the index using expanded terms
          const expandedTerms = expandSearchTerms(userMessage, protocolType);
          const matchingProtocols = [];
          
          protocols.forEach(protocol => {
            let score = 0;
            const titleLower = protocol.title.toLowerCase();
            const sectionLower = (protocol.section || '').toLowerCase();
            const subcategoryLower = (protocol.subcategory || '').toLowerCase();
            
            // Find matching index entry
            const indexEntry = searchIndex.find(idx => idx.protocol_id === protocol.id);
            
            expandedTerms.forEach(term => {
              if (term.length < 2) return;
              if (titleLower.includes(term)) score += 10;
              if (sectionLower.includes(term)) score += 5;
              if (subcategoryLower.includes(term)) score += 5;
              if (indexEntry?.keywords?.some(k => k.toLowerCase().includes(term))) score += 8;
              if (indexEntry?.content_text?.toLowerCase().includes(term)) score += 3;
            });
            
            if (score > 0) {
              matchingProtocols.push({ protocol, indexEntry, score });
            }
          });
          
          matchingProtocols.sort((a, b) => b.score - a.score);
          const topMatches = matchingProtocols.slice(0, 5);
          
          // If user wants to view a protocol and we have a strong match
          if (viewMatch && topMatches.length > 0 && topMatches[0].score >= 10) {
            const bestMatch = topMatches[0].protocol;
            const url = `${createPageUrl('ProtocolSection')}?type=${protocolType}&section=${encodeURIComponent(bestMatch.section)}&subcategory=${encodeURIComponent(bestMatch.subcategory || '')}`;
            
            const responseContent = protocolType === 'Fire'
              ? `Alright, kid! I found the **${bestMatch.title}** for ya. Let me pull that up right now.`
              : `Very good. I have located the **${bestMatch.title}** protocol for you. Allow me to direct you there presently.`;
            
            setMessages(prev => [...prev, { 
              role: 'assistant', 
              content: responseContent,
              protocolLink: { url, title: bestMatch.title }
            }]);
            
            // Auto-navigate after a brief delay
            setTimeout(() => {
              window.location.href = url;
            }, 1500);
            
            setIsLoading(false);
            return;
          }
          
          // If we have indexed content matches, use them to answer
          if (topMatches.length > 0) {
            const contextFromIndex = topMatches
              .filter(m => m.indexEntry?.content_text)
              .map(m => `Protocol: ${m.protocol.title}\nSection: ${m.protocol.section}\nContent: ${m.indexEntry.content_text?.slice(0, 1500)}`)
              .join('\n\n---\n\n');
            
            const protocolLinks = topMatches.map(m => ({
              title: m.protocol.title,
              url: `${createPageUrl('ProtocolSection')}?type=${protocolType}&section=${encodeURIComponent(m.protocol.section)}&subcategory=${encodeURIComponent(m.protocol.subcategory || '')}`
            }));
            
            const contextPrompt = protocolType === 'Fire'
              ? `You are Captain Query, a seasoned Boston firefighter assistant. Speak like a friendly, experienced Boston fireman - use Boston slang, say things like "wicked", "kid", "buddy", drop your R's occasionally. Keep it professional but with that classic Boston firefighter charm.`
              : `You are Jarvis, an impeccably proper British butler serving as an EMS protocol assistant. Speak in a refined, eloquent manner befitting a distinguished gentleman's gentleman. Use formal language, proper etiquette, and the occasional "indeed", "quite so", "very good, sir/madam".`;
            
            const result = await base44.integrations.Core.InvokeLLM({
              prompt: `${contextPrompt}

You have access to the following protocol content from our department's indexed protocols:

${contextFromIndex}

User Question: ${userMessage}

Answer the question using the protocol information above. Be specific and reference which protocol the information comes from. If the protocols don't fully answer the question, say so and offer to search external resources.`,
              response_json_schema: {
                type: "object",
                properties: {
                  answer: { type: "string", description: "The answer based on protocol content" },
                  needs_external_search: { type: "boolean", description: "Whether external search is needed for a complete answer" }
                }
              }
            });
            
            let responseContent = result.answer || result;
            responseContent += '\n\n**Related Protocols:**\n' + protocolLinks.map(p => `- [${p.title}](${p.url})`).join('\n');
            
            // If the indexed content wasn't sufficient, also search externally
            if (result.needs_external_search) {
              responseContent += '\n\n*Searching external resources for additional information...*';
              setMessages(prev => [...prev, { role: 'assistant', content: responseContent, protocolLinks }]);
              
              const externalResult = await base44.integrations.Core.InvokeLLM({
                prompt: `${contextPrompt}

User Question: ${userMessage}

Provide additional information from current best practices and guidelines. Include references.`,
                add_context_from_internet: true,
                response_json_schema: {
                  type: "object",
                  properties: {
                    answer: { type: "string" },
                    references: { type: "array", items: { type: "string" } }
                  }
                }
              });
              
              let additionalContent = '\n\n**Additional Information:**\n' + (externalResult.answer || '');
              if (externalResult.references?.length > 0) {
                additionalContent += '\n\n**References:**\n' + externalResult.references.map(ref => `- ${ref}`).join('\n');
              }
              
              setMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1].content += additionalContent;
                return updated;
              });
              setIsLoading(false);
              return;
            }
            
            setMessages(prev => [...prev, { role: 'assistant', content: responseContent, protocolLinks }]);
            setIsLoading(false);
          } else {
            // No indexed matches, fall back to internet search
            const contextPrompt = protocolType === 'Fire'
              ? `You are Captain Query, a seasoned Boston firefighter assistant. Speak like a friendly, experienced Boston fireman - use Boston slang, say things like "wicked", "kid", "buddy", drop your R's occasionally. Be knowledgeable about firefighting, fire SOGs, rescue operations, hazmat, and related topics. Search the internet for current best practices and cite your sources. Keep it professional but with that classic Boston firefighter charm.`
              : `You are Jarvis, an impeccably proper British butler serving as an EMS protocol assistant. Speak in a refined, eloquent manner befitting a distinguished gentleman's gentleman. Use formal language, proper etiquette, and the occasional "indeed", "quite so", "very good, sir/madam". Be knowledgeable about emergency medical services, protocols, medications, and patient care. Search the internet for current medical guidelines and cite your sources.`;

            const result = await base44.integrations.Core.InvokeLLM({
              prompt: `${contextPrompt}

User Question: ${userMessage}

I couldn't find this in our department's protocols. Please provide a helpful, accurate answer from external sources. At the end of your response, include a "References" section with any sources you used. Format references as a bulleted list.`,
              add_context_from_internet: true,
              response_json_schema: {
                type: "object",
                properties: {
                  answer: { type: "string", description: "The main answer to the question" },
                  references: { 
                    type: "array", 
                    items: { type: "string" },
                    description: "List of source URLs or references used"
                  }
                }
              }
            });

            let responseContent = result.answer || result;
            if (result.references && result.references.length > 0) {
              responseContent += '\n\n**References:**\n' + result.references.map(ref => `- ${ref}`).join('\n');
            }

            setMessages(prev => [...prev, { role: 'assistant', content: responseContent }]);
            setIsLoading(false);
          }
        }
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
            className="fixed bottom-20 md:bottom-6 right-6 z-50 w-16 h-16 rounded-full shadow-lg transition-all hover:scale-105 overflow-hidden border-2 border-blue-400"
            style={{ backgroundColor: '#2563eb' }}
          >
            <div className="relative w-full h-full">
              <img 
                src={botConfig.image} 
                alt={botConfig.name}
                className="w-full h-full object-cover"
              />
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
                : 'bottom-20 md:bottom-6 right-6 w-[380px] h-[500px] max-h-[80vh]'
            }`}
          >
            {/* Header */}
                          <div 
                            className="p-4 border-b border-slate-700 flex items-center justify-between"
                            style={{ backgroundColor: botConfig.headerColor }}
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-white/30">
                                <img 
                                  src={botConfig.image} 
                                  alt={botConfig.name}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <h3 className="font-semibold text-white">{botConfig.name}</h3>
                                  {!isOnline && (
                                    <span className="text-xs bg-amber-500/30 text-amber-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                                      <WifiOff className="w-3 h-3" /> Offline
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-white/70">{botConfig.description}</p>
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
                  <div className={`flex items-start gap-2 max-w-[85%]`}>
                    {message.role === 'assistant' && (
                      <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 border border-slate-600">
                        <img src={botConfig.image} alt={botConfig.name} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div
                      className={`rounded-2xl px-4 py-2.5 ${
                        message.role === 'user'
                          ? 'bg-slate-700 text-white'
                          : 'bg-slate-800 border border-slate-700 text-slate-200'
                      }`}
                    >
                    {message.role === 'assistant' ? (
                      <>
                        <ReactMarkdown 
                          className="text-sm prose prose-sm prose-invert max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
                          components={{
                            p: ({ children }) => <p className="my-1">{children}</p>,
                            ul: ({ children }) => <ul className="my-1 ml-4 list-disc">{children}</ul>,
                            ol: ({ children }) => <ol className="my-1 ml-4 list-decimal">{children}</ol>,
                            li: ({ children }) => <li className="my-0.5">{children}</li>,
                            strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
                            em: ({ children }) => <em className="text-slate-400">{children}</em>,
                            a: ({ href, children }) => (
                              <a 
                                href={href} 
                                className="text-blue-400 hover:text-blue-300 underline"
                                onClick={(e) => {
                                  if (href?.includes('ProtocolSection')) {
                                    e.preventDefault();
                                    window.location.href = href;
                                  }
                                }}
                              >
                                {children}
                              </a>
                            ),
                          }}
                        >
                          {message.content}
                        </ReactMarkdown>
                        {message.protocolLink && (
                          <button
                            onClick={() => window.location.href = message.protocolLink.url}
                            className="mt-2 flex items-center gap-2 px-3 py-2 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/50 rounded-lg text-blue-300 text-sm transition-colors"
                          >
                            <FileText className="w-4 h-4" />
                            Open {message.protocolLink.title}
                          </button>
                        )}
                      </>
                    ) : (
                      <p className="text-sm">{message.content}</p>
                    )}
                    </div>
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
                                      placeholder={isOnline ? `Ask ${botConfig.name} anything...` : "Search offline protocols..."}
                                      className="flex-1 bg-slate-700 border-slate-600 text-white placeholder:text-slate-400"
                                      disabled={isLoading}
                                    />
                                    <Button
                                      onClick={handleSend}
                                      disabled={!inputValue.trim() || isLoading}
                                      className="px-3"
                                      style={{ backgroundColor: botConfig.buttonColor }}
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