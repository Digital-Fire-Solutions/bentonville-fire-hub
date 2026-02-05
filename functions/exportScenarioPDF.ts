import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { jsPDF } from 'npm:jspdf@2.5.2';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { scenario, scenarioType } = await req.json();

    if (!scenario || !scenarioType) {
      return Response.json({ error: 'scenario and scenarioType are required' }, { status: 400 });
    }

    // Fetch department branding
    const customization = await base44.asServiceRole.entities.AppCustomization.filter({ is_active: true });
    const branding = customization[0] || {
      header_text: 'Fire Department',
      header_subtitle: 'Training Division',
      logo_url: null
    };

    // Fetch logo image if available
    let logoData = null;
    if (branding.logo_url) {
      try {
        const logoResponse = await fetch(branding.logo_url);
        const logoBlob = await logoResponse.arrayBuffer();
        const base64Logo = btoa(String.fromCharCode(...new Uint8Array(logoBlob)));
        logoData = `data:image/png;base64,${base64Logo}`;
      } catch (e) {
        console.log('Could not fetch logo:', e.message);
      }
    }

    const doc = new jsPDF();
    let yPos = 20;
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 22;
    const contentWidth = pageWidth - 2 * margin;

    // Helper functions
    const addText = (text, x, y, options = {}) => {
      doc.setFontSize(options.fontSize || 10);
      doc.setFont('helvetica', options.style || 'normal');
      if (options.color) {
        doc.setTextColor(...options.color);
      } else {
        doc.setTextColor(0, 0, 0);
      }
      doc.text(text, x, y, { maxWidth: contentWidth });
      return doc.getTextDimensions(text, { maxWidth: contentWidth }).h;
    };

    const addSection = (title, content, color = [37, 99, 235]) => {
      if (yPos > 250) {
        doc.addPage();
        yPos = 62;
      }

      // Section header - professional design
      doc.setFillColor(248, 250, 252);
      doc.rect(margin - 2, yPos - 7, contentWidth + 4, 12, 'F');
      
      // Left accent bar
      doc.setFillColor(220, 38, 38);
      doc.rect(margin - 2, yPos - 7, 3, 12, 'F');
      
      // Bottom border
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.line(margin - 2, yPos + 5, pageWidth - margin + 2, yPos + 5);
      
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text(title.toUpperCase(), margin + 4, yPos);
      yPos += 15;

      // Content
      doc.setTextColor(51, 65, 85);
      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'normal');
      
      if (typeof content === 'string') {
        const lines = doc.splitTextToSize(content, contentWidth - 6);
        doc.text(lines, margin + 3, yPos);
        yPos += lines.length * 5.5 + 10;
      } else if (typeof content === 'object') {
        Object.entries(content).forEach(([key, value]) => {
          doc.setTextColor(71, 85, 105);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.text(`${key}:`, margin + 3, yPos);
          doc.setTextColor(51, 65, 85);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9.5);
          const valueLines = doc.splitTextToSize(String(value), contentWidth - 35);
          doc.text(valueLines, margin + 35, yPos);
          yPos += Math.max(valueLines.length * 5.5, 7);
        });
        yPos += 8;
      }
    };

    // Professional Header
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 50, 'F');
    
    // Red accent stripe at top
    doc.setFillColor(220, 38, 38);
    doc.rect(0, 0, pageWidth, 2, 'F');
    
    // Logo in top left
    if (logoData) {
      doc.addImage(logoData, 'PNG', margin, 8, 20, 20);
    }
    
    // Department name and info (offset if logo present)
    const textStartX = logoData ? margin + 25 : margin;
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(branding.header_text.toUpperCase(), textStartX, 16);
    
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(200, 200, 200);
    doc.text(branding.header_subtitle, textStartX, 22);
    
    // Horizontal divider line
    doc.setDrawColor(100, 100, 100);
    doc.setLineWidth(0.3);
    doc.line(margin, 30, pageWidth - margin, 30);
    
    // Scenario type
    const typeLabel = scenarioType === 'ems' ? 'EMERGENCY MEDICAL SERVICES' : 
                      scenarioType === 'fire' ? 'FIRE SUPPRESSION OPERATIONS' : 
                      'TECHNICAL RESCUE OPERATIONS';
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('TRAINING SCENARIO', textStartX, 37);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(59, 130, 246);
    doc.text(typeLabel, textStartX, 44);
    
    // Date and classification on right
    doc.setFontSize(8);
    doc.setTextColor(200, 200, 200);
    const dateStr = new Date().toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
    doc.text(`DATE: ${dateStr}`, pageWidth - margin - doc.getTextWidth(`DATE: ${dateStr}`), 16);
    doc.setTextColor(220, 38, 38);
    doc.setFont('helvetica', 'bold');
    doc.text('TRAINING USE ONLY', pageWidth - margin - doc.getTextWidth('TRAINING USE ONLY'), 22);
    
    yPos = 62;

    // Generate PDF based on scenario type
    if (scenarioType === 'ems') {
      addSection('SCENE OVERVIEW', scenario.sceneOverview, [220, 38, 38]);
      
      addSection('PATIENT INFORMATION', {
        'Age': scenario.patient.age,
        'Gender': scenario.patient.gender,
        'Weight': scenario.patient.weight,
        'Chief Complaint': scenario.patient.chiefComplaint
      }, [59, 130, 246]);

      addSection('SAMPLE HISTORY', {
        'S - Symptoms': scenario.sample.symptoms,
        'A - Allergies': scenario.sample.allergies,
        'M - Medications': scenario.sample.medications,
        'P - Past Medical History': scenario.sample.pastHistory,
        'L - Last Oral Intake': scenario.sample.lastOralIntake,
        'E - Events Leading': scenario.sample.events
      }, [34, 197, 94]);

      addSection('OPQRST ASSESSMENT', {
        'O - Onset': scenario.opqrst.onset,
        'P - Provocation': scenario.opqrst.provocation,
        'Q - Quality': scenario.opqrst.quality,
        'R - Region/Radiation': scenario.opqrst.region,
        'S - Severity': scenario.opqrst.severity,
        'T - Time': scenario.opqrst.time
      }, [234, 179, 8]);

      addSection('INITIAL VITAL SIGNS', {
        'Blood Pressure': scenario.vitals.bloodPressure,
        'Heart Rate': scenario.vitals.heartRate,
        'Respiratory Rate': scenario.vitals.respiratoryRate,
        'SpO2': scenario.vitals.spo2,
        'Temperature': scenario.vitals.temperature,
        'Blood Glucose': scenario.vitals.bloodGlucose
      }, [6, 182, 212]);

      addSection('TREATMENT PATHWAYS & OUTCOMES', '', [168, 85, 247]);
      scenario.outcomes.forEach((outcome, idx) => {
        if (yPos > 250) {
          doc.addPage();
          yPos = 20;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text(`${idx + 1}. ${outcome.pathway}`, margin + 2, yPos);
        yPos += 6;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        const actionLines = doc.splitTextToSize(`Actions: ${outcome.actions}`, contentWidth - 4);
        doc.text(actionLines, margin + 4, yPos);
        yPos += actionLines.length * 5;
        const resultLines = doc.splitTextToSize(`Result: ${outcome.result}`, contentWidth - 4);
        doc.text(resultLines, margin + 4, yPos);
        yPos += resultLines.length * 5 + 5;
      });

    } else if (scenarioType === 'fire') {
      addSection('INITIAL DISPATCH', scenario.dispatch, [234, 88, 12]);
      addSection('SCENARIO', scenario.story, [220, 38, 38]);
      
      addSection('CONDITIONS', {
        'Weather': scenario.weather,
        'Building': scenario.buildingDetails
      }, [59, 130, 246]);

      addSection('VICTIMS', '', [234, 179, 8]);
      scenario.victims.forEach((victim, idx) => {
        doc.text(`• ${victim}`, margin + 2, yPos);
        yPos += 6;
      });
      yPos += 5;

      addSection('EVOLVING CONDITIONS', '', [220, 38, 38]);
      scenario.changingConditions.forEach((condition) => {
        if (yPos > 270) {
          doc.addPage();
          yPos = 20;
        }
        doc.setFont('helvetica', 'bold');
        doc.text(condition.time, margin + 2, yPos);
        doc.setFont('helvetica', 'normal');
        const eventLines = doc.splitTextToSize(condition.event, contentWidth - 30);
        doc.text(eventLines, margin + 25, yPos);
        yPos += Math.max(eventLines.length * 5, 6);
      });

    } else if (scenarioType === 'rescue') {
      addSection('DISPATCH', scenario.dispatch, [6, 182, 212]);
      addSection(`RESCUE TYPE: ${scenario.rescueType}`, scenario.typeDescription, [234, 179, 8]);
      addSection('SCENARIO', scenario.story, [59, 130, 246]);
      
      addSection('ENVIRONMENT & CONDITIONS', scenario.environment, [34, 197, 94]);

      addSection('HAZARDS', '', [220, 38, 38]);
      scenario.hazards.forEach((hazard) => {
        doc.text(`• ${hazard}`, margin + 2, yPos);
        yPos += 6;
      });
      yPos += 5;

      addSection('VICTIMS/PATIENTS', '', [234, 179, 8]);
      scenario.victims.forEach((victim) => {
        doc.text(`• ${victim}`, margin + 2, yPos);
        yPos += 6;
      });
      yPos += 5;

      addSection('EVOLVING SITUATION', '', [6, 182, 212]);
      scenario.evolvingConditions.forEach((condition) => {
        if (yPos > 270) {
          doc.addPage();
          yPos = 20;
        }
        doc.setFont('helvetica', 'bold');
        doc.text(condition.time, margin + 2, yPos);
        doc.setFont('helvetica', 'normal');
        const eventLines = doc.splitTextToSize(condition.event, contentWidth - 30);
        doc.text(eventLines, margin + 25, yPos);
        yPos += Math.max(eventLines.length * 5, 6);
      });
      yPos += 5;

      addSection('REQUIRED RESOURCES', '', [168, 85, 247]);
      scenario.resources.forEach((resource) => {
        doc.text(`• ${resource}`, margin + 2, yPos);
        yPos += 6;
      });
    }

    // Professional Footer on all pages
    const pageCount = doc.internal.pages.length - 1;
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      const footerY = doc.internal.pageSize.getHeight() - 18;
      
      // Top border line
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.line(margin, footerY, pageWidth - margin, footerY);
      
      // Footer text
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'normal');
      doc.text(branding.header_text, margin, footerY + 6);
      doc.text(`${branding.header_subtitle} • Training Materials`, margin, footerY + 11);
      
      // Classification
      doc.setTextColor(220, 38, 38);
      doc.setFont('helvetica', 'bold');
      doc.text('FOR TRAINING USE ONLY', pageWidth / 2 - doc.getTextWidth('FOR TRAINING USE ONLY') / 2, footerY + 6);
      
      // Page number
      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'normal');
      const pageText = `Page ${i} of ${pageCount}`;
      doc.text(pageText, pageWidth - margin - doc.getTextWidth(pageText), footerY + 6);
      
      // Date at bottom right
      doc.setFontSize(7);
      const timestamp = new Date().toLocaleString('en-US');
      doc.text(`Generated: ${timestamp}`, pageWidth - margin - doc.getTextWidth(`Generated: ${timestamp}`), footerY + 11);
    }

    const pdfOutput = doc.output('arraybuffer');
    const pdfBytes = Array.from(new Uint8Array(pdfOutput));

    return new Response(pdfOutput, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${scenarioType}_scenario_${Date.now()}.pdf"`
      }
    });

  } catch (error) {
    console.error('Error exporting PDF:', error);
    return Response.json({ 
      error: error.message 
    }, { status: 500 });
  }
});