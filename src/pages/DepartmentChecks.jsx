import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, Settings, FileText, FileBarChart, Shield, Package, Pill, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSwipeable } from 'react-swipeable';
import { createPageUrl } from '@/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import ApparatusCheckSelector from '../components/checks/ApparatusCheckSelector';
import ApparatusStatus from '../components/checks/ApparatusStatus';
import NarcoticsChecks from '../components/checks/NarcoticsChecks';
import ApparatusDocumentManager from '../components/checks/ApparatusDocumentManager';
import MaintenanceCalendar from '../components/checks/MaintenanceCalendar';
import ChecksAdmin from '../components/checks/ChecksAdmin';

export default function DepartmentChecks() {
  const [currentUser, setCurrentUser] = useState(null);
  const [activeSection, setActiveSection] = useState('checks');
  const [navigationState, setNavigationState] = useState(null);
  const navigate = useNavigate();

  const swipeHandlers = useSwipeable({
    onSwipedRight: () => {
      if (activeSection === 'checks' && !navigationState?.onBack) {
        navigate(createPageUrl('Home'));
      }
    },
    onSwipedLeft: () => {
      if (activeSection === 'checks' && !navigationState?.onBack) {
        navigate(createPageUrl('EmployeeScheduler'));
      }
    },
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
        showBack={navigationState?.onBack || activeSection !== 'checks'}
        onBackClick={navigationState?.onBack || (() => navigate(createPageUrl('Home')))}
      />

      <ContentContainer maxWidth="7xl">
        <div className="space-y-6">
          <Select value={activeSection} onValueChange={setActiveSection}>
            <SelectTrigger className="w-full bg-slate-900/50 backdrop-blur-xl border-white/20 text-white h-14 text-base font-medium shadow-lg hover:bg-slate-900/60 transition-all">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-900 border-slate-700/50 text-white shadow-2xl backdrop-blur-xl">
              <SelectItem value="checks" className="text-white hover:bg-slate-800/50 cursor-pointer transition-colors">
                <div className="flex items-center gap-3 py-1">
                  <div className="w-8 h-8 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg flex items-center justify-center shadow-lg">
                    <ClipboardCheck className="w-4 h-4 text-white" />
                  </div>
                  <span className="font-medium">Station Checks</span>
                </div>
              </SelectItem>
              {isParamedic && (
                <SelectItem value="narcotic-checks" className="text-white hover:bg-slate-800/50 cursor-pointer transition-colors">
                  <div className="flex items-center gap-3 py-1">
                    <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-purple-700 rounded-lg flex items-center justify-center shadow-lg">
                      <Shield className="w-4 h-4 text-white" />
                    </div>
                    <span className="font-medium">Narcotics Checks</span>
                  </div>
                </SelectItem>
              )}
              <SelectItem value="receipts" className="text-white hover:bg-slate-800/50 cursor-pointer transition-colors">
                <div className="flex items-center gap-3 py-1">
                  <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-blue-700 rounded-lg flex items-center justify-center shadow-lg">
                    <FileText className="w-4 h-4 text-white" />
                  </div>
                  <span className="font-medium">Receipts & Invoices</span>
                </div>
              </SelectItem>
              {isAdmin && (
                <>
                  <SelectItem value="apparatus" className="text-white hover:bg-slate-800/50 cursor-pointer transition-colors">
                    <div className="flex items-center gap-3 py-1">
                      <div className="w-8 h-8 bg-gradient-to-br from-amber-500 to-orange-600 rounded-lg flex items-center justify-center shadow-lg">
                        <Package className="w-4 h-4 text-white" />
                      </div>
                      <span className="font-medium">Apparatus Status</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="maintenance" className="text-white hover:bg-slate-800/50 cursor-pointer transition-colors">
                    <div className="flex items-center gap-3 py-1">
                      <div className="w-8 h-8 bg-gradient-to-br from-pink-500 to-pink-700 rounded-lg flex items-center justify-center shadow-lg">
                        <FileBarChart className="w-4 h-4 text-white" />
                      </div>
                      <span className="font-medium">Maintenance Calendar</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="admin" className="text-white hover:bg-slate-800/50 cursor-pointer transition-colors">
                    <div className="flex items-center gap-3 py-1">
                      <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-indigo-700 rounded-lg flex items-center justify-center shadow-lg">
                        <Settings className="w-4 h-4 text-white" />
                      </div>
                      <span className="font-medium">Admin Setup</span>
                    </div>
                  </SelectItem>
                </>
              )}
            </SelectContent>
          </Select>

          {activeSection === 'checks' && <ApparatusCheckSelector currentUser={currentUser} onNavigationChange={setNavigationState} />}
          {isParamedic && activeSection === 'narcotic-checks' && <NarcoticsChecks stations={stations} currentUser={currentUser} />}
          {activeSection === 'receipts' && <ApparatusDocumentManager stations={stations} currentUser={currentUser} />}
          {isAdmin && activeSection === 'apparatus' && <ApparatusStatus />}
          {isAdmin && activeSection === 'maintenance' && <MaintenanceCalendar stations={stations} currentUser={currentUser} />}
          {isAdmin && activeSection === 'admin' && <ChecksAdmin stations={stations} />}
        </div>
      </ContentContainer>
    </PageContainer>
  );
}