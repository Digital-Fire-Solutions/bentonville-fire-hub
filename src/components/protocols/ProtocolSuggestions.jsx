import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Lightbulb, Check, X, Clock, ChevronDown, ChevronUp, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';

function SuggestionItem({ suggestion, currentUser, isAdmin, onStatusChange }) {
  const [expanded, setExpanded] = useState(false);
  const [adminResponse, setAdminResponse] = useState('');

  const statusColors = {
    pending: 'bg-amber-600/20 text-amber-400 border-amber-600/50',
    approved: 'bg-green-600/20 text-green-400 border-green-600/50',
    rejected: 'bg-red-600/20 text-red-400 border-red-600/50'
  };

  const statusIcons = {
    pending: <Clock className="w-3 h-3" />,
    approved: <Check className="w-3 h-3" />,
    rejected: <X className="w-3 h-3" />
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-slate-700/30 rounded-lg overflow-hidden"
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-700/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <Lightbulb className="w-5 h-5 text-amber-400" />
          <div>
            <h4 className="text-white font-medium">{suggestion.title}</h4>
            <p className="text-slate-400 text-sm">by {suggestion.author_name}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={statusColors[suggestion.status]}>
            {statusIcons[suggestion.status]}
            <span className="ml-1 capitalize">{suggestion.status}</span>
          </Badge>
          {expanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3">
              {suggestion.section_reference && (
                <div className="text-xs bg-blue-600/20 text-blue-400 px-2 py-1 rounded inline-block">
                  Section: {suggestion.section_reference}
                </div>
              )}
              <p className="text-slate-300 text-sm whitespace-pre-wrap">{suggestion.description}</p>
              <p className="text-slate-500 text-xs">
                Submitted {format(new Date(suggestion.created_date), 'MMM d, yyyy h:mm a')}
              </p>

              {suggestion.admin_response && (
                <div className="bg-slate-800/50 rounded-lg p-3 mt-2">
                  <p className="text-xs text-slate-400 mb-1">Admin Response:</p>
                  <p className="text-slate-300 text-sm">{suggestion.admin_response}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    — {suggestion.reviewed_by}, {suggestion.reviewed_date && format(new Date(suggestion.reviewed_date), 'MMM d, yyyy')}
                  </p>
                </div>
              )}

              {/* Admin Actions */}
              {isAdmin && suggestion.status === 'pending' && (
                <div className="border-t border-slate-600 pt-3 mt-3 space-y-2">
                  <Textarea
                    value={adminResponse}
                    onChange={(e) => setAdminResponse(e.target.value)}
                    placeholder="Add a response (optional)..."
                    className="bg-slate-800 border-slate-600 text-white text-sm min-h-[60px]"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => onStatusChange(suggestion.id, 'approved', adminResponse)}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <Check className="w-3 h-3 mr-1" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => onStatusChange(suggestion.id, 'rejected', adminResponse)}
                      className="bg-red-600 hover:bg-red-700"
                    >
                      <X className="w-3 h-3 mr-1" /> Reject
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

export default function ProtocolSuggestions({ protocolId, protocolTitle, currentUser, isAdmin }) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sectionRef, setSectionRef] = useState('');
  const queryClient = useQueryClient();

  const { data: suggestions = [] } = useQuery({
    queryKey: ['protocol-suggestions', protocolId],
    queryFn: () => base44.entities.ProtocolSuggestion.filter({ protocol_id: protocolId }, '-created_date')
  });

  const addSuggestionMutation = useMutation({
    mutationFn: (data) => base44.entities.ProtocolSuggestion.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['protocol-suggestions', protocolId]);
      setShowForm(false);
      setTitle('');
      setDescription('');
      setSectionRef('');
    }
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status, response }) => {
      const suggestion = suggestions.find(s => s.id === id);
      await base44.entities.ProtocolSuggestion.update(id, {
        status,
        admin_response: response || undefined,
        reviewed_by: currentUser.full_name,
        reviewed_date: new Date().toISOString()
      });
      // Notify the suggestion author
      await base44.entities.ProtocolNotification.create({
        user_email: suggestion.author_email,
        protocol_id: protocolId,
        protocol_title: protocolTitle,
        type: 'suggestion_status',
        message: `Your suggestion "${suggestion.title}" was ${status}`,
        link: `ProtocolSection?type=EMS&section=${encodeURIComponent(protocolTitle)}`
      });
    },
    onSuccess: () => queryClient.invalidateQueries(['protocol-suggestions', protocolId])
  });

  const handleSubmit = () => {
    if (!title.trim() || !description.trim() || !currentUser) return;
    addSuggestionMutation.mutate({
      protocol_id: protocolId,
      title,
      description,
      section_reference: sectionRef || undefined,
      author_name: currentUser.full_name,
      author_email: currentUser.email
    });
  };

  const pendingCount = suggestions.filter(s => s.status === 'pending').length;

  return (
    <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Lightbulb className="w-5 h-5 text-amber-400" />
          <h3 className="text-white font-semibold">Suggestions</h3>
          {pendingCount > 0 && (
            <Badge className="bg-amber-600/20 text-amber-400">{pendingCount} pending</Badge>
          )}
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setShowForm(!showForm)}
          className="border-slate-600 text-slate-300 hover:bg-slate-700"
        >
          {showForm ? 'Cancel' : 'Suggest Edit'}
        </Button>
      </div>

      {/* New Suggestion Form */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-slate-700/30 rounded-lg p-4 mb-4 space-y-3">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Suggestion title"
                className="bg-slate-800 border-slate-600 text-white"
              />
              <Input
                value={sectionRef}
                onChange={(e) => setSectionRef(e.target.value)}
                placeholder="Section reference (optional, e.g., 'Page 3, Step 5')"
                className="bg-slate-800 border-slate-600 text-white"
              />
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your suggested change in detail..."
                className="bg-slate-800 border-slate-600 text-white min-h-[100px]"
              />
              <Button
                onClick={handleSubmit}
                disabled={!title.trim() || !description.trim() || addSuggestionMutation.isPending}
                className="bg-amber-600 hover:bg-amber-700"
              >
                <Send className="w-4 h-4 mr-2" />
                Submit Suggestion
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Suggestions List */}
      <div className="space-y-2">
        {suggestions.length === 0 ? (
          <p className="text-slate-400 text-sm text-center py-4">No suggestions yet. Be the first to propose an improvement!</p>
        ) : (
          suggestions.map(suggestion => (
            <SuggestionItem
              key={suggestion.id}
              suggestion={suggestion}
              currentUser={currentUser}
              isAdmin={isAdmin}
              onStatusChange={(id, status, response) => updateStatusMutation.mutate({ id, status, response })}
            />
          ))
        )}
      </div>
    </div>
  );
}