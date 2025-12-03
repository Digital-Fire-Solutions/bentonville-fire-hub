import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, Shield, MessageSquare, Lightbulb, AlertTriangle,
  HelpCircle, Clock, Check, X, Filter, Loader2, Sparkles,
  ChevronDown, ChevronUp, FileText, ExternalLink
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';

const FEEDBACK_TYPE_CONFIG = {
  improvement: { label: 'Improvement', icon: Lightbulb, color: 'amber' },
  error: { label: 'Error', icon: AlertTriangle, color: 'red' },
  clarification: { label: 'Clarification', icon: HelpCircle, color: 'blue' },
  outdated: { label: 'Outdated', icon: Clock, color: 'orange' }
};

const STATUS_CONFIG = {
  pending: { label: 'Pending', color: 'bg-slate-600' },
  under_review: { label: 'Under Review', color: 'bg-blue-600' },
  approved: { label: 'Approved', color: 'bg-green-600' },
  rejected: { label: 'Rejected', color: 'bg-red-600' },
  implemented: { label: 'Implemented', color: 'bg-purple-600' }
};

const SEVERITY_CONFIG = {
  low: { label: 'Low', color: 'bg-slate-500' },
  medium: { label: 'Medium', color: 'bg-amber-500' },
  high: { label: 'High', color: 'bg-orange-500' },
  critical: { label: 'Critical', color: 'bg-red-500' }
};

