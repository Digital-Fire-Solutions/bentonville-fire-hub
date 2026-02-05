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
        title="🚒 The Bay"
        subtitle="Step into the apparatus floor - let's check the rigs"
        icon={ClipboardCheck}
        iconColor="bg-gradient-to-br from-green-500 to-emerald-600"
        iconGlow="bg-green-500/40"
        showBack={navigationState?.onBack || activeSection !== 'checks'}
        onBackClick={navigationState?.onBack || (() => navigate(createPageUrl('Home')))}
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
                  <div className="w-5 h-5 bg-green-500 rounded flex items-center justify-center">
                    <ClipboardCheck className="w-3 h-3 text-white" />
                  </div>
                  <span>🚒 Apparatus Bay</span>
                </div>
              </SelectItem>
              {isParamedic && (
                <SelectItem value="narcotic-checks" className="text-white">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 bg-purple-500 rounded flex items-center justify-center">
                      <Shield className="w-3 h-3 text-white" />
                    </div>
                    <span>💊 Med Room - Narcotics</span>
                  </div>
                </SelectItem>
              )}
              <SelectItem value="receipts" className="text-white">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 bg-blue-500 rounded flex items-center justify-center">
                    <FileText className="w-3 h-3 text-white" />
                  </div>
                  <span>📄 Office - Receipts</span>
                </div>
              </SelectItem>
              {isAdmin && (
                <>
                  <SelectItem value="apparatus" className="text-white">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 bg-amber-500 rounded flex items-center justify-center">
                        <Package className="w-3 h-3 text-white" />
                      </div>
                      <span>📋 Status Board</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="maintenance" className="text-white">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 bg-pink-500 rounded flex items-center justify-center">
                        <FileBarChart className="w-3 h-3 text-white" />
                      </div>
                      <span>🔧 Maintenance Shop</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="admin" className="text-white">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 bg-indigo-500 rounded flex items-center justify-center">
                        <Settings className="w-3 h-3 text-white" />
                      </div>
                      <span>👔 Chief's Office</span>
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