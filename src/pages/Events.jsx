import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar } from 'lucide-react';
import EventCalendar from '../components/calendar/EventCalendar';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';

export default function Events() {
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const isAdmin = currentUser?.role === 'admin';

  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => base44.entities.Event.list(),
    retry: 1,
    staleTime: 5 * 60 * 1000
  });

  const addEventMutation = useMutation({
    mutationFn: (eventData) => base44.entities.Event.create(eventData),
    onSuccess: () => queryClient.invalidateQueries(['events'])
  });

  const deleteEventMutation = useMutation({
    mutationFn: (id) => base44.entities.Event.delete(id),
    onSuccess: () => queryClient.invalidateQueries(['events'])
  });

  return (
    <PageContainer>
      <PageHeader
        title="Events"
        subtitle="Department Calendar"
        icon={Calendar}
        iconColor="bg-gradient-to-br from-amber-500 to-orange-600"
        iconGlow="bg-amber-500/40"
      />

      <ContentContainer>
        {!isAdmin && (
          <p className="text-slate-400 text-sm mb-4 bg-slate-900/40 backdrop-blur-sm border border-white/10 rounded-xl px-4 py-3">
            Only administrators can add or remove events.
          </p>
        )}
        <EventCalendar
          events={events}
          isAdmin={isAdmin}
          onAddEvent={(data) => addEventMutation.mutate(data)}
          onDeleteEvent={(id) => deleteEventMutation.mutate(id)}
          eventType="general"
        />
      </ContentContainer>
    </PageContainer>
  );
}