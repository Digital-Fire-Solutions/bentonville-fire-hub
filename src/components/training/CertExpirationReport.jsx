import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { FileText, Download, Filter, X, Loader2, ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '../ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import GlassCard from '../ui/GlassCard';
import { differenceInDays, format, isBefore, addMonths } from 'date-fns';
import { toast } from 'sonner';
import { getUserDisplayName } from '../utils/userUtils';
import { useCEUCategories } from './useCEUCategories';
import jsPDF from 'jspdf';

const WINDOW_OPTIONS = [
  { value: '30', label: 'Expiring within 30 days' },
  { value: '60', label: 'Expiring within 60 days' },
  { value: '90', label: 'Expiring within 90 days' },
  { value: '180', label: 'Expiring within 6 months' },
  { value: '365', label: 'Expiring within 1 year' },
  { value: 'expired', label: 'Already Expired' },
  { value: 'all', label: 'All Certifications' },
];

export default function CertExpirationReport() {
  const [window, setWindow] = useState('90');
  const [certFilter, setCertFilter] = useState('');
  const [shiftFilter, setShiftFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [expandedCerts, setExpandedCerts] = useState(new Set());
  const [generating, setGenerating] = useState(false);
  const now = new Date();
  const { categoryNames } = useCEUCategories();

  const { data: allCerts = [] } = useQuery({
    queryKey: ['all-certs-report'],
    queryFn: () => base44.entities.TrainingCertification.list(),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-report'],
    queryFn: () => base44.entities.User.list(),
  });

  const userMap = useMemo(() => {
    return allUsers.reduce((acc, u) => { acc[u.email] = u; return acc; }, {});
  }, [allUsers]);

  const filteredCerts = useMemo(() => {
    return allCerts.filter(c => {
      if (!c.expiration_date) return false;
      const exp = new Date(c.expiration_date);
      const days = differenceInDays(exp, now);

      let passesWindow = false;
      if (window === 'expired') passesWindow = days < 0;
      else if (window === 'all') passesWindow = true;
      else passesWindow = days >= 0 && days <= parseInt(window);

      const passesCert = !certFilter || c.certification_name?.toLowerCase().includes(certFilter.toLowerCase());

      const u = userMap[c.user_email];
      const passesShift = shiftFilter === 'all' || u?.assigned_shift === shiftFilter;
      const passesCategory = categoryFilter === 'all' || c.training_type === categoryFilter;

      return passesWindow && passesCert && passesShift && passesCategory;
    });
  }, [allCerts, window, certFilter, shiftFilter, userMap, now]);

  // Group by certification name
  const grouped = useMemo(() => {
    return filteredCerts.reduce((acc, c) => {
      const key = c.certification_name || 'Unknown';
      if (!acc[key]) acc[key] = [];
      acc[key].push(c);
      return acc;
    }, {});
  }, [filteredCerts]);

  const sortedGroups = Object.keys(grouped).sort();

  const getDaysLabel = (c) => {
    const d = differenceInDays(new Date(c.expiration_date), now);
    if (d < 0) return { label: `Expired ${Math.abs(d)}d ago`, color: '#ef4444' };
    if (d <= 30) return { label: `${d}d left`, color: '#ef4444' };
    if (d <= 60) return { label: `${d}d left`, color: '#f59e0b' };
    return { label: `${d}d left`, color: '#22c55e' };
  };

  const generatePDF = async () => {
    setGenerating(true);
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 18;
      let y = margin;

      // Header block
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageW, 36, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text('Certification Expiration Report', margin, 15);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      const windowLabel = WINDOW_OPTIONS.find(o => o.value === window)?.label || '';
      doc.text(`Generated: ${format(now, 'MMMM d, yyyy')}   |   Filter: ${windowLabel}${certFilter ? ` | Cert: "${certFilter}"` : ''}${shiftFilter !== 'all' ? ` | Shift: ${shiftFilter}` : ''}`, margin, 24);
      doc.text(`Total Records: ${filteredCerts.length}   |   Certification Types: ${sortedGroups.length}`, margin, 30);
      y = 46;

      doc.setTextColor(30, 30, 30);

      for (const certName of sortedGroups) {
        const members = grouped[certName];
        // Section header
        if (y > pageH - 40) { doc.addPage(); y = margin; }

        doc.setFillColor(30, 41, 59);
        doc.roundedRect(margin - 2, y - 5, pageW - (margin * 2) + 4, 10, 2, 2, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.text(certName, margin + 2, y + 2);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.text(`${members.length} member${members.length !== 1 ? 's' : ''}`, pageW - margin - 2, y + 2, { align: 'right' });
        y += 12;

        // Column headers
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(8);
        doc.text('Member', margin, y);
        doc.text('Certifying Body', margin + 68, y);
        doc.text('Expiration Date', margin + 115, y);
        doc.text('Status', margin + 148, y);
        y += 5;
        doc.setDrawColor(200, 200, 210);
        doc.line(margin, y, pageW - margin, y);
        y += 4;

        // Rows
        for (const c of members.sort((a, b) => new Date(a.expiration_date) - new Date(b.expiration_date))) {
          if (y > pageH - 16) { doc.addPage(); y = margin; }
          const u = userMap[c.user_email];
          const name = u ? getUserDisplayName(u) : (c.user_name || c.user_email || 'Unknown');
          const { label: dLabel, color: dColor } = getDaysLabel(c);
          const expDate = format(new Date(c.expiration_date), 'MMM d, yyyy');
          const days = differenceInDays(new Date(c.expiration_date), now);
          const rowBg = days < 0 ? [255, 240, 240] : days <= 30 ? [255, 247, 230] : days <= 60 ? [255, 253, 230] : [245, 250, 247];

          doc.setFillColor(...rowBg);
          doc.rect(margin - 2, y - 3, pageW - (margin * 2) + 4, 8, 'F');
          doc.setTextColor(30, 30, 30);
          doc.setFontSize(9);
          doc.setFont('helvetica', 'bold');
          doc.text(name.length > 28 ? name.slice(0, 26) + '…' : name, margin, y + 2);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(80, 80, 80);
          doc.text((c.certifying_body || '—').slice(0, 22), margin + 68, y + 2);
          doc.text(expDate, margin + 115, y + 2);
          // Status with color
          const hex = dColor.replace('#', '');
          const r = parseInt(hex.substring(0, 2), 16);
          const g = parseInt(hex.substring(2, 4), 16);
          const b = parseInt(hex.substring(4, 6), 16);
          doc.setTextColor(r, g, b);
          doc.setFont('helvetica', 'bold');
          doc.text(dLabel, margin + 148, y + 2);
          doc.setTextColor(30, 30, 30);
          doc.setFont('helvetica', 'normal');
          y += 9;
        }
        y += 5;
      }

      // Footer on every page
      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFillColor(240, 242, 246);
        doc.rect(0, pageH - 10, pageW, 10, 'F');
        doc.setFontSize(7);
        doc.setTextColor(120, 120, 140);
        doc.text('Bentonville Fire Hub — Confidential Training Records', margin, pageH - 3);
        doc.text(`Page ${i} of ${totalPages}`, pageW - margin, pageH - 3, { align: 'right' });
      }

      const dateStr = format(now, 'yyyy-MM-dd');
      doc.save(`CertExpirationReport_${dateStr}.pdf`);
      toast.success('Report downloaded!');
    } catch (err) {
      toast.error('Failed to generate PDF: ' + err.message);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filters */}
      <GlassCard padding="p-5">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="w-4 h-4 text-amber-400" />
          <h3 className="text-white font-semibold">Report Filters</h3>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <Label className="text-slate-400 text-xs mb-1 block">Time Window</Label>
            <Select value={window} onValueChange={setWindow}>
              <SelectTrigger className="bg-slate-800 border-slate-700 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                {WINDOW_OPTIONS.map(o => (
                  <SelectItem key={o.value} value={o.value} className="text-white">{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-slate-400 text-xs mb-1 block">Category</Label>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="bg-slate-800 border-slate-700 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                <SelectItem value="all" className="text-white">All Categories</SelectItem>
                {categoryNames.map(t => <SelectItem key={t} value={t} className="text-white">{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-slate-400 text-xs mb-1 block">Certification Name</Label>
            <div className="relative">
              <Input
                value={certFilter}
                onChange={e => setCertFilter(e.target.value)}
                placeholder="e.g., NREMT, Firefighter II…"
                className="bg-slate-800 border-slate-700 text-white pr-8"
              />
              {certFilter && (
                <button onClick={() => setCertFilter('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          <div>
            <Label className="text-slate-400 text-xs mb-1 block">Shift</Label>
            <Select value={shiftFilter} onValueChange={setShiftFilter}>
              <SelectTrigger className="bg-slate-800 border-slate-700 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                <SelectItem value="all" className="text-white">All Shifts</SelectItem>
                <SelectItem value="A" className="text-white">A Shift</SelectItem>
                <SelectItem value="B" className="text-white">B Shift</SelectItem>
                <SelectItem value="C" className="text-white">C Shift</SelectItem>
                <SelectItem value="Administration" className="text-white">Administration</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center justify-between mt-4 pt-4 border-t border-white/10">
          <p className="text-slate-400 text-sm">
            <span className="text-white font-semibold">{filteredCerts.length}</span> records across <span className="text-white font-semibold">{sortedGroups.length}</span> certification types
          </p>
          <Button
            onClick={generatePDF}
            disabled={generating || filteredCerts.length === 0}
            className="bg-amber-600 hover:bg-amber-700 text-white gap-2"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {generating ? 'Generating…' : 'Export PDF'}
          </Button>
        </div>
      </GlassCard>

      {/* Preview grouped by cert — collapsible */}
      <div className="space-y-2">
        {sortedGroups.length === 0 ? (
          <GlassCard padding="p-8">
            <p className="text-center text-slate-400">No certifications match the current filters.</p>
          </GlassCard>
        ) : (
          sortedGroups.map(certName => {
            const members = grouped[certName];
            const expiredCount = members.filter(c => differenceInDays(new Date(c.expiration_date), now) < 0).length;
            const urgentCount = members.filter(c => { const d = differenceInDays(new Date(c.expiration_date), now); return d >= 0 && d <= 30; }).length;
            const warningCount = members.filter(c => { const d = differenceInDays(new Date(c.expiration_date), now); return d > 30 && d <= 60; }).length;
            const isExpanded = expandedCerts.has(certName);

            return (
              <GlassCard key={certName} padding="p-0" className="overflow-hidden">
                {/* Clickable header */}
                <button
                  onClick={() => setExpandedCerts(prev => {
                    const next = new Set(prev);
                    next.has(certName) ? next.delete(certName) : next.add(certName);
                    return next;
                  })}
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/3 transition-colors text-left"
                >
                  <div className="flex items-center gap-2">
                    {isExpanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
                    <FileText className="w-4 h-4 text-slate-400" />
                    <h4 className="text-white font-semibold">{certName}</h4>
                    <span className="text-xs text-slate-400">({members.length})</span>
                  </div>
                  <div className="flex gap-1.5">
                    {expiredCount > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/25">{expiredCount} expired</span>}
                    {urgentCount > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-400 border border-orange-500/25">{urgentCount} &lt;30d</span>}
                    {warningCount > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-500/15 text-yellow-400 border border-yellow-500/25">{warningCount} &lt;60d</span>}
                  </div>
                </button>

                {/* Collapsible personnel list */}
                {isExpanded && (
                  <div className="px-4 pb-3 space-y-1.5 border-t border-white/5 pt-3">
                    {[...members]
                      .sort((a, b) => new Date(a.expiration_date) - new Date(b.expiration_date))
                      .map(c => {
                        const { label, color } = getDaysLabel(c);
                        const isExp = differenceInDays(new Date(c.expiration_date), now) < 0;
                        const isWarn = !isExp && differenceInDays(new Date(c.expiration_date), now) <= 60;
                        const rowBg = isExp ? 'bg-red-500/5 border-red-500/20' : isWarn ? 'bg-yellow-500/5 border-yellow-500/20' : 'bg-slate-800/40 border-white/5';
                        const u = userMap[c.user_email];
                        return (
                          <div key={c.id} className={`flex items-center justify-between rounded-lg px-3 py-2 border ${rowBg}`}>
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full bg-slate-600 flex items-center justify-center flex-shrink-0">
                                <span className="text-white text-[10px] font-bold">{(u ? getUserDisplayName(u) : (c.user_name || '?')).charAt(0).toUpperCase()}</span>
                              </div>
                              <div>
                                <p className="text-white text-sm font-medium">{u ? getUserDisplayName(u) : (c.user_name || c.user_email)}</p>
                                {u?.assigned_shift && <p className="text-[10px] text-slate-500">Shift {u.assigned_shift}</p>}
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-xs text-slate-400">{format(new Date(c.expiration_date), 'MMM d, yyyy')}</p>
                              <p className="text-xs font-bold" style={{ color }}>{label}</p>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </GlassCard>
            );
          })
        )}
      </div>
    </div>
  );
}