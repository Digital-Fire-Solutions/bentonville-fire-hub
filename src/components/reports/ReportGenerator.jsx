import React from 'react';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';
import { format } from 'date-fns';
import jsPDF from 'jspdf';
import { toast } from 'sonner';
import GlassCard from '../ui/GlassCard';

export default function ReportGenerator({ logs, alerts, sections, items, dateRange, category, stats }) {
  const generatePDF = () => {
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      let yPos = 20;

      // Header
      doc.setFontSize(20);
      doc.setTextColor(30, 41, 59);
      doc.text('Inspection Report', pageWidth / 2, yPos, { align: 'center' });
      
      yPos += 10;
      doc.setFontSize(12);
      doc.setTextColor(100, 116, 139);
      doc.text(`${format(dateRange.start, 'MMM d, yyyy')} - ${format(dateRange.end, 'MMM d, yyyy')}`, pageWidth / 2, yPos, { align: 'center' });
      
      if (category !== 'all') {
        yPos += 6;
        doc.text(`Category: ${category}`, pageWidth / 2, yPos, { align: 'center' });
      }

      yPos += 15;

      // Summary Stats Box
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(15, yPos, pageWidth - 30, 50, 3, 3, 'F');
      
      yPos += 8;
      doc.setFontSize(10);
      doc.setTextColor(71, 85, 105);
      doc.text('SUMMARY STATISTICS', 20, yPos);
      
      yPos += 8;
      doc.setFontSize(11);
      doc.setTextColor(30, 41, 59);
      
      const col1X = 20;
      const col2X = pageWidth / 2 + 10;
      
      doc.text(`Total Inspections: ${stats.totalChecks}`, col1X, yPos);
      doc.text(`Completion Rate: ${stats.completionRate}%`, col2X, yPos);
      
      yPos += 7;
      doc.text(`Passed: ${stats.passedChecks}`, col1X, yPos);
      doc.text(`Failed: ${stats.failedChecks}`, col2X, yPos);
      
      yPos += 7;
      doc.text(`Needs Attention: ${stats.needsAttention}`, col1X, yPos);
      doc.text(`Pending Alerts: ${stats.pendingAlerts}`, col2X, yPos);

      yPos += 20;

      // Alert Summary
      if (alerts.length > 0) {
        doc.setFontSize(14);
        doc.setTextColor(30, 41, 59);
        doc.text('Alert Summary', 20, yPos);
        yPos += 10;

        const alertsByStatus = {
          pending: alerts.filter(a => a.resolution_status === 'pending'),
          in_progress: alerts.filter(a => a.resolution_status === 'in_progress'),
          resolved: alerts.filter(a => a.resolution_status === 'resolved')
        };

        doc.setFontSize(10);
        doc.setTextColor(71, 85, 105);
        
        Object.entries(alertsByStatus).forEach(([status, alertList]) => {
          if (alertList.length > 0) {
            doc.text(`${status.replace('_', ' ').toUpperCase()}: ${alertList.length} alert(s)`, 20, yPos);
            yPos += 7;
            
            alertList.slice(0, 5).forEach(alert => {
              if (yPos > 270) {
                doc.addPage();
                yPos = 20;
              }
              doc.setFontSize(9);
              const text = `  • ${alert.section_name} - ${alert.item_name}`;
              doc.text(text.substring(0, 70), 25, yPos);
              yPos += 6;
            });
            
            if (alertList.length > 5) {
              doc.text(`  ... and ${alertList.length - 5} more`, 25, yPos);
              yPos += 6;
            }
            yPos += 3;
          }
        });

        yPos += 10;
      }

      // Top Issues
      const failedLogs = logs.filter(l => l.status !== 'pass');
      if (failedLogs.length > 0) {
        if (yPos > 250) {
          doc.addPage();
          yPos = 20;
        }

        doc.setFontSize(14);
        doc.setTextColor(30, 41, 59);
        doc.text('Issues Found', 20, yPos);
        yPos += 10;

        doc.setFontSize(9);
        doc.setTextColor(71, 85, 105);
        
        failedLogs.slice(0, 10).forEach(log => {
          if (yPos > 270) {
            doc.addPage();
            yPos = 20;
          }
          
          const section = sections.find(s => s.id === log.section_id);
          const item = items.find(i => i.id === log.item_id);
          const statusColor = log.status === 'fail' ? [239, 68, 68] : [251, 146, 60];
          
          doc.setTextColor(...statusColor);
          doc.text(`${log.status.toUpperCase()}`, 20, yPos);
          doc.setTextColor(71, 85, 105);
          doc.text(`${section?.name || 'Unknown'} - ${item?.name || 'Unknown'}`, 45, yPos);
          yPos += 6;
          
          if (log.notes) {
            doc.setFontSize(8);
            doc.setTextColor(100, 116, 139);
            const noteLines = doc.splitTextToSize(`  Note: ${log.notes}`, pageWidth - 50);
            noteLines.slice(0, 2).forEach(line => {
              doc.text(line, 25, yPos);
              yPos += 5;
            });
            doc.setFontSize(9);
          }
          
          yPos += 3;
        });
      }

      // Footer
      const totalPages = doc.internal.pages.length - 1;
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text(`Generated ${format(new Date(), 'MMM d, yyyy h:mm a')}`, 20, 285);
        doc.text(`Page ${i} of ${totalPages}`, pageWidth - 40, 285);
      }

      // Save
      const filename = `inspection-report-${format(dateRange.start, 'yyyy-MM-dd')}-${format(dateRange.end, 'yyyy-MM-dd')}.pdf`;
      doc.save(filename);
      toast.success('Report downloaded successfully');
    } catch (error) {
      console.error('PDF generation error:', error);
      toast.error('Failed to generate PDF report');
    }
  };

  return (
    <GlassCard className="p-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-white mb-2">Generate PDF Report</h3>
          <p className="text-slate-400 text-sm">
            Download a comprehensive PDF report with all inspection data, alerts, and statistics
          </p>
        </div>
        <Button
          onClick={generatePDF}
          className="bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-400 hover:to-pink-500"
        >
          <Download className="w-4 h-4 mr-2" />
          Download PDF
        </Button>
      </div>
    </GlassCard>
  );
}