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
      <div className="grid grid-cols-3 gap-1.5 bg-slate-800/60 rounded-xl p-1.5 border border-slate-700/50">
        {MAINTENANCE_TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center gap-1 py-2.5 px-1 rounded-lg text-xs font-medium transition-all ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white shadow-lg'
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
        {activeTab === 'apparatus' && <ApparatusStatus />}
        {activeTab === 'documents' && <ApparatusDocumentManager stations={stations} currentUser={currentUser} />}
        {activeTab === 'calendar' && <MaintenanceCalendar stations={stations} currentUser={currentUser} />}
      </div>
    </div>
  );
}