import jsPDF from 'jspdf';
import { STATUS_ORDER } from '@/components/home/cadConstants';

function fmtMin(min) {
  if (min == null || isNaN(min)) return '--';
  if (min < 60) return `${Math.round(min)}m`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h}h ${m}m` : `${h}h`;
}
function hoursTick(min) {
  if (!min) return '0h';
  return `${Math.round((min / 60) * 10) / 10}h`;
}
function dayLabel(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString([], { weekday: 'short', month: 'numeric', day: 'numeric' });
}
function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function csvVal(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function dateStr() {
  return new Date().toISOString().slice(0, 10);
}
function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function filterLine(ctx) {
  return `Filters: ${ctx.rangeLabel}${ctx.shift ? ' (' + ctx.shift + ' Shift)' : ''}  |  Station: ${ctx.stationLabel}  |  Unit: ${ctx.unitLabel}`;
}

function unitRows(data, stationName) {
  return (data?.units || []).map(u => ({
    unit: u.unit_name,
    station: stationName(u.station_id),
    call_count: u.call_count,
    response_time_avg: u.response_time_avg,
    on_call_minutes: u.on_call_minutes,
    status_breakdown: u.status_breakdown,
  }));
}

export function exportCADReportCSV(data, ctx) {
  const rows = unitRows(data, ctx.stationName);
  const lines = [
    'CAD Analytics Report',
    `Generated: ${ctx.generatedAt}`,
    filterLine(ctx),
    '',
    ['Unit', 'Station', 'Runs', 'Avg Response (min)', 'On-Call (min)', ...STATUS_ORDER].map(csvVal).join(','),
  ];
  rows.forEach(r => {
    const vals = [r.unit, r.station, r.call_count, r.response_time_avg ?? '', r.on_call_minutes, ...STATUS_ORDER.map(s => r.status_breakdown?.[s] ?? '')];
    lines.push(vals.map(csvVal).join(','));
  });
  download(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }), `cad-analytics-${dateStr()}.csv`);
}

export function exportCADReportPDF(data, ctx) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  let y = 40;

  doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(20);
  doc.text('CAD Analytics Report', 40, y); y += 18;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(110);
  doc.text(`Generated: ${ctx.generatedAt}`, 40, y); y += 12;
  doc.text(filterLine(ctx), 40, y); y += 16;
  doc.setTextColor(20); doc.setFontSize(10);
  const o = data?.overall || {};
  doc.text(`Avg Response: ${fmtMin(o.avg_response_time)}    Total Calls: ${o.total_calls ?? '--'}    On-Call: ${hoursTick(o.total_on_call_minutes)}`, 40, y); y += 20;

  const rows = unitRows(data, ctx.stationName);
  const mainCols = ['Unit', 'Station', 'Runs', 'Avg', 'On-Call'];
  const colX = [40, 150, 240, 290, 340];
  const colW = [110, 90, 50, 50, 50];
  const statusStart = 400;
  const statusW = Math.floor((pageW - 40 - statusStart) / Math.max(1, STATUS_ORDER.length));

  const drawHeader = () => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(60);
    mainCols.forEach((c, i) => doc.text(c, colX[i], y));
    STATUS_ORDER.forEach((s, i) => doc.text(s, statusStart + i * statusW, y));
    doc.setDrawColor(200); doc.line(40, y + 4, pageW - 40, y + 4);
    y += 13;
    doc.setFont('helvetica', 'normal'); doc.setTextColor(30);
  };

  drawHeader();
  rows.forEach(r => {
    if (y > pageH - 40) { doc.addPage(); y = 40; drawHeader(); }
    doc.text(String(r.unit ?? ''), colX[0], y);
    doc.text(String(r.station ?? ''), colX[1], y);
    doc.text(String(r.call_count ?? ''), colX[2] + colW[2], y, { align: 'right' });
    doc.text(fmtMin(r.response_time_avg), colX[3] + colW[3], y, { align: 'right' });
    doc.text(fmtMin(r.on_call_minutes), colX[4] + colW[4], y, { align: 'right' });
    STATUS_ORDER.forEach((s, i) => {
      const v = r.status_breakdown?.[s];
      doc.text(v ? fmtMin(v) : '—', statusStart + i * statusW, y);
    });
    y += 12;
  });

  if (data?.daily?.length) {
    doc.addPage(); y = 40;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(20);
    doc.text('Daily Activity', 40, y); y += 16;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(60);
    doc.text('Date', 40, y);
    STATUS_ORDER.forEach((s, i) => doc.text(s, 120 + i * statusW, y));
    doc.setDrawColor(200); doc.line(40, y + 4, pageW - 40, y + 4); y += 13;
    doc.setFont('helvetica', 'normal'); doc.setTextColor(30);
    data.daily.forEach(d => {
      if (y > pageH - 40) { doc.addPage(); y = 40; }
      doc.text(dayLabel(d.date), 40, y);
      STATUS_ORDER.forEach((s, i) => {
        const v = d.statuses?.[s];
        doc.text(v ? fmtMin(v) : '—', 120 + i * statusW, y);
      });
      y += 12;
    });
  }

  doc.save(`cad-analytics-${dateStr()}.pdf`);
}

export function exportCADReportWord(data, ctx) {
  const rows = unitRows(data, ctx.stationName);
  const o = data?.overall || {};
  const docProps = 'xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"';
  let html = `<html ${docProps}><head><meta charset="utf-8"><title>CAD Analytics Report</title>
