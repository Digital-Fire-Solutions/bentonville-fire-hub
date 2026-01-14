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
import DocumentsView from '../components/checks/DocumentsView';
import ResourceManagement from '../components/checks/ResourceManagement';
import ReportGenerator from '../components/checks/ReportGenerator';
import ChecksAdmin from '../components/checks/ChecksAdmin';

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
        <Tabs defaultValue="checks" className="space-y-4 sm:space-y-6">
          <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
            <TabsList className="bg-slate-900/40 backdrop-blur-sm border border-white/10 p-1 inline-flex sm:w-full min-w-max">
              <TabsTrigger value="checks" className="flex-1 text-xs sm:text-sm whitespace-nowrap px-2 sm:px-4">
                <ClipboardCheck className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                <span className="hidden sm:inline">Checks</span>
              </TabsTrigger>
              <TabsTrigger value="documents" className="flex-1 text-xs sm:text-sm whitespace-nowrap px-2 sm:px-4">
                <FileText className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                <span className="hidden sm:inline">Documents</span>
              </TabsTrigger>
              {isAdmin && (
                <>
                  <TabsTrigger value="resources" className="flex-1 text-xs sm:text-sm whitespace-nowrap px-2 sm:px-4">
                    <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                    <span className="hidden sm:inline">Resources</span>
                  </TabsTrigger>
                  <TabsTrigger value="reports" className="flex-1 text-xs sm:text-sm whitespace-nowrap px-2 sm:px-4">
                    <FileText className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                    <span className="hidden sm:inline">Reports</span>
                  </TabsTrigger>
                  <TabsTrigger value="admin" className="flex-1 text-xs sm:text-sm whitespace-nowrap px-2 sm:px-4">
                    <Settings className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                    <span className="hidden sm:inline">Admin</span>
                  </TabsTrigger>
                </>
              )}
            </TabsList>
          </div>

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