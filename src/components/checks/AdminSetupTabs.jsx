import React, { useState } from 'react';
import { Settings, AlertCircle, Pill, BarChart2 } from 'lucide-react';
import ChecksAdmin from './ChecksAdmin';
import ChecklistAlertManager from '../admin/ChecklistAlertManager';
import NarcoticsAdmin from './NarcoticsAdmin';
import CheckComplianceDashboard from './CheckComplianceDashboard';

const ADMIN_TABS = [
  { id: 'checks', label: 'Check Items', icon: Settings },
  { id: 'alerts', label: 'Alerts', icon: AlertCircle },
  { id: 'narcotics', label: 'Narcotics', icon: Pill },
  { id: 'compliance', label: 'Compliance', icon: BarChart2 },
];

export default function AdminSetupTabs({ stations, currentUser, onNavigationChange }) {
  const [activeTab, setActiveTab] = useState('checks');

  return (
    <div className="space-y-4">
      {/* Tab Navigation */}
      <div className="grid grid-cols-4 gap-1.5 bg-slate-800/60 rounded-xl p-1.5 border border-slate-700/50">
        {ADMIN_TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center gap-1 py-2.5 px-1 rounded-lg text-xs font-medium transition-all ${
                activeTab === tab.id
                  ? 'bg-indigo-600 text-white shadow-lg'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
              }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span className="leading-tight text-center">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="min-h-[50vh]">
        {activeTab === 'checks' && <ChecksAdmin stations={stations} currentUser={currentUser} onNavigationChange={onNavigationChange} />}
        {activeTab === 'alerts' && <ChecklistAlertManager collapsed={false} onToggle={() => {}} />}
        {activeTab === 'narcotics' && <NarcoticsAdmin stations={stations} currentUser={currentUser} />}
        {activeTab === 'compliance' && <CheckComplianceDashboard stations={stations} currentUser={currentUser} />}
      </div>
    </div>
  );
}