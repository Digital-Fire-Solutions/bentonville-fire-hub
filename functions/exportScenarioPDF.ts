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

    const doc = new jsPDF();
    let yPos = 20;
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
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
        yPos = 58;
      }

      // Section header with modern design
      doc.setFillColor(...color);
      doc.roundedRect(margin, yPos - 6, contentWidth, 11, 2, 2, 'F');
      
      // Left accent bar
      doc.setFillColor(220, 38, 38);
      doc.rect(margin, yPos - 6, 3, 11, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(title.toUpperCase(), margin + 6, yPos);
      yPos += 13;

      // Content
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      
      if (typeof content === 'string') {
        const lines = doc.splitTextToSize(content, contentWidth - 4);
        doc.text(lines, margin + 2, yPos);
        yPos += lines.length * 5 + 8;
      } else if (typeof content === 'object') {
        Object.entries(content).forEach(([key, value]) => {
          doc.setFont('helvetica', 'bold');
          doc.text(`${key}:`, margin + 2, yPos);
          doc.setFont('helvetica', 'normal');
          const valueLines = doc.splitTextToSize(String(value), contentWidth - 30);
          doc.text(valueLines, margin + 30, yPos);
          yPos += Math.max(valueLines.length * 5, 6);
        });
        yPos += 5;
      }
    };

    // Branded Header
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 45, 'F');
    
    // Red accent stripe
    doc.setFillColor(220, 38, 38);
    doc.rect(0, 0, pageWidth, 3, 'F');
    
    // Department name
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text(branding.header_text, margin, 15);
    
    // Subtitle
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(branding.header_subtitle, margin, 22);
    
    // Scenario type badge
    const typeLabel = scenarioType === 'ems' ? 'EMS TRAINING SCENARIO' : 
                      scenarioType === 'fire' ? 'FIRE TRAINING SCENARIO' : 
                      'RESCUE TRAINING SCENARIO';
    doc.setFillColor(220, 38, 38);
    const badgeWidth = doc.getTextWidth(typeLabel) + 8;
    doc.roundedRect(margin, 28, badgeWidth, 10, 2, 2, 'F');
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text(typeLabel, margin + 4, 35);
    
    // Generated date
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(200, 200, 200);
    const dateStr = new Date().toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
    doc.text(`Generated: ${dateStr}`, pageWidth - margin - doc.getTextWidth(`Generated: ${dateStr}`), 15);
    
    yPos = 58;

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

    // Branded Footer on all pages
    const pageCount = doc.internal.pages.length - 1;
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      const footerY = doc.internal.pageSize.getHeight() - 15;
      
      // Footer background
      doc.setFillColor(15, 23, 42);
      doc.rect(0, footerY - 5, pageWidth, 20, 'F');
      
      // Red accent line
      doc.setFillColor(220, 38, 38);
      doc.rect(0, footerY - 5, pageWidth, 1, 'F');
      
      // Footer text
      doc.setFontSize(8);
      doc.setTextColor(200, 200, 200);
      doc.setFont('helvetica', 'normal');
      doc.text(branding.header_text, margin, footerY + 2);
      doc.text('Training Division - Confidential', margin, footerY + 7);
      
      // Page number
      doc.setFont('helvetica', 'bold');
      const pageText = `Page ${i} of ${pageCount}`;
      doc.text(pageText, pageWidth - margin - doc.getTextWidth(pageText), footerY + 5);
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