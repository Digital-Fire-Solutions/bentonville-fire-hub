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
    const margin = 15;
    const contentWidth = pageWidth - 2 * margin;

    // Helper functions
    const checkPageBreak = (neededSpace = 30) => {
      if (yPos + neededSpace > 270) {
        doc.addPage();
        yPos = 20;
      }
    };

    const addBox = (title, content, icon = '', titleColor = [59, 130, 246]) => {
      checkPageBreak(30);
      
      // Box background
      doc.setFillColor(248, 250, 252);
      const boxHeight = 10;
      doc.roundedRect(margin, yPos, contentWidth, boxHeight, 2, 2, 'F');
      
      // Title
      doc.setTextColor(...titleColor);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(`${icon} ${title}`, margin + 3, yPos + 6.5);
      yPos += boxHeight + 5;

      // Content
      doc.setTextColor(40, 40, 40);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      
      if (typeof content === 'string') {
        const lines = doc.splitTextToSize(content, contentWidth - 6);
        lines.forEach(line => {
          checkPageBreak(10);
          doc.text(line, margin + 3, yPos);
          yPos += 6;
        });
        yPos += 4;
      } else if (typeof content === 'object') {
        Object.entries(content).forEach(([key, value]) => {
          checkPageBreak(10);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(100, 116, 139);
          doc.text(`${key}:`, margin + 3, yPos);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(40, 40, 40);
          const valueLines = doc.splitTextToSize(String(value), contentWidth - 30);
          doc.text(valueLines, margin + 28, yPos);
          yPos += Math.max(valueLines.length * 6, 6) + 1;
        });
        yPos += 4;
      }
    };

    const addInfoGrid = (data) => {
      checkPageBreak(20);
      const cellWidth = contentWidth / 2;
      let xPos = margin + 3;
      let col = 0;
      
      Object.entries(data).forEach(([key, value]) => {
        if (col >= 2) {
          col = 0;
          xPos = margin + 3;
          yPos += 6;
          checkPageBreak(10);
        }
        
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(9);
        doc.text(`${key}:`, xPos, yPos);
        
        doc.setTextColor(40, 40, 40);
        doc.setFontSize(10);
        const valX = xPos + doc.getTextWidth(`${key}: `);
        doc.text(String(value), valX, yPos);
        
        xPos += cellWidth;
        col++;
      });
      
      if (col > 0) yPos += 6;
      yPos += 4;
    };

    const addListItems = (items, bulletChar = '•') => {
      items.forEach(item => {
        checkPageBreak(10);
        doc.setTextColor(40, 40, 40);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        const lines = doc.splitTextToSize(`${bulletChar} ${item}`, contentWidth - 6);
        lines.forEach(line => {
          doc.text(line, margin + 3, yPos);
          yPos += 6;
        });
      });
      yPos += 4;
    };

    yPos = 20;

    // Generate PDF based on scenario type
    if (scenarioType === 'ems') {
      addBox('Scene Overview', scenario.sceneOverview, '🚑', [220, 38, 38]);
      
      addBox('Patient Information', '', '', [59, 130, 246]);
      addInfoGrid({
        'Age': scenario.patient.age,
        'Gender': scenario.patient.gender,
        'Weight': scenario.patient.weight,
        'Chief Complaint': scenario.patient.chiefComplaint
      });

      addBox('SAMPLE History', '', '', [34, 197, 94]);
      addBox('', {
        'S - Symptoms': scenario.sample.symptoms,
        'A - Allergies': scenario.sample.allergies,
        'M - Medications': scenario.sample.medications,
        'P - Past Medical History': scenario.sample.pastHistory,
        'L - Last Oral Intake': scenario.sample.lastOralIntake,
        'E - Events Leading': scenario.sample.events
      }, '', [34, 197, 94]);

      addBox('OPQRST Assessment', '', '', [234, 179, 8]);
      addBox('', {
        'O - Onset': scenario.opqrst.onset,
        'P - Provocation': scenario.opqrst.provocation,
        'Q - Quality': scenario.opqrst.quality,
        'R - Region/Radiation': scenario.opqrst.region,
        'S - Severity': scenario.opqrst.severity,
        'T - Time': scenario.opqrst.time
      }, '', [234, 179, 8]);

      addBox('Initial Vital Signs', '', '', [6, 182, 212]);
      addInfoGrid({
        'BP': scenario.vitals.bloodPressure,
        'Heart Rate': scenario.vitals.heartRate,
        'Respiratory Rate': scenario.vitals.respiratoryRate,
        'SpO2': scenario.vitals.spo2,
        'Temperature': scenario.vitals.temperature,
        'Blood Glucose': scenario.vitals.bloodGlucose
      });

      addBox('Treatment Pathways & Outcomes', '', '', [168, 85, 247]);
      scenario.outcomes.forEach((outcome, idx) => {
        checkPageBreak(25);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(147, 51, 234);
        doc.setFontSize(10.5);
        doc.text(`${outcome.pathway}`, margin + 3, yPos);
        yPos += 6;
        
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(40, 40, 40);
        doc.setFontSize(9.5);
        const actionLines = doc.splitTextToSize(outcome.actions, contentWidth - 6);
        actionLines.forEach(line => {
          checkPageBreak(8);
          doc.text(line, margin + 3, yPos);
          yPos += 5.5;
        });
        
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(100, 116, 139);
        doc.text('Result:', margin + 3, yPos);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(40, 40, 40);
        const resultLines = doc.splitTextToSize(outcome.result, contentWidth - 20);
        resultLines.forEach((line, i) => {
          checkPageBreak(8);
          doc.text(line, margin + (i === 0 ? 18 : 3), yPos);
          if (i < resultLines.length - 1) yPos += 5.5;
        });
        yPos += 8;
      });

    } else if (scenarioType === 'fire') {
      addBox('Initial Dispatch', scenario.dispatch, '🔥', [234, 88, 12]);
      
      addBox('Scenario Story', scenario.story, '', [220, 38, 38]);

      addBox('Weather Conditions', scenario.weather, '', [59, 130, 246]);
      addBox('Building Details', scenario.buildingDetails, '', [34, 197, 94]);

      addBox('Victims', '', '', [234, 179, 8]);
      addListItems(scenario.victims);

      addBox('Evolving Conditions', '', '', [220, 38, 38]);
      scenario.changingConditions.forEach((condition) => {
        checkPageBreak(12);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(220, 38, 38);
        doc.setFontSize(10);
        doc.text(`${condition.time}:`, margin + 3, yPos);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(40, 40, 40);
        const eventLines = doc.splitTextToSize(condition.event, contentWidth - 25);
        eventLines.forEach((line, i) => {
          doc.text(line, margin + (i === 0 ? 22 : 3), yPos);
          yPos += 5.5;
        });
        yPos += 2;
      });

    } else if (scenarioType === 'rescue') {
      addBox('Rescue Dispatch', scenario.dispatch, '🚁', [6, 182, 212]);
      
      addBox(`Rescue Type: ${scenario.rescueType}`, scenario.typeDescription, '', [234, 179, 8]);
      
      addBox('Scenario Story', scenario.story, '', [59, 130, 246]);
      
      addBox('Weather/Environment', scenario.environment, '', [59, 130, 246]);

      addBox('Hazards Present', '', '', [220, 38, 38]);
      addListItems(scenario.hazards);

      addBox('Victims/Patients', '', '', [234, 179, 8]);
      addListItems(scenario.victims);

      addBox('Evolving Situation', '', '', [6, 182, 212]);
      scenario.evolvingConditions.forEach((condition) => {
        checkPageBreak(12);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(6, 182, 212);
        doc.setFontSize(10);
        doc.text(`${condition.time}:`, margin + 3, yPos);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(40, 40, 40);
        const eventLines = doc.splitTextToSize(condition.event, contentWidth - 25);
        eventLines.forEach((line, i) => {
          doc.text(line, margin + (i === 0 ? 22 : 3), yPos);
          yPos += 5.5;
        });
        yPos += 2;
      });

      addBox('Required Resources', '', '', [168, 85, 247]);
      addListItems(scenario.resources);
    }

    // Simple footer on all pages
    const pageCount = doc.internal.pages.length - 1;
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      const footerY = doc.internal.pageSize.getHeight() - 10;
      
      doc.setFontSize(8);
      doc.setTextColor(128, 128, 128);
      doc.setFont('helvetica', 'normal');
      const pageText = `Page ${i} of ${pageCount}`;
      doc.text(pageText, pageWidth / 2 - doc.getTextWidth(pageText) / 2, footerY);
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