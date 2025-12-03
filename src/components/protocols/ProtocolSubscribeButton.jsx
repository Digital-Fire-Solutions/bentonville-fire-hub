import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function ProtocolSubscribeButton({ protocolId, currentUser }) {
  const queryClient = useQueryClient();

  const { data: subscription } = useQuery({
    queryKey: ['protocol-subscription', protocolId, currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const subs = await base44.entities.ProtocolSubscription.filter({
        protocol_id: protocolId,
        user_email: currentUser.email
      });
      return subs[0] || null;
    },
    enabled: !!currentUser?.email
  });

  const subscribeMutation = useMutation({
    mutationFn: async () => {
      if (subscription) {
        return base44.entities.ProtocolSubscription.delete(subscription.id);
      } else {
        return base44.entities.ProtocolSubscription.create({
          protocol_id: protocolId,
          user_email: currentUser.email,
          notify_updates: true,
          notify_comments: true
        });
      }
    },
    onSuccess: () => queryClient.invalidateQueries(['protocol-subscription', protocolId])
  });

  const isSubscribed = !!subscription;

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => subscribeMutation.mutate()}
      disabled={subscribeMutation.isPending}
      className={`border-slate-600 ${isSubscribed ? 'bg-blue-600/20 text-blue-400 border-blue-600/50' : 'text-slate-300 hover:bg-slate-700'}`}
    >
      {isSubscribed ? (
        <>
          <Bell className="w-4 h-4 mr-2 fill-current" />
          Subscribed
        </>
      ) : (
        <>
          <BellOff className="w-4 h-4 mr-2" />
          Subscribe
        </>
      )}
    </Button>
  );
}