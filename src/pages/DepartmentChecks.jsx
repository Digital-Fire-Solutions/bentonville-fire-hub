import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, ChevronLeft, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSwipeable } from 'react-swipeable';
import { createPageUrl } from '@/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import StationSelector from '../components/checks/StationSelector';
import ChecklistViewer from '../components/checks/ChecklistViewer';
import ResourceManagement from '../components/checks/ResourceManagement';
import ChecklistEditor from '../components/checks/ChecklistEditor';
import DocumentsTab from '../components/checks/DocumentsTab';
import ReportGenerator from '../components/checks/ReportGenerator';

export default function DepartmentChecks() {
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedStation, setSelectedStation] = useState(null);
  const navigate = useNavigate();

  const swipeHandlers = useSwipeable({
    onSwipedRight: () => navigate(createPageUrl('Home')),
    preventScrollOnSwipe: true,
    trackMouse: false
  });

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const isAdmin = currentUser?.role === 'admin';

  const { data: stations = [] } = useQuery({
    queryKey: ['check-stations'],
    queryFn: () => base44.entities.CheckStation.filter({ is_active: true }, 'order'),
    staleTime: 5 * 60 * 1000
  });

  if (!currentUser) return null;

  return (
    <PageContainer {...swipeHandlers}>
      <PageHeader
        title="Department Checks"
        subtitle="Daily inspections & resource management"
        icon={ClipboardCheck}
        iconColor="bg-gradient-to-br from-emerald-500 to-teal-600"
        iconGlow="bg-emerald-500/40"
      />

      <ContentContainer maxWidth="7xl">
        {!selectedStation ? (
          <StationSelector 
            stations={stations} 
            onSelect={setSelectedStation}
            isAdmin={isAdmin}
          />
        ) : (
          <Tabs defaultValue="checklist" className="space-y-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSelectedStation(null)}
                className="p-2 hover:bg-slate-700/50 rounded-lg transition-colors"
              >
                <ChevronLeft className="w-5 h-5 text-slate-400" />
              </button>
              <TabsList className="bg-slate-900/40 backdrop-blur-sm border border-white/10 p-1 flex-1">
                <TabsTrigger value="checklist" className="text-sm">Daily Checks</TabsTrigger>
                <TabsTrigger value="documents" className="text-sm">Documents</TabsTrigger>
                {isAdmin && <TabsTrigger value="resources" className="text-sm">Resources</TabsTrigger>}
                {isAdmin && <TabsTrigger value="reports" className="text-sm">Reports</TabsTrigger>}
                {isAdmin && <TabsTrigger value="settings" className="text-sm"><Settings className="w-4 h-4" /></TabsTrigger>}
              </TabsList>
            </div>

            <TabsContent value="checklist">
              <ChecklistViewer 
                station={selectedStation}
                currentUser={currentUser}
              />
            </TabsContent>

            <TabsContent value="documents">
              <DocumentsTab stationId={selectedStation.id} />
            </TabsContent>

            {isAdmin && (
              <TabsContent value="resources">
                <ResourceManagement 
                  station={selectedStation}
                  currentUser={currentUser}
                />
              </TabsContent>
            )}

            {isAdmin && (
              <TabsContent value="reports">
                <ReportGenerator stationId={selectedStation.id} />
              </TabsContent>
            )}

            {isAdmin && (
              <TabsContent value="settings">
                <ChecklistEditor 
                  station={selectedStation}
                  currentUser={currentUser}
                />
              </TabsContent>
            )}
          </Tabs>
        )}
      </ContentContainer>
    </PageContainer>
  );
}