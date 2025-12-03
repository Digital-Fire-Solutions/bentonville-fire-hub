import React from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Lightbulb, Check, X, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { format } from 'date-fns';

export default function PendingSuggestionsWidget({ suggestions, currentUser }) {
  const queryClient = useQueryClient();

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status, authorEmail, title }) => {
      await base44.entities.ProtocolSuggestion.update(id, {
        status,
        reviewed_by: currentUser.full_name,
        reviewed_date: new Date().toISOString()
      });
      await base44.entities.ProtocolNotification.create({
        user_email: authorEmail,
        protocol_id: '',
        type: 'suggestion_status',
        message: `Your suggestion "${title}" was ${status}`
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['all-suggestions']);
    }
  });

  return (
    <Card className="bg-slate-800/50 border-slate-700/50 h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-white">
          <Lightbulb className="w-5 h-5 text-amber-400" />
          Pending Suggestions
          {suggestions.length > 0 && (
            <span className="ml-auto text-sm bg-amber-600/20 text-amber-400 px-2 py-0.5 rounded">
              {suggestions.length}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 max-h-80 overflow-y-auto">
        {suggestions.length === 0 ? (
          <div className="text-center py-8">
            <Check className="w-8 h-8 text-green-400 mx-auto mb-2" />
            <p className="text-slate-400 text-sm">All caught up!</p>
          </div>
        ) : (
          suggestions.slice(0, 5).map(suggestion => (
            <div key={suggestion.id} className="bg-slate-700/30 rounded-lg p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <h4 className="text-white font-medium text-sm truncate">{suggestion.title}</h4>
                  <p className="text-slate-400 text-xs">by {suggestion.author_name}</p>
                  <p className="text-slate-500 text-xs mt-1">
                    {format(new Date(suggestion.created_date), 'MMM d, h:mm a')}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    onClick={() => updateStatusMutation.mutate({
                      id: suggestion.id,
                      status: 'approved',
                      authorEmail: suggestion.author_email,
                      title: suggestion.title
                    })}
                    className="h-7 px-2 bg-green-600 hover:bg-green-700"
                  >
                    <Check className="w-3 h-3" />
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => updateStatusMutation.mutate({
                      id: suggestion.id,
                      status: 'rejected',
                      authorEmail: suggestion.author_email,
                      title: suggestion.title
                    })}
                    className="h-7 px-2 bg-red-600 hover:bg-red-700"
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              </div>
              <p className="text-slate-300 text-xs mt-2 line-clamp-2">{suggestion.description}</p>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}