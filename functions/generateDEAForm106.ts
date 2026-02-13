import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { jsPDF } from 'npm:jspdf@4.0.0';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized - Admin access required' }, { status: 403 });
    }

    const { alertId, incidentDetails } = await req.json();

    // Fetch alert and related data
    const [alert, locations, stations, notificationUsers] = await Promise.all([
      base44.asServiceRole.entities.NarcoticsAlert.filter({ id: alertId }).then(arr => arr[0]),
      base44.asServiceRole.entities.NarcoticsLocation.list(),
      base44.asServiceRole.entities.Station.list(),
      base44.asServiceRole.entities.NarcoticsNotificationUser.filter({ is_active: true })
    ]);

    if (!alert) {
      return Response.json({ error: 'Alert not found' }, { status: 404 });
    }

    const location = locations.find(l => l.id === alert.location_id);
    const station = stations.find(s => s.id === alert.station_id);

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;

    // Header
    doc.setFillColor(139, 0, 0);
    doc.rect(0, 0, pageWidth, 35, 'F');
    
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont(undefined, 'bold');
    doc.text('DEA FORM 106', pageWidth / 2, 15, { align: 'center' });
    
    doc.setFontSize(11);
    doc.setFont(undefined, 'normal');
    doc.text('Report of Theft or Loss of Controlled Substances', pageWidth / 2, 24, { align: 'center' });

    let yPos = 45;

    // Form instructions
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(8);
    doc.setFont(undefined, 'italic');
    doc.text('This form must be completed and submitted to the DEA within one business day of discovery', 15, yPos);
    yPos += 10;

    // Section 1: Registrant Information
    doc.setFillColor(240, 240, 240);
    doc.rect(15, yPos, pageWidth - 30, 8, 'F');
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text('SECTION 1: REGISTRANT INFORMATION', 20, yPos + 5.5);
    yPos += 13;

    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.text('Name of Registrant:', 20, yPos);
    doc.setFont(undefined, 'bold');
    doc.text('______________________________________', 60, yPos);
    yPos += 7;

    doc.setFont(undefined, 'normal');
    doc.text('DEA Registration Number:', 20, yPos);
    doc.setFont(undefined, 'bold');
    doc.text('______________________________________', 60, yPos);
    yPos += 7;

    doc.setFont(undefined, 'normal');
    doc.text('Address:', 20, yPos);
    doc.setFont(undefined, 'bold');
    doc.text('______________________________________', 60, yPos);
    yPos += 10;

    // Section 2: Incident Information
    doc.setFillColor(240, 240, 240);
    doc.rect(15, yPos, pageWidth - 30, 8, 'F');
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text('SECTION 2: INCIDENT INFORMATION', 20, yPos + 5.5);
    yPos += 13;

    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.text('Date of Discovery:', 20, yPos);
    doc.setFont(undefined, 'bold');
    doc.text(new Date(alert.created_date).toLocaleDateString(), 60, yPos);
    yPos += 7;

    doc.setFont(undefined, 'normal');
    doc.text('Type of Incident:', 20, yPos);
    doc.setFont(undefined, 'bold');
    doc.text(alert.alert_type.toUpperCase(), 60, yPos);
    yPos += 7;

    doc.setFont(undefined, 'normal');
    doc.text('Location of Incident:', 20, yPos);
    doc.setFont(undefined, 'bold');
    doc.text(`${location?.name || 'Unknown'}, Station ${station?.number || 'Unknown'}`, 60, yPos);
    yPos += 10;

    // Section 3: Substances Lost or Stolen
    doc.setFillColor(240, 240, 240);
    doc.rect(15, yPos, pageWidth - 30, 8, 'F');
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text('SECTION 3: CONTROLLED SUBSTANCES', 20, yPos + 5.5);
    yPos += 13;

    doc.setFontSize(9);
    doc.rect(20, yPos, pageWidth - 40, 30);
    
    // Table headers
    doc.setFont(undefined, 'bold');
    doc.text('Name of Substance', 25, yPos + 5);
    doc.text('Schedule', 80, yPos + 5);
    doc.text('Quantity', 120, yPos + 5);
    doc.text('NDC', 150, yPos + 5);
    
    yPos += 8;
    doc.line(20, yPos, pageWidth - 20, yPos);
    
    yPos += 5;
    doc.setFont(undefined, 'normal');
    doc.text(alert.medication_name, 25, yPos);
    doc.text(incidentDetails?.schedule || 'II', 80, yPos);
    doc.text((incidentDetails?.quantity || alert.current_quantity || '1').toString(), 120, yPos);
    doc.text(incidentDetails?.ndc || 'N/A', 150, yPos);
    
    yPos += 25;

    // Section 4: Circumstances
    doc.setFillColor(240, 240, 240);
    doc.rect(15, yPos, pageWidth - 30, 8, 'F');
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text('SECTION 4: CIRCUMSTANCES OF LOSS/THEFT', 20, yPos + 5.5);
    yPos += 13;

    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.rect(20, yPos, pageWidth - 40, 35);
    const circumstances = doc.splitTextToSize(
      alert.message + (incidentDetails?.circumstances ? `\n\n${incidentDetails.circumstances}` : ''),
      pageWidth - 50
    );
    doc.text(circumstances, 25, yPos + 5);
    yPos += 40;

    // Section 5: Law Enforcement
    doc.setFillColor(240, 240, 240);
    doc.rect(15, yPos, pageWidth - 30, 8, 'F');
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text('SECTION 5: LAW ENFORCEMENT NOTIFICATION', 20, yPos + 5.5);
    yPos += 13;

    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.text('Law Enforcement Notified:', 20, yPos);
    doc.text(alert.law_enforcement_notified ? '☑ YES  ☐ NO' : '☐ YES  ☑ NO', 80, yPos);
    yPos += 7;

    if (incidentDetails?.policeDepartment) {
      doc.text('Police Department:', 20, yPos);
      doc.setFont(undefined, 'bold');
      doc.text(incidentDetails.policeDepartment, 80, yPos);
      yPos += 7;
      
      doc.setFont(undefined, 'normal');
      doc.text('Case Number:', 20, yPos);
      doc.setFont(undefined, 'bold');
      doc.text(incidentDetails.caseNumber || 'N/A', 80, yPos);
      yPos += 7;
    }
    yPos += 5;

    // Section 6: Certification
    doc.setFillColor(240, 240, 240);
    doc.rect(15, yPos, pageWidth - 30, 8, 'F');
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text('SECTION 6: CERTIFICATION', 20, yPos + 5.5);
    yPos += 13;

    doc.setFontSize(8);
    doc.setFont(undefined, 'normal');
    doc.text('I certify that the foregoing information is correct to the best of my knowledge and belief.', 20, yPos);
    yPos += 10;

    doc.text('Signature: _________________________________', 20, yPos);
    doc.text('Date: _________________', 120, yPos);
    yPos += 10;

    doc.text('Print Name: _________________________________', 20, yPos);
    doc.text('Title: _________________', 120, yPos);

    // Footer
    doc.setFontSize(7);
    doc.setTextColor(100, 100, 100);
    doc.text('DEA Form 106 - Report completed via automated system', 15, pageHeight - 10);
    doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth - 15, pageHeight - 10, { align: 'right' });

    const pdfBytes = doc.output('arraybuffer');
    const fileName = `DEA_Form_106_${alert.alert_type}_${new Date().toISOString().split('T')[0]}.pdf`;

    // Update alert to mark Form 106 as generated
    await base44.asServiceRole.entities.NarcoticsAlert.update(alertId, {
      dea_form_106_generated: true
    });

    // Send to notification users
    const emailPromises = notificationUsers.map(user => 
      base44.asServiceRole.integrations.Core.SendEmail({
        to: user.user_email,
        subject: `🚨 DEA Form 106 Generated - ${alert.alert_type.toUpperCase()}`,
        body: `
          <h2>DEA Form 106 - Theft/Loss Report</h2>
          <p>A DEA Form 106 has been generated for the following incident:</p>
          <ul>
            <li><strong>Type:</strong> ${alert.alert_type.toUpperCase()}</li>
            <li><strong>Medication:</strong> ${alert.medication_name}</li>
            <li><strong>Location:</strong> ${location?.name || 'Unknown'}, Station ${station?.number || 'Unknown'}</li>
            <li><strong>Date Discovered:</strong> ${new Date(alert.created_date).toLocaleString()}</li>
          </ul>
          <p><strong>IMMEDIATE ACTION REQUIRED:</strong> This form must be submitted to the DEA within one business day of discovery.</p>
          <p>The completed form is attached and available in the Narcotics Management System.</p>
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
    console.error('DEA Form 106 generation error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});