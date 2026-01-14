import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, Settings, FileText, TrendingUp, ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSwipeable } from 'react-swipeable';
import { createPageUrl } from '@/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import StationChecksView from '../components/checks/StationChecksView';
import ResourceManagement from '../components/checks/ResourceManagement';
import ChecksAdmin from '../components/checks/ChecksAdmin';
import DocumentsView from '../components/checks/DocumentsView';
import ReportGenerator from '../components/checks/ReportGenerator';

export default function DepartmentChecks() {
  const [currentUser, setCurrentUser] = useState(null);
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
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'number'),
    staleTime: 5 * 60 * 1000
  });

  if (!currentUser) return null;

  return (
    <PageContainer {...swipeHandlers}>
      <PageHeader
        title="Department Checks"
        subtitle="Equipment & Station Inspections"
        icon={ClipboardCheck}
        iconColor="bg-gradient-to-br from-green-500 to-emerald-600"
        iconGlow="bg-green-500/40"
      />

      <ContentContainer maxWidth="7xl">
        <Tabs defaultValue="checks" className="space-y-6">
          <TabsList className="bg-slate-900/40 backdrop-blur-sm border border-white/10 p-1 w-full">
            <TabsTrigger value="checks" className="flex-1">
              <ClipboardCheck className="w-4 h-4 mr-2" />
              Checks
            </TabsTrigger>
            <TabsTrigger value="documents" className="flex-1">
              <FileText className="w-4 h-4 mr-2" />
              Documents
            </TabsTrigger>
            {isAdmin && (
              <>
                <TabsTrigger value="resources" className="flex-1">
                  <TrendingUp className="w-4 h-4 mr-2" />
                  Resources
                </TabsTrigger>
                <TabsTrigger value="reports" className="flex-1">
                  <FileText className="w-4 h-4 mr-2" />
                  Reports
                </TabsTrigger>
                <TabsTrigger value="admin" className="flex-1">
                  <Settings className="w-4 h-4 mr-2" />
                  Admin
                </TabsTrigger>
              </>
            )}
          </TabsList>

          <TabsContent value="checks">
            <StationChecksView stations={stations} currentUser={currentUser} />
          </TabsContent>

          <TabsContent value="documents">
            <DocumentsView stations={stations} />
          </TabsContent>

          {isAdmin && (
            <>
              <TabsContent value="resources">
                <ResourceManagement stations={stations} currentUser={currentUser} />
              </TabsContent>

              <TabsContent value="reports">
                <ReportGenerator stations={stations} />
              </TabsContent>

              <TabsContent value="admin">
                <ChecksAdmin stations={stations} />
              </TabsContent>
            </>
          )}
        </Tabs>
      </ContentContainer>
    </PageContainer>
  );
}