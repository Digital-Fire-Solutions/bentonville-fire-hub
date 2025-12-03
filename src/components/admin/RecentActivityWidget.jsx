import React from 'react';
import { MessageCircle, Lightbulb, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { format } from 'date-fns';

export default function RecentActivityWidget({ comments, suggestions }) {
  // Combine and sort activities
  const activities = [
    ...comments.map(c => ({ ...c, activityType: 'comment', date: c.created_date })),
    ...suggestions.map(s => ({ ...s, activityType: 'suggestion', date: s.created_date }))
  ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10);

  return (
    <Card className="bg-slate-800/50 border-slate-700/50 h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-white">
          <Clock className="w-5 h-5 text-blue-400" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 max-h-80 overflow-y-auto">
        {activities.length === 0 ? (
          <div className="text-center py-8">
            <Clock className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <p className="text-slate-400 text-sm">No recent activity</p>
          </div>
        ) : (
          activities.map((activity, idx) => (
            <div key={`${activity.activityType}-${activity.id || idx}`} className="flex items-start gap-3 p-2 hover:bg-slate-700/30 rounded-lg transition-colors">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                activity.activityType === 'comment' ? 'bg-green-600/20' : 'bg-amber-600/20'
              }`}>
                {activity.activityType === 'comment' ? (
                  <MessageCircle className="w-4 h-4 text-green-400" />
                ) : (
                  <Lightbulb className="w-4 h-4 text-amber-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-sm">
                  <span className="font-medium">{activity.author_name}</span>
                  <span className="text-slate-400">
                    {activity.activityType === 'comment' ? ' commented' : ' suggested an edit'}
                  </span>
                </p>
                <p className="text-slate-400 text-xs truncate">
                  {activity.activityType === 'comment' ? activity.content : activity.title}
                </p>
                <p className="text-slate-500 text-xs mt-0.5">
                  {format(new Date(activity.date), 'MMM d, h:mm a')}
                </p>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}