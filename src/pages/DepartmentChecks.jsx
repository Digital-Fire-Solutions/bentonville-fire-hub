import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, Settings, FileText, FileBarChart, Shield, Package, Pill, ArrowLeft, Menu, X, BarChart2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import SwipeableDrawer from '../components/layout/SwipeableDrawer';
import ApparatusCheckSelector from '../components/checks/ApparatusCheckSelector';
import ApparatusStatus from '../components/checks/ApparatusStatus';
import NarcoticsChecks from '../components/checks/NarcoticsChecks';
import ApparatusDocumentManager from '../components/checks/ApparatusDocumentManager';
import MaintenanceCalendar from '../components/checks/MaintenanceCalendar';
import ChecksAdmin from '../components/checks/ChecksAdmin';
import CheckComplianceDashboard from '../components/checks/CheckComplianceDashboard';
import { useIsAdmin } from '../hooks/useIsAdmin';

export default function DepartmentChecks() {
  const [currentUser, setCurrentUser] = useState(null);
  const [navigationState, setNavigationState] = useState(null);
  const [showNavDrawer, setShowNavDrawer] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const activeSection = searchParams.get('tab') || 'checks';
  const setActiveSection = (tab) => navigate(`/DepartmentChecks?tab=${tab}`);

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const isAdminByRank = useIsAdmin(currentUser);
  const isAdmin = isAdminByRank || currentUser?.role === 'admin';

  // Narcotics access: admin, or user whose rank grants narcotics access, or legacy 'paramedic' role
  const isParamedic = isAdmin || currentUser?.role === 'paramedic' || currentUser?.narcotics_access === true;

  const { data: stations = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'number'),
    staleTime: 5 * 60 * 1000
  });

  if (!currentUser) return null;

  return (
    <PageContainer>
      <PageHeader
        title="Department Checks"
        subtitle="Equipment & Station Inspections"
        icon={ClipboardCheck}
        iconColor="bg-gradient-to-br from-sky-500 to-cyan-600"
        iconGlow="bg-sky-500/40"
        headerBg="linear-gradient(135deg, rgba(10,35,55,0.97) 0%, rgba(5,45,65,0.93) 40%, rgba(15,23,42,0.95) 100%)"
        accentColor="#0ea5e9"
        showBack={navigationState?.onBack || activeSection !== 'checks'}
        onBackClick={navigationState?.onBack || (() => navigate(createPageUrl('Home')))}
        leftContent={
          <button
            onClick={() => setShowNavDrawer(true)}
            className="flex md:hidden items-center gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-all backdrop-blur-sm relative z-50"
          >
            <Menu className="w-4 h-4" />
            <span className="text-sm font-medium hidden sm:inline">
              {activeSection === 'checks' ? 'Station Checks' : activeSection === 'narcotic-checks' ? 'Narcotics' : activeSection === 'receipts' ? 'Receipts' : activeSection === 'apparatus' ? 'Apparatus' : activeSection === 'maintenance' ? 'Maintenance' : 'Admin'}
            </span>
          </button>
        }
      />

      <ContentContainer maxWidth="7xl">
        <div className="space-y-6">
          {/* Skeleton loader while data loads */}
          {!currentUser && (
            <div className="space-y-4 animate-pulse">
              <div className="h-12 bg-slate-800/60 rounded-xl" />
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[...Array(3)].map((_, i) => <div key={i} className="h-28 bg-slate-800/60 rounded-xl" />)}
              </div>
            </div>
          )}

          {/* Slide-out Drawer */}
          {showNavDrawer && createPortal(
            <SwipeableDrawer onClose={() => setShowNavDrawer(false)}>
              <div className="fixed top-0 left-0 h-full w-52 z-[9999] bg-slate-900 border-r border-slate-700/50 shadow-2xl flex flex-col translate-x-0">
                <div className="p-4 border-b border-slate-700/50">
                  <div className="flex items-center justify-between">
                    <h2 className="text-white font-bold text-sm">Department Checks</h2>
                    <button onClick={() => setShowNavDrawer(false)} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
                  <button
                    onClick={() => { setActiveSection('checks'); setShowNavDrawer(false); }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                      activeSection === 'checks' 
                        ? 'bg-green-500/25 text-green-300 border-l-2 border-green-500'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                    }`}
                  >
                    <span className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${
                      activeSection === 'checks' ? '' : 'bg-green-500/15 text-green-400'
                    }`}>
                      <ClipboardCheck className="w-3.5 h-3.5" />
                    </span>
                    <span className="flex-1 text-left text-xs">Station Checks</span>
                  </button>

                  {isParamedic && (
                    <button
                      onClick={() => { setActiveSection('narcotic-checks'); setShowNavDrawer(false); }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                        activeSection === 'narcotic-checks' 
                          ? 'bg-purple-500/25 text-purple-300 border-l-2 border-purple-500'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                      }`}
                    >
                      <span className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${
                        activeSection === 'narcotic-checks' ? '' : 'bg-purple-500/15 text-purple-400'
                      }`}>
                        <Shield className="w-3.5 h-3.5" />
                      </span>
                      <span className="flex-1 text-left text-xs">Narcotics Checks</span>
                    </button>
                  )}

                  <button
                    onClick={() => { setActiveSection('receipts'); setShowNavDrawer(false); }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                      activeSection === 'receipts' 
                        ? 'bg-blue-500/25 text-blue-300 border-l-2 border-blue-500'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                    }`}
                  >
                    <span className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${
                      activeSection === 'receipts' ? '' : 'bg-blue-500/15 text-blue-400'
                    }`}>
                      <FileText className="w-3.5 h-3.5" />
                    </span>
                    <span className="flex-1 text-left text-xs">Receipts & Invoices</span>
                  </button>

                  {isAdmin && (
                    <>
                      <div className="my-2 border-t border-slate-700/50" />
                      
                      <button
                        onClick={() => { setActiveSection('apparatus'); setShowNavDrawer(false); }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                          activeSection === 'apparatus' 
                            ? 'bg-amber-500/25 text-amber-300 border-l-2 border-amber-500'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                        }`}
                      >
                        <span className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${
                          activeSection === 'apparatus' ? '' : 'bg-amber-500/15 text-amber-400'
                        }`}>
                          <Package className="w-3.5 h-3.5" />
                        </span>
                        <span className="flex-1 text-left text-xs">Apparatus Status</span>
                      </button>

                      <button
                        onClick={() => { setActiveSection('maintenance'); setShowNavDrawer(false); }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                          activeSection === 'maintenance' 
                            ? 'bg-pink-500/25 text-pink-300 border-l-2 border-pink-500'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                        }`}
                      >
                        <span className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${
                          activeSection === 'maintenance' ? '' : 'bg-pink-500/15 text-pink-400'
                        }`}>
                          <FileBarChart className="w-3.5 h-3.5" />
                        </span>
                        <span className="flex-1 text-left text-xs">Maintenance Calendar</span>
                      </button>

                      <button
                        onClick={() => { setActiveSection('compliance'); setShowNavDrawer(false); }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                          activeSection === 'compliance'
                            ? 'bg-teal-500/25 text-teal-300 border-l-2 border-teal-500'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                        }`}
                      >
                        <span className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${
                          activeSection === 'compliance' ? '' : 'bg-teal-500/15 text-teal-400'
                        }`}>
                          <BarChart2 className="w-3.5 h-3.5" />
                        </span>
                        <span className="flex-1 text-left text-xs">Compliance Report</span>
                      </button>

                      <button
                        onClick={() => { setActiveSection('admin'); setShowNavDrawer(false); }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                          activeSection === 'admin' 
                            ? 'bg-indigo-500/25 text-indigo-300 border-l-2 border-indigo-500'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                        }`}
                      >
                        <span className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${
                          activeSection === 'admin' ? '' : 'bg-indigo-500/15 text-indigo-400'
                        }`}>
                          <Settings className="w-3.5 h-3.5" />
                        </span>
                        <span className="flex-1 text-left text-xs">Admin Setup</span>
                      </button>
                    </>
                  )}
                </nav>
              </div>
            </SwipeableDrawer>,
            document.body
          )}

          {/* Content Area */}
          <div className="min-h-[50vh]">
            {activeSection === 'checks' && <ApparatusCheckSelector currentUser={currentUser} onNavigationChange={setNavigationState} />}
            {isParamedic && activeSection === 'narcotic-checks' && <NarcoticsChecks stations={stations} currentUser={currentUser} />}
            {activeSection === 'receipts' && <ApparatusDocumentManager stations={stations} currentUser={currentUser} />}
            {isAdmin && activeSection === 'apparatus' && <ApparatusStatus />}
            {isAdmin && activeSection === 'maintenance' && <MaintenanceCalendar stations={stations} currentUser={currentUser} />}
            {isAdmin && activeSection === 'compliance' && <CheckComplianceDashboard stations={stations} currentUser={currentUser} />}
            {isAdmin && activeSection === 'admin' && <ChecksAdmin stations={stations} currentUser={currentUser} onNavigationChange={setNavigationState} />}
          </div>
        </div>
      </ContentContainer>
    </PageContainer>
  );
}