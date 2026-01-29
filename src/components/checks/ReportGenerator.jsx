import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { useApparatusData } from '../hooks/useApparatusData';
import { FileText, Download, AlertTriangle, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Label } from '../ui/label';

export default function ReportGenerator({ stations }) {
  const [selectedStation, setSelectedStation] = useState('');
  const [selectedItem, setSelectedItem] = useState('');
  const [generatedReport, setGeneratedReport] = useState(null);
  const { categories, history } = useApparatusData();

  const { data: items = [] } = useQuery({
    queryKey: ['check-items-all'],
    queryFn: () => base44.entities.CheckItem.filter({ is_active: true }, 'name'),
    staleTime: 5 * 60 * 1000
  });

  const { data: logs = [] } = useQuery({
    queryKey: ['check-logs-alerts'],
    queryFn: () => base44.entities.CheckLog.filter({ status: 'alert' }, '-created_date', 500),
    staleTime: 2 * 60 * 1000
  });

  const { data: checkDocuments = [] } = useQuery({
    queryKey: ['check-documents-all'],
    queryFn: () => base44.entities.CheckDocument.list('-created_date', 500),
    staleTime: 2 * 60 * 1000
  });

  const { data: resourceStatuses = [] } = useQuery({
    queryKey: ['resource-statuses-all'],
    queryFn: () => base44.entities.ResourceStatus.list('-changed_date', 500),
    staleTime: 2 * 60 * 1000
  });

  const { data: resourceDocuments = [] } = useQuery({
    queryKey: ['resource-documents-all'],
    queryFn: () => base44.entities.ResourceDocument.list('-created_date', 500),
    staleTime: 2 * 60 * 1000
  });

  const { data: lineItems = [] } = useQuery({
    queryKey: ['check-line-items-all'],
    queryFn: () => base44.entities.CheckLineItem.list(),
    staleTime: 5 * 60 * 1000
  });

  const stationItems = selectedStation 
    ? items.filter(i => i.station_id === selectedStation)
    : [];

  const generateReport = () => {
    if (!selectedItem) return;

    const item = items.find(i => i.id === selectedItem);
    const station = stations.find(s => s.id === item.station_id);
    
    const itemAlerts = logs.filter(log => log.item_id === selectedItem);
    const itemCheckDocs = checkDocuments.filter(doc => doc.item_id === selectedItem);
    const itemResourceStatuses = resourceStatuses.filter(status => status.item_id === selectedItem);
    const itemResourceDocs = resourceDocuments.filter(doc => doc.item_id === selectedItem);
    
    const itemStatusHistory = history.filter(h => h.category_id === selectedItem);
    setGeneratedReport({
      item,
      station,
      alerts: itemAlerts,
      checkDocuments: itemCheckDocs,
      resourceStatuses: itemResourceStatuses,
      resourceDocuments: itemResourceDocs,
      statusHistory: itemStatusHistory
    });
  };

  const downloadReport = () => {
    if (!generatedReport) return;

    const reportText = `
DEPARTMENT CHECKS REPORT
Generated: ${format(new Date(), 'PPpp')}

Item: ${generatedReport.item.name}
Station: ${generatedReport.station.number}

=== ALERTS (${generatedReport.alerts.length}) ===
${generatedReport.alerts.map(alert => {
  const lineItem = lineItems.find(li => li.id === alert.line_item_id);
  return `
- ${lineItem?.label || 'Unknown'}
  Date: ${format(new Date(alert.check_date), 'PPP')}
  Checked by: ${alert.checked_by}
  Notes: ${alert.notes || 'None'}
  `;
}).join('\n')}

=== STATUS CHANGES (${generatedReport.resourceStatuses.length}) ===
${generatedReport.resourceStatuses.map(status => `
- Status: ${status.status.replace('_', ' ').toUpperCase()}
  Date: ${format(new Date(status.changed_date), 'PPpp')}
  Changed by: ${status.changed_by}
  Notes: ${status.notes || 'None'}
`).join('\n')}

=== DOCUMENTS ===
Check Documents: ${generatedReport.checkDocuments.length}
${generatedReport.checkDocuments.map(doc => `  - ${doc.label || doc.file_name}`).join('\n')}

Resource Documents: ${generatedReport.resourceDocuments.length}
${generatedReport.resourceDocuments.map(doc => `  - ${doc.label}`).join('\n')}
    `.trim();

    const blob = new Blob([reportText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${generatedReport.item.name}_Report_${format(new Date(), 'yyyy-MM-dd')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <GlassCard className="p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold text-white mb-3 sm:mb-4">Generate Alert Report</h3>
        
        <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <Label className="text-sm text-slate-400 mb-2">Select Station</Label>
            <Select value={selectedStation} onValueChange={(val) => {
              setSelectedStation(val);
              setSelectedItem('');
              setGeneratedReport(null);
            }}>
              <SelectTrigger className="bg-slate-700 border-slate-600">
                <SelectValue placeholder="Choose station..." />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                {stations.map(station => (
                  <SelectItem key={station.id} value={station.id} className="text-white">
                    Station {station.number}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-sm text-slate-400 mb-2">Select Unit/Item</Label>
            <Select 
              value={selectedItem} 
              onValueChange={setSelectedItem}
              disabled={!selectedStation}
            >
              <SelectTrigger className="bg-slate-700 border-slate-600">
                <SelectValue placeholder="Choose unit..." />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                {stationItems.map(item => (
                  <SelectItem key={item.id} value={item.id} className="text-white">
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 mt-4">
          <Button
            onClick={generateReport}
            disabled={!selectedItem}
            className="flex-1 bg-gradient-to-r from-indigo-500 to-purple-600 text-sm sm:text-base"
          >
            <FileText className="w-4 h-4 mr-2" />
            Generate Report
          </Button>
          {generatedReport && (
            <Button
              onClick={downloadReport}
              variant="outline"
              className="border-slate-600 text-sm sm:text-base sm:flex-none"
            >
              <Download className="w-4 h-4 mr-2" />
              Download
            </Button>
          )}
        </div>
      </GlassCard>

      {generatedReport && (
        <GlassCard className="p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4 sm:mb-6">
            <div className="flex-1 min-w-0">
              <h3 className="text-xl sm:text-2xl font-bold text-white break-words">{generatedReport.item.name}</h3>
              <p className="text-sm sm:text-base text-slate-400 mt-1">Station {generatedReport.station.number}</p>
            </div>
            <div className="text-left sm:text-right text-xs sm:text-sm text-slate-400">
              Generated {format(new Date(), 'PPpp')}
            </div>
          </div>

          <div className="space-y-4 sm:space-y-6">
            <div>
              <h4 className="text-base sm:text-lg font-semibold text-white mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
                <span>Alerts ({generatedReport.alerts.length})</span>
              </h4>
              {generatedReport.alerts.length === 0 ? (
                <p className="text-slate-400 text-sm">No alerts recorded</p>
              ) : (
                <div className="space-y-3">
                  {generatedReport.alerts.map(alert => {
                    const lineItem = lineItems.find(li => li.id === alert.line_item_id);
                    return (
                      <div key={alert.id} className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
                        <div className="flex items-start justify-between mb-2">
                          <h5 className="font-medium text-white">{lineItem?.label}</h5>
                          <span className="text-xs text-slate-400">
                            {format(new Date(alert.check_date), 'MMM d, yyyy')}
                          </span>
                        </div>
                        {alert.notes && (
                          <p className="text-sm text-slate-300 mb-2">{alert.notes}</p>
                        )}
                        <p className="text-xs text-slate-500">Checked by {alert.checked_by}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-base sm:text-lg font-semibold text-white mb-3">Status History</h4>
              {(generatedReport.statusHistory?.length || 0) === 0 ? (
                <p className="text-slate-400 text-sm">No status changes recorded</p>
              ) : (
                <div className="space-y-2">
                  {generatedReport.statusHistory?.map(record => (
                    <div key={record.id} className="bg-slate-700/30 border border-slate-600/50 rounded-lg p-3">
                      <div className="flex items-start justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-1 rounded bg-red-500/20 text-red-300 text-xs font-semibold">
                            {record.old_status}
                          </span>
                          <span className="text-slate-400">→</span>
                          <span className="px-2 py-1 rounded bg-green-500/20 text-green-300 text-xs font-semibold">
                            {record.new_status}
                          </span>
                        </div>
                        <span className="text-xs text-slate-400">
                          {format(new Date(record.created_date), 'MMM d, h:mm a')}
                        </span>
                      </div>
                      {record.reason && (
                        <p className="text-sm text-slate-300 mt-2"><strong>Reason:</strong> {record.reason}</p>
                      )}
                      <p className="text-xs text-slate-500 mt-1">by {record.changed_by_name}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-base sm:text-lg font-semibold text-white mb-3">
                Documents ({generatedReport.checkDocuments.length + generatedReport.resourceDocuments.length})
              </h4>
              <div className="grid sm:grid-cols-2 gap-2 sm:gap-3">
                {[...generatedReport.checkDocuments, ...generatedReport.resourceDocuments].map(doc => (
                  <a
                    key={doc.id}
                    href={doc.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3 bg-slate-700/30 hover:bg-slate-700/50 border border-slate-600/50 rounded-lg transition-colors"
                  >
                    <FileText className="w-8 h-8 text-blue-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white font-medium truncate">
                        {doc.label || doc.file_name}
                      </p>
                      <p className="text-xs text-slate-400">
                        {format(new Date(doc.created_date), 'MMM d, yyyy')}
                      </p>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </GlassCard>
      )}
    </div>
  );
}