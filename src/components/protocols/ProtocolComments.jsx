import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Reply, Trash2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';

function CommentItem({ comment, currentUser, onReply, onDelete, replies, isAdmin }) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [replyContent, setReplyContent] = useState('');

  const handleReply = () => {
    if (!replyContent.trim()) return;
    onReply(comment.id, replyContent);
    setReplyContent('');
    setShowReplyForm(false);
  };

  const canDelete = isAdmin || comment.author_email === currentUser?.email;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-slate-700/30 rounded-lg p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-white">{comment.author_name}</span>
            <span className="text-xs text-slate-500">
              {format(new Date(comment.created_date), 'MMM d, yyyy h:mm a')}
            </span>
          </div>
          {comment.section_reference && (
            <span className="text-xs bg-blue-600/20 text-blue-400 px-2 py-0.5 rounded mb-2 inline-block">
              Re: {comment.section_reference}
            </span>
          )}
          <p className="text-slate-300 text-sm whitespace-pre-wrap">{comment.content}</p>
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => setShowReplyForm(!showReplyForm)}
            className="p-1.5 text-slate-400 hover:text-white transition-colors"
          >
            <Reply className="w-4 h-4" />
          </button>
          {canDelete && (
            <button
              onClick={() => onDelete(comment.id)}
              className="p-1.5 text-slate-400 hover:text-red-400 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Replies */}
      {replies.length > 0 && (
        <div className="mt-3 ml-4 pl-4 border-l-2 border-slate-600 space-y-3">
          {replies.map(reply => (
            <div key={reply.id} className="bg-slate-800/50 rounded-lg p-3">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-medium text-white text-sm">{reply.author_name}</span>
                <span className="text-xs text-slate-500">
                  {format(new Date(reply.created_date), 'MMM d, h:mm a')}
                </span>
              </div>
              <p className="text-slate-300 text-sm">{reply.content}</p>
            </div>
          ))}
        </div>
      )}

      {/* Reply Form */}
      <AnimatePresence>
        {showReplyForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3 ml-4 pl-4 border-l-2 border-slate-600"
          >
            <Textarea
              value={replyContent}
              onChange={(e) => setReplyContent(e.target.value)}
              placeholder="Write a reply..."
              className="bg-slate-800 border-slate-600 text-white text-sm min-h-[60px]"
            />
            <div className="flex gap-2 mt-2">
              <Button size="sm" onClick={handleReply} className="bg-blue-600 hover:bg-blue-700">
                <Send className="w-3 h-3 mr-1" /> Reply
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setShowReplyForm(false)}>
                Cancel
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function ProtocolComments({ protocolId, protocolTitle, currentUser, isAdmin }) {
  const [newComment, setNewComment] = useState('');
  const [sectionRef, setSectionRef] = useState('');
  const queryClient = useQueryClient();

  const { data: comments = [] } = useQuery({
    queryKey: ['protocol-comments', protocolId],
    queryFn: () => base44.entities.ProtocolComment.filter({ protocol_id: protocolId }, '-created_date')
  });

  const addCommentMutation = useMutation({
    mutationFn: async (data) => {
      const comment = await base44.entities.ProtocolComment.create(data);
      // Notify subscribers
      const subscriptions = await base44.entities.ProtocolSubscription.filter({ protocol_id: protocolId, notify_comments: true });
      for (const sub of subscriptions) {
        if (sub.user_email !== currentUser.email) {
          await base44.entities.ProtocolNotification.create({
            user_email: sub.user_email,
            protocol_id: protocolId,
            protocol_title: protocolTitle,
            type: 'new_comment',
            message: `${currentUser.full_name} commented on "${protocolTitle}"`,
            link: `ProtocolSection?type=EMS&section=${encodeURIComponent(protocolTitle)}`
          });
        }
      }
      return comment;
    },
    onSuccess: () => queryClient.invalidateQueries(['protocol-comments', protocolId])
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (id) => base44.entities.ProtocolComment.delete(id),
    onSuccess: () => queryClient.invalidateQueries(['protocol-comments', protocolId])
  });

  const handleSubmit = () => {
    if (!newComment.trim() || !currentUser) return;
    addCommentMutation.mutate({
      protocol_id: protocolId,
      content: newComment,
      author_name: currentUser.full_name,
      author_email: currentUser.email,
      section_reference: sectionRef || undefined
    });
    setNewComment('');
    setSectionRef('');
  };

  const handleReply = (parentId, content) => {
    if (!currentUser) return;
    addCommentMutation.mutate({
      protocol_id: protocolId,
      content,
      author_name: currentUser.full_name,
      author_email: currentUser.email,
      parent_id: parentId
    });
  };

  const topLevelComments = comments.filter(c => !c.parent_id);
  const getReplies = (parentId) => comments.filter(c => c.parent_id === parentId);

  return (
    <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-4">
      <div className="flex items-center gap-2 mb-4">
        <MessageCircle className="w-5 h-5 text-blue-400" />
        <h3 className="text-white font-semibold">Discussion</h3>
        <span className="text-slate-400 text-sm">({topLevelComments.length})</span>
      </div>

      {/* New Comment Form */}
      <div className="space-y-2 mb-6">
        <input
          type="text"
          value={sectionRef}
          onChange={(e) => setSectionRef(e.target.value)}
          placeholder="Section reference (optional, e.g., 'Page 3, Step 5')"
          className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-400"
        />
        <Textarea
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Add a comment or question..."
          className="bg-slate-700 border-slate-600 text-white min-h-[80px]"
        />
        <Button
          onClick={handleSubmit}
          disabled={!newComment.trim() || addCommentMutation.isPending}
          className="bg-blue-600 hover:bg-blue-700"
        >
          <Send className="w-4 h-4 mr-2" />
          Post Comment
        </Button>
      </div>

      {/* Comments List */}
      <div className="space-y-3">
        {topLevelComments.length === 0 ? (
          <p className="text-slate-400 text-sm text-center py-4">No comments yet. Be the first to start a discussion!</p>
        ) : (
          topLevelComments.map(comment => (
            <CommentItem
              key={comment.id}
              comment={comment}
              currentUser={currentUser}
              isAdmin={isAdmin}
              replies={getReplies(comment.id)}
              onReply={handleReply}
              onDelete={(id) => deleteCommentMutation.mutate(id)}
            />
          ))
        )}
      </div>
    </div>
  );
}