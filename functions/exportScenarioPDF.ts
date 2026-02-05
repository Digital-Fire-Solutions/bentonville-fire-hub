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
        yPos = 20;
      }

      // Section header with background
      doc.setFillColor(...color);
      doc.rect(margin, yPos - 5, contentWidth, 10, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text(title, margin + 2, yPos);
      yPos += 12;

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

    // Header
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 30, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    const typeLabel = scenarioType === 'ems' ? '🚑 EMS' : scenarioType === 'fire' ? '🔥 FIRE' : '🚁 RESCUE';
    doc.text(`${typeLabel} Training Scenario`, margin, 20);
    
    yPos = 45;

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

    // Footer on all pages
    const pageCount = doc.internal.pages.length - 1;
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(128, 128, 128);
      doc.text(`Generated by Fire Hub Training Assistant | Page ${i} of ${pageCount}`, margin, doc.internal.pageSize.getHeight() - 10);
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