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
      <div className="flex gap-2 border-b border-slate-700/50 overflow-x-auto">
        {ADMIN_TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-indigo-500 text-indigo-400'
                  : 'border-transparent text-slate-400 hover:text-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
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