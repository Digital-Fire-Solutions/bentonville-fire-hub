import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { 
  Lightbulb, FileText, Loader2, ChevronDown, ChevronUp, 
  Sparkles, BookOpen, RefreshCw, X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';

export default function JarvisInsights({ protocol }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [summary, setSummary] = useState(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [didYouKnow, setDidYouKnow] = useState(null);
  const [isLoadingFact, setIsLoadingFact] = useState(false);

  // Fetch related protocols based on section and keywords
  const { data: relatedProtocols = [], isLoading: loadingRelated } = useQuery({
    queryKey: ['related-protocols', protocol.id],
    queryFn: async () => {
      const allProtocols = await base44.entities.Protocol.filter({ type: protocol.type });
      
      // Filter to same section or matching keywords
      const related = allProtocols.filter(p => {
        if (p.id === protocol.id) return false;
        
        // Same section gets priority
        if (p.section === protocol.section && p.subcategory !== protocol.subcategory) return true;
        
        // Check for keyword overlap
        if (protocol.tags?.length && p.tags?.length) {
          const overlap = protocol.tags.some(tag => p.tags.includes(tag));
          if (overlap) return true;
        }
        
        // Check title similarity
        const titleWords = protocol.title.toLowerCase().split(/\s+/);
        const pTitleWords = p.title.toLowerCase().split(/\s+/);
        const commonWords = titleWords.filter(w => 
          w.length > 3 && pTitleWords.includes(w)
        );
        if (commonWords.length > 0) return true;
        
        return false;
      });
      
      return related.slice(0, 5);
    },
    enabled: !!protocol.id
  });

  // Fetch a "Did you know?" fact when component mounts
  useEffect(() => {
    const fetchDidYouKnow = async () => {
      setIsLoadingFact(true);
      try {
        const result = await base44.integrations.Core.InvokeLLM({
          prompt: `You are Jarvis, an EMS/Fire protocol expert. Based on this protocol information:
Title: ${protocol.title}
Section: ${protocol.section}
Type: ${protocol.type}
${protocol.subcategory ? `Subcategory: ${protocol.subcategory}` : ''}

Generate ONE interesting, practical "Did you know?" fact related to this protocol topic. 
The fact should be:
- Clinically or operationally relevant
- Something that might surprise or enlighten the reader
- Helpful for field application
- Brief (1-2 sentences max)

Just provide the fact directly, no "Did you know" prefix.`,
          response_json_schema: {
            type: "object",
            properties: {
              fact: { type: "string" }
            }
          }
        });
        setDidYouKnow(result.fact);
      } catch (error) {
        console.error('Failed to fetch fact:', error);
      }
      setIsLoadingFact(false);
    };

    if (protocol.id) {
      fetchDidYouKnow();
    }
  }, [protocol.id]);

  const handleSummarize = async () => {
    if (summary) {
      setSummary(null);
      return;
    }
    
    setIsSummarizing(true);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are Jarvis, an expert EMS/Fire protocol assistant. Summarize this protocol concisely:

Title: ${protocol.title}
Section: ${protocol.section}
Subcategory: ${protocol.subcategory || 'N/A'}
Type: ${protocol.type}

Provide a clear, actionable summary that includes:
1. **Purpose**: What this protocol is for (1 sentence)
2. **Key Steps**: The main actions/steps (bullet points, max 5)
3. **Critical Points**: Any critical warnings or must-remember items

Keep it brief and field-ready. Use markdown formatting.`,
        file_urls: [protocol.file_url],
        response_json_schema: {
          type: "object",
          properties: {
            summary: { type: "string" }
          }
        }
      });
      setSummary(result.summary);
    } catch (error) {
      console.error('Failed to summarize:', error);
      setSummary('Unable to generate summary. Please try again.');
    }
    setIsSummarizing(false);
  };

  const refreshFact = async () => {
    setIsLoadingFact(true);
    setDidYouKnow(null);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are Jarvis, an EMS/Fire protocol expert. Based on this protocol:
Title: ${protocol.title}
Section: ${protocol.section}
Type: ${protocol.type}

Generate a NEW interesting "Did you know?" fact related to this topic.
Make it different from common knowledge. Be brief (1-2 sentences).
Just provide the fact directly.`,
        response_json_schema: {
          type: "object",
          properties: {
            fact: { type: "string" }
          }
        }
      });
      setDidYouKnow(result.fact);
    } catch (error) {
      console.error('Failed to refresh fact:', error);
    }
    setIsLoadingFact(false);
  };

  return (
    <div className="mt-4 space-y-3">
      {/* Did You Know Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-amber-600/20 to-orange-600/20 border border-amber-500/30 rounded-xl p-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center flex-shrink-0">
            <Lightbulb className="w-4 h-4 text-amber-400" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1">
              <span className="text-amber-400 text-xs font-semibold uppercase tracking-wide">Did You Know?</span>
              <button
                onClick={refreshFact}
                disabled={isLoadingFact}
                className="p-1 hover:bg-amber-500/20 rounded transition-colors"
              >
                <RefreshCw className={`w-3 h-3 text-amber-400 ${isLoadingFact ? 'animate-spin' : ''}`} />
              </button>
            </div>
            {isLoadingFact ? (
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Jarvis is thinking...</span>
              </div>
            ) : (
              <p className="text-slate-200 text-sm">{didYouKnow}</p>
            )}
          </div>
        </div>
      </motion.div>

      {/* Quick Actions Row */}
      <div className="flex gap-2">
        <button
          onClick={handleSummarize}
          disabled={isSummarizing}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            summary 
              ? 'bg-blue-600 text-white' 
              : 'bg-slate-700/50 text-slate-300 hover:bg-slate-700'
          }`}
        >
          {isSummarizing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          {summary ? 'Hide Summary' : 'Summarize'}
        </button>
        
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-slate-700/50 text-slate-300 hover:bg-slate-700 transition-all"
        >
          <FileText className="w-4 h-4" />
          Related ({relatedProtocols.length})
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Summary Section */}
      <AnimatePresence>
        {summary && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-blue-600/10 border border-blue-500/30 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-400" />
                  <span className="text-blue-400 text-xs font-semibold uppercase tracking-wide">Jarvis Summary</span>
                </div>
                <button
                  onClick={() => setSummary(null)}
                  className="p-1 hover:bg-blue-500/20 rounded transition-colors"
                >
                  <X className="w-4 h-4 text-blue-400" />
                </button>
              </div>
              <div className="text-slate-200 text-sm prose prose-sm prose-invert max-w-none">
                <ReactMarkdown
                  components={{
                    p: ({ children }) => <p className="my-2">{children}</p>,
                    ul: ({ children }) => <ul className="my-2 ml-4 list-disc">{children}</ul>,
                    ol: ({ children }) => <ol className="my-2 ml-4 list-decimal">{children}</ol>,
                    li: ({ children }) => <li className="my-1">{children}</li>,
                    strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
                  }}
                >
                  {summary}
                </ReactMarkdown>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Related Protocols */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <BookOpen className="w-4 h-4 text-slate-400" />
                <span className="text-slate-400 text-xs font-semibold uppercase tracking-wide">Related Protocols</span>
              </div>
              {loadingRelated ? (
                <div className="flex items-center gap-2 text-slate-400 text-sm py-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Finding related protocols...</span>
                </div>
              ) : relatedProtocols.length === 0 ? (
                <p className="text-slate-500 text-sm">No related protocols found.</p>
              ) : (
                <div className="space-y-2">
                  {relatedProtocols.map(p => (
                    <Link
                      key={p.id}
                      to={`${createPageUrl('ProtocolSection')}?type=${p.type}&section=${encodeURIComponent(p.section)}${p.subcategory ? `&subcategory=${encodeURIComponent(p.subcategory)}` : ''}`}
                      className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-700/50 transition-colors group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-slate-700 flex items-center justify-center flex-shrink-0 group-hover:bg-slate-600">
                        <FileText className="w-4 h-4 text-slate-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-sm truncate">{p.title}</p>
                        <p className="text-slate-500 text-xs truncate">{p.section}{p.subcategory ? ` • ${p.subcategory}` : ''}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}