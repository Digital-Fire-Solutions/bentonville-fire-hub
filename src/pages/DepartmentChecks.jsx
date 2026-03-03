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
        headerBg="linear-gradient(135deg, rgba(2,44,20,0.95) 0%, rgba(5,46,22,0.92) 40%, rgba(15,23,42,0.95) 100%)"
        accentColor="#22c55e"
        showBack={navigationState?.onBack || activeSection !== 'checks'}
        onBackClick={navigationState?.onBack || (() => navigate(createPageUrl('Home')))}
      />

      <ContentContainer maxWidth="7xl">
        <div className="space-y-6">
          {/* Section Selector Card */}
          <div className="bg-gradient-to-br from-slate-900/90 to-slate-800/80 backdrop-blur-xl border border-white/10 rounded-xl p-4 shadow-2xl">
            <div className="mb-3">
              <h2 className="text-base font-semibold text-white mb-0.5">Select Section</h2>
              <p className="text-xs text-slate-400">Choose which checks or reports to view</p>
            </div>
            <Select value={activeSection} onValueChange={setActiveSection}>
              <SelectTrigger className="w-full bg-slate-800/60 backdrop-blur-xl border-white/20 text-white h-12 text-sm font-medium shadow-lg hover:bg-slate-800/80 hover:border-white/30 transition-all rounded-lg">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-900/95 border-slate-700/50 text-white shadow-2xl backdrop-blur-2xl rounded-xl">
              <SelectItem value="checks" className="text-white hover:bg-slate-800/70 cursor-pointer transition-all my-0.5 rounded-lg focus:bg-slate-800/70">
                <div className="flex items-center gap-2.5 py-1.5">
                  <div className="w-8 h-8 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg flex items-center justify-center shadow-lg">
                    <ClipboardCheck className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <span className="font-semibold text-white text-sm">Station Checks</span>
                    <p className="text-xs text-slate-400">Daily equipment inspections</p>
                  </div>
                </div>
              </SelectItem>
              {isParamedic && (
                <SelectItem value="narcotic-checks" className="text-white hover:bg-slate-800/70 cursor-pointer transition-all my-0.5 rounded-lg focus:bg-slate-800/70">
                  <div className="flex items-center gap-2.5 py-1.5">
                    <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-purple-700 rounded-lg flex items-center justify-center shadow-lg">
                      <Shield className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <span className="font-semibold text-white text-sm">Narcotics Checks</span>
                      <p className="text-xs text-slate-400">Controlled substance tracking</p>
                    </div>
                  </div>
                </SelectItem>
              )}
              <SelectItem value="receipts" className="text-white hover:bg-slate-800/70 cursor-pointer transition-all my-0.5 rounded-lg focus:bg-slate-800/70">
                <div className="flex items-center gap-2.5 py-1.5">
                  <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-blue-700 rounded-lg flex items-center justify-center shadow-lg">
                    <FileText className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <span className="font-semibold text-white text-sm">Receipts & Invoices</span>
                    <p className="text-xs text-slate-400">Document management</p>
                  </div>
                </div>
              </SelectItem>
              {isAdmin && (
                <>
                  <SelectItem value="apparatus" className="text-white hover:bg-slate-800/70 cursor-pointer transition-all my-0.5 rounded-lg focus:bg-slate-800/70">
                    <div className="flex items-center gap-2.5 py-1.5">
                      <div className="w-8 h-8 bg-gradient-to-br from-amber-500 to-orange-600 rounded-lg flex items-center justify-center shadow-lg">
                        <Package className="w-4 h-4 text-white" />
                      </div>
                      <div>
                        <span className="font-semibold text-white text-sm">Apparatus Status</span>
                        <p className="text-xs text-slate-400">Fleet overview & metrics</p>
                      </div>
                    </div>
                  </SelectItem>
                  <SelectItem value="maintenance" className="text-white hover:bg-slate-800/70 cursor-pointer transition-all my-0.5 rounded-lg focus:bg-slate-800/70">
                    <div className="flex items-center gap-2.5 py-1.5">
                      <div className="w-8 h-8 bg-gradient-to-br from-pink-500 to-pink-700 rounded-lg flex items-center justify-center shadow-lg">
                        <FileBarChart className="w-4 h-4 text-white" />
                      </div>
                      <div>
                        <span className="font-semibold text-white text-sm">Maintenance Calendar</span>
                        <p className="text-xs text-slate-400">Service schedules & tasks</p>
                      </div>
                    </div>
                  </SelectItem>
                  <SelectItem value="admin" className="text-white hover:bg-slate-800/70 cursor-pointer transition-all my-0.5 rounded-lg focus:bg-slate-800/70">
                    <div className="flex items-center gap-2.5 py-1.5">
                      <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-indigo-700 rounded-lg flex items-center justify-center shadow-lg">
                        <Settings className="w-4 h-4 text-white" />
                      </div>
                      <div>
                        <span className="font-semibold text-white text-sm">Admin Setup</span>
                        <p className="text-xs text-slate-400">Configure checklists & alerts</p>
                      </div>
                    </div>
                  </SelectItem>
                </>
              )}
            </SelectContent>
          </Select>
          </div>

          {/* Content Area */}
          <div className="min-h-[50vh]">
            {activeSection === 'checks' && <ApparatusCheckSelector currentUser={currentUser} onNavigationChange={setNavigationState} />}
            {isParamedic && activeSection === 'narcotic-checks' && <NarcoticsChecks stations={stations} currentUser={currentUser} />}
            {activeSection === 'receipts' && <ApparatusDocumentManager stations={stations} currentUser={currentUser} />}
            {isAdmin && activeSection === 'apparatus' && <ApparatusStatus />}
            {isAdmin && activeSection === 'maintenance' && <MaintenanceCalendar stations={stations} currentUser={currentUser} />}
            {isAdmin && activeSection === 'admin' && <ChecksAdmin stations={stations} currentUser={currentUser} />}
          </div>
        </div>
      </ContentContainer>
    </PageContainer>
  );
}