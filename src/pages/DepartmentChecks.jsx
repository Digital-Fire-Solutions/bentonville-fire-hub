import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, Settings, FileText, TrendingUp, FileBarChart, Shield, Package, Pill } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSwipeable } from 'react-swipeable';
import { createPageUrl } from '@/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import StationChecksView from '../components/checks/StationChecksView';
import DocumentsView from '../components/checks/DocumentsView';
import ResourceManagement from '../components/checks/ResourceManagement';
import NarcoticsManager from '../components/checks/NarcoticsManager';
import NarcoticsChecks from '../components/checks/NarcoticsChecks';
import ApparatusDocumentManager from '../components/checks/ApparatusDocumentManager';
import ReportGenerator from '../components/checks/ReportGenerator';
import ChecksAdmin from '../components/checks/ChecksAdmin';

export default function DepartmentChecks() {
  const [currentUser, setCurrentUser] = useState(null);
  const [activeSection, setActiveSection] = useState('checks');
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
  const isParamedic = currentUser?.role === 'paramedic' || isAdmin;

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
        <div className="space-y-4 sm:space-y-6">
          <Select value={activeSection} onValueChange={setActiveSection}>
            <SelectTrigger className="w-full bg-slate-900/40 backdrop-blur-sm border-white/10 text-white h-12">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 text-white">
              <SelectItem value="checks" className="text-white">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-green-400" />
                  <span>Station Checks</span>
                </div>
              </SelectItem>
              <SelectItem value="documents" className="text-white">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-400" />
                  <span>Documents</span>
                </div>
              </SelectItem>
              {isAdmin && (
                <SelectItem value="narcotics" className="text-white">
                  <div className="flex items-center gap-2">
                    <Pill className="w-4 h-4 text-red-400" />
                    <span>Narcotics Admin</span>
                  </div>
                </SelectItem>
              )}
              {isParamedic && (
                <SelectItem value="narcotic-checks" className="text-white">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-purple-400" />
                    <span>Narcotics Checks</span>
                  </div>
                </SelectItem>
              )}
              <SelectItem value="receipts" className="text-white">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-green-400" />
                  <span>Receipts & Invoices</span>
                </div>
              </SelectItem>
              {isAdmin && (
                <>
                  <SelectItem value="resources" className="text-white">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-amber-400" />
                      <span>Resource Status</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="reports" className="text-white">
                    <div className="flex items-center gap-2">
                      <FileBarChart className="w-4 h-4 text-purple-400" />
                      <span>Reports</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="admin" className="text-white">
                    <div className="flex items-center gap-2">
                      <Settings className="w-4 h-4 text-indigo-400" />
                      <span>Admin Setup</span>
                    </div>
                  </SelectItem>
                </>
              )}
            </SelectContent>
          </Select>

          {activeSection === 'checks' && <StationChecksView stations={stations} currentUser={currentUser} />}
          {activeSection === 'documents' && <DocumentsView stations={stations} />}
          {isAdmin && activeSection === 'narcotics' && <NarcoticsManager stations={stations} currentUser={currentUser} />}
          {isParamedic && activeSection === 'narcotic-checks' && <NarcoticsChecks stations={stations} currentUser={currentUser} />}
          {activeSection === 'receipts' && <ApparatusDocumentManager stations={stations} currentUser={currentUser} />}
          {isAdmin && activeSection === 'resources' && <ResourceManagement stations={stations} currentUser={currentUser} />}
          {isAdmin && activeSection === 'reports' && <ReportGenerator stations={stations} />}
          {isAdmin && activeSection === 'admin' && <ChecksAdmin stations={stations} />}
        </div>
      </ContentContainer>
    </PageContainer>
  );
}