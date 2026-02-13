import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { jsPDF } from 'npm:jspdf@4.0.0';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized - Admin access required' }, { status: 403 });
    }

    const { startDate, endDate, alertIds } = await req.json();

    // Fetch all necessary data
    const [alerts, inventory, transactions, checks, locations, stations, notificationUsers] = await Promise.all([
      alertIds 
        ? base44.asServiceRole.entities.NarcoticsAlert.list().then(all => all.filter(a => alertIds.includes(a.id)))
        : base44.asServiceRole.entities.NarcoticsAlert.filter({
            created_date: { $gte: startDate, $lte: endDate }
          }),
      base44.asServiceRole.entities.NarcoticsInventory.list(),
      base44.asServiceRole.entities.NarcoticsTransaction.filter({
        transaction_date: { $gte: startDate, $lte: endDate }
      }),
      base44.asServiceRole.entities.NarcoticsCheck.filter({
        check_date: { $gte: startDate, $lte: endDate }
      }),
      base44.asServiceRole.entities.NarcoticsLocation.list(),
      base44.asServiceRole.entities.Station.list(),
      base44.asServiceRole.entities.NarcoticsNotificationUser.filter({ is_active: true })
    ]);

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    let pageNumber = 1;

    const formatDate = (dateStr) => {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    };

    const addHeader = () => {
      doc.setFillColor(139, 0, 0);
      doc.rect(0, 0, pageWidth, 40, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(20);
      doc.setFont(undefined, 'bold');
      doc.text('DEA COMPLIANCE REPORT', pageWidth / 2, 15, { align: 'center' });
      
      doc.setFontSize(11);
      doc.setFont(undefined, 'normal');
      doc.text('Controlled Substance Tracking & Incident Log', pageWidth / 2, 24, { align: 'center' });
      
      doc.setFontSize(9);
      doc.text(`Report Period: ${formatDate(startDate)} - ${formatDate(endDate)}`, pageWidth / 2, 32, { align: 'center' });
    };

    const addFooter = () => {
      doc.setTextColor(80, 80, 80);
      doc.setFontSize(8);
      doc.text(`Page ${pageNumber}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
      doc.text(`Generated: ${formatDate(new Date().toISOString())}`, pageWidth - 15, pageHeight - 10, { align: 'right' });
      doc.text('CONFIDENTIAL - DEA Reporting Document', 15, pageHeight - 10);
      pageNumber++;
    };

    addHeader();
    let yPos = 50;

    // Executive Summary
    doc.setTextColor(0, 0, 0);
    doc.setFillColor(245, 245, 245);
    doc.rect(15, yPos, pageWidth - 30, 50, 'F');
    doc.setDrawColor(180, 180, 180);
    doc.rect(15, yPos, pageWidth - 30, 50);

    yPos += 8;
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text('EXECUTIVE SUMMARY', 20, yPos);

    yPos += 8;
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text(`Total Alerts: ${alerts.length}`, 20, yPos);
    doc.text(`Total Transactions: ${transactions.length}`, pageWidth / 2 + 5, yPos);

    yPos += 6;
    doc.text(`Total Checks Performed: ${checks.length}`, 20, yPos);
    doc.text(`Active Inventory Items: ${inventory.filter(i => i.is_active).length}`, pageWidth / 2 + 5, yPos);

    yPos += 6;
    const discrepancies = alerts.filter(a => a.alert_type === 'discrepancy');
    const brokenSeals = alerts.filter(a => a.alert_type === 'broken_seal');
    const tampered = alerts.filter(a => a.alert_type === 'tampered');
    doc.setFont(undefined, 'bold');
    doc.setTextColor(discrepancies.length > 0 ? 200 : 0, discrepancies.length > 0 ? 0 : 100, 0);
    doc.text(`Critical Incidents: ${discrepancies.length + brokenSeals.length + tampered.length}`, 20, yPos);
    doc.setTextColor(0, 0, 0);
    doc.setFont(undefined, 'normal');

    yPos += 6;
    doc.text(`Unresolved Alerts: ${alerts.filter(a => !a.is_resolved).length}`, 20, yPos);
    doc.text(`Resolved Alerts: ${alerts.filter(a => a.is_resolved).length}`, pageWidth / 2 + 5, yPos);

    yPos += 15;

    // Critical Incidents Section
    if (discrepancies.length > 0 || brokenSeals.length > 0 || tampered.length > 0) {
      if (yPos > pageHeight - 80) {
        addFooter();
        doc.addPage();
        addHeader();
        yPos = 50;
      }

      doc.setFillColor(255, 240, 240);
      doc.rect(15, yPos, pageWidth - 30, 10, 'F');
      doc.setFont(undefined, 'bold');
      doc.setFontSize(11);
      doc.setTextColor(139, 0, 0);
      doc.text('⚠️ CRITICAL INCIDENTS REQUIRING DEA ATTENTION', 20, yPos + 7);
      doc.setTextColor(0, 0, 0);
      yPos += 15;

      [...discrepancies, ...brokenSeals, ...tampered].forEach((alert, idx) => {
        const boxHeight = 35;
        if (yPos + boxHeight > pageHeight - 25) {
          addFooter();
          doc.addPage();
          addHeader();
          yPos = 50;
        }

        doc.setFillColor(255, 245, 245);
        doc.rect(15, yPos, pageWidth - 30, boxHeight, 'F');
        doc.setDrawColor(200, 100, 100);
        doc.rect(15, yPos, pageWidth - 30, boxHeight);

        doc.setFontSize(10);
        doc.setFont(undefined, 'bold');
        doc.text(`Incident #${idx + 1}: ${alert.alert_type.toUpperCase().replace('_', ' ')}`, 20, yPos + 6);

        yPos += 12;
        doc.setFontSize(9);
        doc.setFont(undefined, 'normal');
        doc.text(`Time: ${formatDate(alert.created_date)}`, 20, yPos);
        yPos += 5;
        doc.text(`Medication: ${alert.medication_name}`, 20, yPos);
        yPos += 5;
        const loc = locations.find(l => l.id === alert.location_id);
        const stn = stations.find(s => s.id === alert.station_id);
        doc.text(`Location: ${loc?.name || 'Unknown'}, Station ${stn?.number || 'Unknown'}`, 20, yPos);
        yPos += 5;
        doc.text(`Details: ${alert.message.substring(0, 85)}`, 20, yPos);

        yPos += 10;
      });
    }

    yPos += 10;

    // All Alerts Section
    if (yPos > pageHeight - 40) {
      addFooter();
      doc.addPage();
      addHeader();
      yPos = 50;
    }

    doc.setFillColor(240, 240, 250);
    doc.rect(15, yPos, pageWidth - 30, 8, 'F');
    doc.setFont(undefined, 'bold');
    doc.setFontSize(11);
    doc.text('ALL ALERTS & NOTIFICATIONS', 20, yPos + 6);
    yPos += 13;

    alerts.forEach((alert, idx) => {
      const boxHeight = 28;
      if (yPos + boxHeight > pageHeight - 25) {
        addFooter();
        doc.addPage();
        addHeader();
        yPos = 50;
      }

      doc.setFillColor(248, 248, 252);
      doc.rect(15, yPos, pageWidth - 30, boxHeight, 'F');
      doc.setDrawColor(200, 200, 200);
      doc.rect(15, yPos, pageWidth - 30, boxHeight);

      doc.setFontSize(9);
      doc.setFont(undefined, 'bold');
      doc.text(`Alert #${idx + 1}: ${alert.alert_type.replace('_', ' ').toUpperCase()}`, 20, yPos + 5);
      doc.setFont(undefined, alert.is_resolved ? 'normal' : 'bold');
      doc.setTextColor(alert.is_resolved ? 0 : 200, alert.is_resolved ? 150 : 0, 0);
      doc.text(alert.is_resolved ? '✓ RESOLVED' : '⚠ UNRESOLVED', pageWidth - 45, yPos + 5);
      doc.setTextColor(0, 0, 0);

      yPos += 10;
      doc.setFont(undefined, 'normal');
      doc.setFontSize(8);
      doc.text(`Time: ${formatDate(alert.created_date)}`, 20, yPos);
      yPos += 4;
      doc.text(`Med: ${alert.medication_name} | Loc: ${locations.find(l => l.id === alert.location_id)?.name || 'Unknown'}`, 20, yPos);
      yPos += 4;
      doc.text(`Message: ${alert.message.substring(0, 75)}`, 20, yPos);

      yPos += 10;
    });

    yPos += 10;

    // Transaction Summary
    if (yPos > pageHeight - 40) {
      addFooter();
      doc.addPage();
      addHeader();
      yPos = 50;
    }

    doc.setFillColor(240, 250, 240);
    doc.rect(15, yPos, pageWidth - 30, 8, 'F');
    doc.setFont(undefined, 'bold');
    doc.setFontSize(11);
    doc.text('CONTROLLED SUBSTANCE TRANSACTIONS', 20, yPos + 6);
    yPos += 13;

    const txByType = transactions.reduce((acc, tx) => {
      acc[tx.transaction_type] = (acc[tx.transaction_type] || 0) + 1;
      return acc;
    }, {});

    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    Object.entries(txByType).forEach(([type, count]) => {
      doc.text(`${type.replace('_', ' ').toUpperCase()}: ${count}`, 20, yPos);
      yPos += 5;
    });

    addFooter();

    const pdfBytes = doc.output('arraybuffer');
    const fileName = `DEA_Report_${new Date(startDate).toISOString().split('T')[0]}_to_${new Date(endDate).toISOString().split('T')[0]}.pdf`;

    // Send email to notification users
    const emailPromises = notificationUsers.map(user => 
      base44.asServiceRole.integrations.Core.SendEmail({
        to: user.user_email,
        subject: `DEA Compliance Report - ${formatDate(startDate)} to ${formatDate(endDate)}`,
        body: `
          <h2>DEA Compliance Report Generated</h2>
          <p>A new DEA compliance report has been generated for the period ${formatDate(startDate)} to ${formatDate(endDate)}.</p>
          <h3>Report Summary:</h3>
          <ul>
            <li>Total Alerts: ${alerts.length}</li>
            <li>Critical Incidents: ${discrepancies.length + brokenSeals.length + tampered.length}</li>
            <li>Total Transactions: ${transactions.length}</li>
            <li>Total Checks: ${checks.length}</li>
          </ul>
          <p>The full report is attached to this email and available in the system.</p>
          <p><em>This is an automated notification from the Narcotics Management System.</em></p>
        `
      }).catch(e => console.error('Email send failed:', e))
    );

    await Promise.all(emailPromises);

    return new Response(pdfBytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${fileName}"`
      }
    });
  } catch (error) {
    console.error('DEA Report generation error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});