<style>body{font-family:Calibri,Arial,sans-serif;color:#1e293b}h1{font-size:20pt;margin:0 0 4pt}h3{font-size:13pt;margin:14pt 0 4pt}table{border-collapse:collapse;font-size:10pt}th,td{border:1px solid #94a3b8;padding:4pt 6pt}th{background:#1e293b;color:#fff;text-align:left}td{text-align:right}td:first-child,td:nth-child(2),th:first-child,th:nth-child(2){text-align:left}</style></head><body>`;
  html += `<h1>CAD Analytics Report</h1>`;
  html += `<p><b>Generated:</b> ${esc(ctx.generatedAt)}<br><b>${esc(filterLine(ctx))}</b></p>`;
  html += `<h3>Summary</h3><p>Avg Response: ${esc(fmtMin(o.avg_response_time))} &nbsp;|&nbsp; Total Calls: ${o.total_calls ?? '--'} &nbsp;|&nbsp; On-Call: ${esc(hoursTick(o.total_on_call_minutes))}</p>`;
  html += `<h3>Per-Unit Breakdown</h3><table><tr><th>Unit</th><th>Station</th><th>Runs</th><th>Avg Response</th><th>On-Call</th>${STATUS_ORDER.map(s => `<th>${esc(s)}</th>`).join('')}</tr>`;
  rows.forEach(r => {
    html += `<tr><td>${esc(r.unit)}</td><td>${esc(r.station)}</td><td>${r.call_count}</td><td>${esc(fmtMin(r.response_time_avg))}</td><td>${esc(fmtMin(r.on_call_minutes))}</td>${STATUS_ORDER.map(s => `<td>${r.status_breakdown?.[s] ? esc(fmtMin(r.status_breakdown[s])) : '—'}</td>`).join('')}</tr>`;
  });
  html += `</table>`;
  if (data?.daily?.length) {
    html += `<h3>Daily Activity</h3><table><tr><th>Date</th>${STATUS_ORDER.map(s => `<th>${esc(s)}</th>`).join('')}</tr>`;
    data.daily.forEach(d => {
      html += `<tr><td>${esc(dayLabel(d.date))}</td>${STATUS_ORDER.map(s => `<td>${d.statuses?.[s] ? esc(fmtMin(d.statuses[s])) : '—'}</td>`).join('')}</tr>`;
    });
    html += `</table>`;
  }
  html += `</body></html>`;
  download(new Blob([html], { type: 'application/msword' }), `cad-analytics-${dateStr()}.doc`);
}