function FeedbackCard({ feedback, isAdmin, currentUser, onUpdate }) {
  const [expanded, setExpanded] = useState(false);
  const [response, setResponse] = useState('');
  const [isGeneratingResponse, setIsGeneratingResponse] = useState(false);
  const [suggestedResponse, setSuggestedResponse] = useState('');

  const typeConfig = FEEDBACK_TYPE_CONFIG[feedback.feedback_type] || FEEDBACK_TYPE_CONFIG.improvement;
  const TypeIcon = typeConfig.icon;

  const generateAIResponse = async () => {
    setIsGeneratingResponse(true);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `Generate a professional, helpful admin response for this protocol feedback:

Protocol: ${feedback.protocol_title}
Feedback Type: ${feedback.feedback_type}
Title: ${feedback.title}
Description: ${feedback.description}
${feedback.section_reference ? `Section: ${feedback.section_reference}` : ''}
${feedback.ai_analysis ? `Previous AI Analysis: ${feedback.ai_analysis}` : ''}

Write a concise, empathetic response that:
1. Thanks the user for their feedback
2. Addresses their concern
3. Explains next steps (if applicable)

Keep it under 100 words.`,
        response_json_schema: {
          type: "object",
          properties: {
            response: { type: "string" }
          }
        }
      });
      setSuggestedResponse(result.response);
      setResponse(result.response);
    } catch (e) {
      console.error('Failed to generate response:', e);
    }
    setIsGeneratingResponse(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden"
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-4 flex items-start gap-4 text-left hover:bg-slate-700/30 transition-colors"
      >
        <div className={`w-10 h-10 rounded-lg bg-${typeConfig.color}-600/20 flex items-center justify-center flex-shrink-0`}>
          <TypeIcon className={`w-5 h-5 text-${typeConfig.color}-400`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="text-white font-medium">{feedback.title}</h4>
              <p className="text-slate-400 text-sm">{feedback.protocol_title}</p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {feedback.severity && (
                <span className={`text-xs px-2 py-0.5 rounded ${SEVERITY_CONFIG[feedback.severity]?.color || 'bg-slate-600'} text-white`}>
                  {feedback.severity}
                </span>
              )}
              <span className={`text-xs px-2 py-0.5 rounded ${STATUS_CONFIG[feedback.status]?.color || 'bg-slate-600'} text-white`}>
                {STATUS_CONFIG[feedback.status]?.label || feedback.status}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
            <span>{feedback.author_name}</span>
            <span>•</span>
            <span>{format(new Date(feedback.created_date), 'MMM d, yyyy')}</span>
            {feedback.category && (
              <>
                <span>•</span>
                <span className="text-cyan-400">{feedback.category}</span>
              </>
            )}
          </div>
        </div>
        {expanded ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-4">
              {/* Description */}
              <div className="bg-slate-700/30 rounded-lg p-3">
                {feedback.section_reference && (
                  <p className="text-xs text-blue-400 mb-2">📍 {feedback.section_reference}</p>
                )}
                <p className="text-slate-300 text-sm whitespace-pre-wrap">{feedback.description}</p>
              </div>

              {/* AI Analysis */}
              {feedback.ai_analysis && (
                <div className="bg-cyan-600/10 border border-cyan-500/30 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="w-4 h-4 text-cyan-400" />
                    <span className="text-cyan-400 text-xs font-semibold">Jarvis Analysis</span>
                  </div>
                  <p className="text-slate-300 text-sm">{feedback.ai_analysis}</p>
                </div>
              )}

              {/* Existing Response */}
              {feedback.admin_response && (
                <div className="bg-green-600/10 border border-green-500/30 rounded-lg p-3">
                  <p className="text-xs text-green-400 mb-1">Admin Response:</p>
                  <p className="text-slate-300 text-sm">{feedback.admin_response}</p>
                  <p className="text-xs text-slate-500 mt-2">
                    — {feedback.reviewed_by}, {feedback.reviewed_date && format(new Date(feedback.reviewed_date), 'MMM d')}
                  </p>
                </div>
              )}

              {/* Protocol Link */}
              <Link 
                to={`${createPageUrl('ProtocolSection')}?type=${feedback.protocol_type}&section=${encodeURIComponent(feedback.protocol_title)}`}
                className="flex items-center gap-2 text-sm text-blue-400 hover:text-blue-300"
              >
                <FileText className="w-4 h-4" />
                View Protocol
                <ExternalLink className="w-3 h-3" />
              </Link>

              {/* Admin Actions */}
              {isAdmin && feedback.status === 'pending' && (
                <div className="border-t border-slate-700 pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-sm">Response</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={generateAIResponse}
                      disabled={isGeneratingResponse}
                      className="text-cyan-400 hover:text-cyan-300"
                    >
                      {isGeneratingResponse ? (
                        <Loader2 className="w-4 h-4 animate-spin mr-1" />
                      ) : (
                        <Sparkles className="w-4 h-4 mr-1" />
                      )}
                      AI Suggest
                    </Button>
                  </div>
                  <Textarea
                    value={response}
                    onChange={(e) => setResponse(e.target.value)}
                    placeholder="Write a response..."
                    className="bg-slate-700 border-slate-600 text-white min-h-[80px]"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() => onUpdate(feedback.id, 'under_review', response)}
                      className="bg-blue-600 hover:bg-blue-700"
                    >
                      Mark Under Review
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => onUpdate(feedback.id, 'approved', response)}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <Check className="w-3 h-3 mr-1" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => onUpdate(feedback.id, 'rejected', response)}
                      className="bg-red-600 hover:bg-red-700"
                    >
                      <X className="w-3 h-3 mr-1" /> Reject
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => onUpdate(feedback.id, 'implemented', response)}
                      className="bg-purple-600 hover:bg-purple-700"
                    >
                      Mark Implemented
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function FeedbackDashboard() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterProtocolType, setFilterProtocolType] = useState('all');
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
      setIsAdmin(user?.role === 'admin');
    };
    fetchUser();
  }, []);

  const { data: feedback = [], isLoading } = useQuery({
    queryKey: ['all-feedback'],
    queryFn: () => base44.entities.ProtocolFeedback.list('-created_date')
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, status, response }) => {
      await base44.entities.ProtocolFeedback.update(id, {
        status,
        admin_response: response || undefined,
        reviewed_by: currentUser?.full_name,
        reviewed_date: new Date().toISOString()
      });
    },
    onSuccess: () => queryClient.invalidateQueries(['all-feedback'])
  });

  const filteredFeedback = feedback.filter(f => {
    if (filterType !== 'all' && f.feedback_type !== filterType) return false;
    if (filterStatus !== 'all' && f.status !== filterStatus) return false;
    if (filterProtocolType !== 'all' && f.protocol_type !== filterProtocolType) return false;
    return true;
  });

  const pendingCount = feedback.filter(f => f.status === 'pending').length;
  const criticalCount = feedback.filter(f => f.severity === 'critical' && f.status === 'pending').length;

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <Shield className="w-16 h-16 text-slate-600 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Admin Access Required</h1>
          <p className="text-slate-400 mb-4">You need admin privileges to view this page.</p>
          <Link to={createPageUrl('Home')}>
            <Button className="bg-blue-600 hover:bg-blue-700">Return Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <div className="bg-slate-950/50 backdrop-blur-sm border-b border-slate-700/50 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-6">
          <div className="flex items-center gap-4">
            <Link to={createPageUrl('AdminDashboard')}>
              <button className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
                <ArrowLeft className="w-6 h-6 text-slate-400 hover:text-white" />
              </button>
            </Link>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-indigo-600 rounded-lg flex items-center justify-center">
                <MessageSquare className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Feedback Dashboard</h1>
                <p className="text-slate-400 text-sm">
                  {pendingCount} pending {criticalCount > 0 && `• ${criticalCount} critical`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
            >
              <option value="all">All Types</option>
              {Object.entries(FEEDBACK_TYPE_CONFIG).map(([key, config]) => (
                <option key={key} value={key}>{config.label}</option>
              ))}
            </select>
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
          >
            <option value="all">All Status</option>
            {Object.entries(STATUS_CONFIG).map(([key, config]) => (
              <option key={key} value={key}>{config.label}</option>
            ))}
          </select>
          <select
            value={filterProtocolType}
            onChange={(e) => setFilterProtocolType(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
          >
            <option value="all">All Protocols</option>
            <option value="EMS">EMS</option>
            <option value="Fire">Fire</option>
          </select>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {Object.entries(FEEDBACK_TYPE_CONFIG).map(([key, config]) => {
            const count = feedback.filter(f => f.feedback_type === key).length;
            const Icon = config.icon;
            return (
              <div key={key} className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-lg bg-${config.color}-600/20 flex items-center justify-center`}>
                    <Icon className={`w-5 h-5 text-${config.color}-400`} />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{count}</p>
                    <p className="text-slate-400 text-sm">{config.label}s</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Feedback List */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
          </div>
        ) : filteredFeedback.length === 0 ? (
          <div className="text-center py-12">
            <MessageSquare className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No feedback found</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredFeedback.map(item => (
              <FeedbackCard
                key={item.id}
                feedback={item}
                isAdmin={isAdmin}
                currentUser={currentUser}
                onUpdate={(id, status, response) => updateMutation.mutate({ id, status, response })}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}