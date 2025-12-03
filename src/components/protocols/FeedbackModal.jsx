import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  X, Send, Lightbulb, AlertTriangle, HelpCircle, Clock,
  Loader2, CheckCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { motion, AnimatePresence } from 'framer-motion';

const FEEDBACK_TYPES = [
  { id: 'improvement', label: 'Suggest Improvement', icon: Lightbulb, color: 'amber', description: 'Propose a change or enhancement' },
  { id: 'error', label: 'Report Error', icon: AlertTriangle, color: 'red', description: 'Found incorrect or outdated information' },
  { id: 'clarification', label: 'Request Clarification', icon: HelpCircle, color: 'blue', description: 'Something is unclear or confusing' },
  { id: 'outdated', label: 'Outdated Content', icon: Clock, color: 'orange', description: 'Content needs to be updated' }
];

const SEVERITY_OPTIONS = [
  { id: 'low', label: 'Low', color: 'bg-slate-600' },
  { id: 'medium', label: 'Medium', color: 'bg-amber-600' },
  { id: 'high', label: 'High', color: 'bg-orange-600' },
  { id: 'critical', label: 'Critical', color: 'bg-red-600' }
];

export default function FeedbackModal({ isOpen, onClose, protocol, currentUser }) {
  const [step, setStep] = useState(1);
  const [feedbackType, setFeedbackType] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sectionRef, setSectionRef] = useState('');
  const [severity, setSeverity] = useState('medium');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  
  const queryClient = useQueryClient();

  const submitMutation = useMutation({
    mutationFn: async (data) => {
      // Create feedback
      const feedback = await base44.entities.ProtocolFeedback.create(data);
      
      // Get AI analysis
      try {
        const analysis = await base44.integrations.Core.InvokeLLM({
          prompt: `Analyze this protocol feedback and provide:
1. A suggested category (e.g., "Medication Dosing", "Procedure Steps", "Equipment", "Safety", "Documentation", "General")
2. A brief assessment of the validity and priority
3. A suggested response template for admins

Protocol: ${protocol.title} (${protocol.type})
Section: ${protocol.section}
Feedback Type: ${data.feedback_type}
Title: ${data.title}
Description: ${data.description}
${data.section_reference ? `Section Reference: ${data.section_reference}` : ''}
Severity: ${data.severity}

Provide a concise analysis.`,
          response_json_schema: {
            type: "object",
            properties: {
              category: { type: "string" },
              analysis: { type: "string" }
            }
          }
        });
        
        // Update feedback with AI analysis
        await base44.entities.ProtocolFeedback.update(feedback.id, {
          category: analysis.category,
          ai_analysis: analysis.analysis
        });
      } catch (e) {
        console.error('AI analysis failed:', e);
      }
      
      return feedback;
    },
    onSuccess: () => {
      setIsSuccess(true);
      queryClient.invalidateQueries(['protocol-feedback']);
      setTimeout(() => {
        handleClose();
      }, 2000);
    }
  });

  const handleClose = () => {
    setStep(1);
    setFeedbackType(null);
    setTitle('');
    setDescription('');
    setSectionRef('');
    setSeverity('medium');
    setIsSuccess(false);
    onClose();
  };

  const handleSubmit = () => {
    if (!feedbackType || !title.trim() || !description.trim() || !currentUser) return;
    
    setIsSubmitting(true);
    submitMutation.mutate({
      protocol_id: protocol.id,
      protocol_title: protocol.title,
      protocol_type: protocol.type,
      feedback_type: feedbackType,
      title: title.trim(),
      description: description.trim(),
      section_reference: sectionRef.trim() || undefined,
      severity,
      author_name: currentUser.full_name || currentUser.email,
      author_email: currentUser.email
    });
  };

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-lg overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-700 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">Submit Feedback</h2>
            <p className="text-slate-400 text-sm">{protocol.title}</p>
          </div>
          <button onClick={handleClose} className="p-2 hover:bg-slate-700 rounded-lg">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Success State */}
        {isSuccess ? (
          <div className="p-8 text-center">
            <div className="w-16 h-16 bg-green-600/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Feedback Submitted!</h3>
            <p className="text-slate-400">Thank you for helping improve our protocols.</p>
          </div>
        ) : (
          <>
            {/* Step 1: Choose Type */}
            {step === 1 && (
              <div className="p-4">
                <p className="text-slate-400 text-sm mb-4">What type of feedback do you have?</p>
                <div className="grid grid-cols-2 gap-3">
                  {FEEDBACK_TYPES.map(type => {
                    const Icon = type.icon;
                    const isSelected = feedbackType === type.id;
                    return (
                      <button
                        key={type.id}
                        onClick={() => setFeedbackType(type.id)}
                        className={`p-4 rounded-xl border-2 transition-all text-left ${
                          isSelected 
                            ? `border-${type.color}-500 bg-${type.color}-600/20` 
                            : 'border-slate-700 hover:border-slate-600 bg-slate-700/30'
                        }`}
                      >
                        <Icon className={`w-6 h-6 mb-2 ${isSelected ? `text-${type.color}-400` : 'text-slate-400'}`} />
                        <p className="text-white font-medium text-sm">{type.label}</p>
                        <p className="text-slate-500 text-xs mt-1">{type.description}</p>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 flex justify-end">
                  <Button
                    onClick={() => setStep(2)}
                    disabled={!feedbackType}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    Continue
                  </Button>
                </div>
              </div>
            )}

            {/* Step 2: Details */}
            {step === 2 && (
              <div className="p-4 space-y-4">
                <div>
                  <label className="text-slate-400 text-sm block mb-1">Title</label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Brief summary of your feedback"
                    className="bg-slate-700 border-slate-600 text-white"
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-sm block mb-1">Section Reference (optional)</label>
                  <Input
                    value={sectionRef}
                    onChange={(e) => setSectionRef(e.target.value)}
                    placeholder="e.g., Page 3, Step 5, or 'Dosing Table'"
                    className="bg-slate-700 border-slate-600 text-white"
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-sm block mb-1">Description</label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Provide detailed information about your feedback..."
                    className="bg-slate-700 border-slate-600 text-white min-h-[120px]"
                  />
                </div>

                {(feedbackType === 'error' || feedbackType === 'outdated') && (
                  <div>
                    <label className="text-slate-400 text-sm block mb-2">Severity</label>
                    <div className="flex gap-2">
                      {SEVERITY_OPTIONS.map(opt => (
                        <button
                          key={opt.id}
                          onClick={() => setSeverity(opt.id)}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                            severity === opt.id 
                              ? `${opt.color} text-white` 
                              : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-between pt-2">
                  <Button
                    variant="ghost"
                    onClick={() => setStep(1)}
                    className="text-slate-400"
                  >
                    Back
                  </Button>
                  <Button
                    onClick={handleSubmit}
                    disabled={!title.trim() || !description.trim() || submitMutation.isPending}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {submitMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4 mr-2" />
                        Submit Feedback
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </motion.div>
    </motion.div>
  );
}