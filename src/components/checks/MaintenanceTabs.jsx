import React, { useState } from 'react';
import { Package, FileText, FileBarChart } from 'lucide-react';
import ApparatusDocumentManager from './ApparatusDocumentManager';
import ApparatusStatus from './ApparatusStatus';
import MaintenanceCalendar from './MaintenanceCalendar';

const MAINTENANCE_TABS = [
  { id: 'apparatus', label: 'Apparatus Status', icon: Package },
  { id: 'documents', label: 'Receipts & Invoices', icon: FileText },
  { id: 'calendar', label: 'Maintenance Calendar', icon: FileBarChart },
];

export default function MaintenanceTabs({ stations, currentUser }) {
  const [activeTab, setActiveTab] = useState('apparatus');

  return (
    <div className="space-y-4">
      {/* Tab Navigation */}
      <div className="flex gap-2 border-b border-slate-700/50 overflow-x-auto">
        {MAINTENANCE_TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-blue-500 text-blue-400'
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
        {activeTab === 'apparatus' && <ApparatusStatus />}
        {activeTab === 'documents' && <ApparatusDocumentManager stations={stations} currentUser={currentUser} />}
        {activeTab === 'calendar' && <MaintenanceCalendar stations={stations} currentUser={currentUser} />}
      </div>
    </div>
  );
}