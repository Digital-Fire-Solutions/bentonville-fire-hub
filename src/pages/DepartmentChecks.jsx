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
          <TabsList className="w-full bg-slate-900/40 backdrop-blur-sm border border-white/10 p-1.5 grid grid-cols-2 sm:flex gap-1.5">
            <TabsTrigger 
              value="checks" 
              className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 sm:flex-row sm:flex-1 sm:py-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-green-500/20 data-[state=active]:to-emerald-600/20 data-[state=active]:border-green-500/50"
            >
              <ClipboardCheck className="w-5 h-5 sm:w-4 sm:h-4" />
              <span className="text-xs sm:text-sm font-medium">Station Checks</span>
            </TabsTrigger>
            <TabsTrigger 
              value="documents" 
              className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 sm:flex-row sm:flex-1 sm:py-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500/20 data-[state=active]:to-indigo-600/20 data-[state=active]:border-blue-500/50"
            >
              <FileText className="w-5 h-5 sm:w-4 sm:h-4" />
              <span className="text-xs sm:text-sm font-medium">Documents</span>
            </TabsTrigger>
            {isAdmin && (
              <>
                <TabsTrigger 
                  value="resources" 
                  className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 sm:flex-row sm:flex-1 sm:py-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-500/20 data-[state=active]:to-orange-600/20 data-[state=active]:border-amber-500/50"
                >
                  <TrendingUp className="w-5 h-5 sm:w-4 sm:h-4" />
                  <span className="text-xs sm:text-sm font-medium">Resources</span>
                </TabsTrigger>
                <TabsTrigger 
                  value="reports" 
                  className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 sm:flex-row sm:flex-1 sm:py-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500/20 data-[state=active]:to-pink-600/20 data-[state=active]:border-purple-500/50"
                >
                  <FileText className="w-5 h-5 sm:w-4 sm:h-4" />
                  <span className="text-xs sm:text-sm font-medium">Reports</span>
                </TabsTrigger>
                <TabsTrigger 
                  value="admin" 
                  className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 col-span-2 sm:col-span-1 sm:flex-row sm:flex-1 sm:py-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-red-500/20 data-[state=active]:to-rose-600/20 data-[state=active]:border-red-500/50"
                >
                  <Settings className="w-5 h-5 sm:w-4 sm:h-4" />
                  <span className="text-xs sm:text-sm font-medium">Admin</span>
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