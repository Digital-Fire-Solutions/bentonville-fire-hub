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
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    let yPos = 20;

    // Helper to check if we need a new page
    const checkNewPage = (spaceNeeded = 20) => {
      if (yPos + spaceNeeded > pageHeight - 20) {
        doc.addPage();
        yPos = 20;
        return true;
      }
      return false;
    };

    // Helper to add text with automatic wrapping
    const addWrappedText = (text, x, y, maxWidth, fontSize = 10) => {
      doc.setFontSize(fontSize);
      const lines = doc.splitTextToSize(text, maxWidth);
      doc.text(lines, x, y);
      return lines.length * (fontSize * 0.35 + 2);
    };

    // Title
    doc.setFillColor(37, 99, 235);
    doc.rect(0, 0, pageWidth, 25, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('TRAINING SCENARIO', pageWidth / 2, 12, { align: 'center' });
    
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    const typeLabel = scenarioType === 'ems' ? 'Emergency Medical Services' : 
                      scenarioType === 'fire' ? 'Fire Operations' : 
                      'Technical Rescue';
    doc.text(typeLabel, pageWidth / 2, 19, { align: 'center' });
    
    yPos = 35;

    // Content sections
    if (scenarioType === 'ems') {
      // Scene Overview
      checkNewPage(30);
      doc.setFillColor(220, 38, 38);
      doc.rect(margin, yPos, pageWidth - 2 * margin, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('SCENE OVERVIEW', margin + 3, yPos + 5.5);
      yPos += 12;
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      yPos += addWrappedText(scenario.sceneOverview, margin + 3, yPos, pageWidth - 2 * margin - 6);
      yPos += 8;

      // Patient Information
      checkNewPage(40);
      doc.setFillColor(59, 130, 246);
      doc.rect(margin, yPos, pageWidth - 2 * margin, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('PATIENT INFORMATION', margin + 3, yPos + 5.5);
      yPos += 12;
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(10);
      doc.text(`Age: ${scenario.patient.age}`, margin + 3, yPos);
      doc.text(`Gender: ${scenario.patient.gender}`, margin + 60, yPos);
      yPos += 6;
      doc.text(`Weight: ${scenario.patient.weight}`, margin + 3, yPos);
      yPos += 6;
      doc.text(`Chief Complaint: ${scenario.patient.chiefComplaint}`, margin + 3, yPos);
      yPos += 10;

      // SAMPLE History
      checkNewPage(60);
      doc.setFillColor(34, 197, 94);
      doc.rect(margin, yPos, pageWidth - 2 * margin, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('SAMPLE HISTORY', margin + 3, yPos + 5.5);
      yPos += 12;
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      const sampleItems = [
        ['S - Symptoms', scenario.sample.symptoms],
        ['A - Allergies', scenario.sample.allergies],
        ['M - Medications', scenario.sample.medications],
        ['P - Past History', scenario.sample.pastHistory],
        ['L - Last Intake', scenario.sample.lastOralIntake],
        ['E - Events', scenario.sample.events]
      ];
      sampleItems.forEach(([key, val]) => {
        checkNewPage(10);
        doc.setFont('helvetica', 'bold');
        doc.text(`${key}:`, margin + 3, yPos);
        doc.setFont('helvetica', 'normal');
        yPos += addWrappedText(val, margin + 3, yPos + 5, pageWidth - 2 * margin - 6, 9);
        yPos += 2;
      });
      yPos += 6;

      // Vital Signs
      checkNewPage(40);
      doc.setFillColor(6, 182, 212);
      doc.rect(margin, yPos, pageWidth - 2 * margin, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('VITAL SIGNS', margin + 3, yPos + 5.5);
      yPos += 12;
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(10);
      doc.text(`BP: ${scenario.vitals.bloodPressure}`, margin + 3, yPos);
      doc.text(`HR: ${scenario.vitals.heartRate}`, margin + 60, yPos);
      yPos += 6;
      doc.text(`RR: ${scenario.vitals.respiratoryRate}`, margin + 3, yPos);
      doc.text(`SpO2: ${scenario.vitals.spo2}`, margin + 60, yPos);
      yPos += 6;
      doc.text(`Temp: ${scenario.vitals.temperature}`, margin + 3, yPos);
      doc.text(`BG: ${scenario.vitals.bloodGlucose}`, margin + 60, yPos);
      yPos += 10;

      // Outcomes
      checkNewPage(30);
      doc.setFillColor(168, 85, 247);
      doc.rect(margin, yPos, pageWidth - 2 * margin, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('TREATMENT OUTCOMES', margin + 3, yPos + 5.5);
      yPos += 12;
      scenario.outcomes.forEach((outcome) => {
        checkNewPage(20);
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        yPos += addWrappedText(outcome.pathway, margin + 3, yPos, pageWidth - 2 * margin - 6);
        doc.setFont('helvetica', 'normal');
        yPos += addWrappedText(outcome.actions, margin + 3, yPos, pageWidth - 2 * margin - 6, 9);
        doc.setFont('helvetica', 'italic');
        yPos += addWrappedText(`Result: ${outcome.result}`, margin + 3, yPos, pageWidth - 2 * margin - 6, 9);
        yPos += 6;
      });

    } else if (scenarioType === 'fire') {
      // Dispatch
      checkNewPage(30);
      doc.setFillColor(234, 88, 12);
      doc.rect(margin, yPos, pageWidth - 2 * margin, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('DISPATCH', margin + 3, yPos + 5.5);
      yPos += 12;
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      yPos += addWrappedText(scenario.dispatch, margin + 3, yPos, pageWidth - 2 * margin - 6);
      yPos += 8;

      // Story
      checkNewPage(30);
      doc.setFillColor(220, 38, 38);
      doc.rect(margin, yPos, pageWidth - 2 * margin, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('SCENARIO', margin + 3, yPos + 5.5);
      yPos += 12;
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      yPos += addWrappedText(scenario.story, margin + 3, yPos, pageWidth - 2 * margin - 6);
      yPos += 8;

      // Conditions
      checkNewPage(20);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('Weather:', margin + 3, yPos);
      doc.setFont('helvetica', 'normal');
      yPos += addWrappedText(scenario.weather, margin + 3, yPos + 5, pageWidth - 2 * margin - 6, 9);
      yPos += 6;
      doc.setFont('helvetica', 'bold');
      doc.text('Building:', margin + 3, yPos);
      doc.setFont('helvetica', 'normal');
      yPos += addWrappedText(scenario.buildingDetails, margin + 3, yPos + 5, pageWidth - 2 * margin - 6, 9);
      yPos += 8;

      // Victims
      checkNewPage(20);
      doc.setFont('helvetica', 'bold');
      doc.text('Victims:', margin + 3, yPos);
      yPos += 6;
      doc.setFont('helvetica', 'normal');
      scenario.victims.forEach((victim) => {
        checkNewPage(8);
        yPos += addWrappedText(`• ${victim}`, margin + 3, yPos, pageWidth - 2 * margin - 6, 9);
      });
      yPos += 6;

      // Evolving
      checkNewPage(20);
      doc.setFont('helvetica', 'bold');
      doc.text('Evolving Conditions:', margin + 3, yPos);
      yPos += 6;
      scenario.changingConditions.forEach((cond) => {
        checkNewPage(10);
        doc.setFont('helvetica', 'bold');
        doc.text(`${cond.time}:`, margin + 3, yPos);
        doc.setFont('helvetica', 'normal');
        yPos += addWrappedText(cond.event, margin + 20, yPos, pageWidth - 2 * margin - 23, 9);
      });

    } else if (scenarioType === 'rescue') {
      // Similar structure for rescue
      checkNewPage(30);
      doc.setFillColor(6, 182, 212);
      doc.rect(margin, yPos, pageWidth - 2 * margin, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('DISPATCH', margin + 3, yPos + 5.5);
      yPos += 12;
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      yPos += addWrappedText(scenario.dispatch, margin + 3, yPos, pageWidth - 2 * margin - 6);
      yPos += 8;

      checkNewPage(30);
      doc.setFont('helvetica', 'bold');
      doc.text(`Rescue Type: ${scenario.rescueType}`, margin + 3, yPos);
      yPos += 6;
      doc.setFont('helvetica', 'normal');
      yPos += addWrappedText(scenario.typeDescription, margin + 3, yPos, pageWidth - 2 * margin - 6, 9);
      yPos += 8;

      checkNewPage(30);
      doc.setFillColor(59, 130, 246);
      doc.rect(margin, yPos, pageWidth - 2 * margin, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('SCENARIO', margin + 3, yPos + 5.5);
      yPos += 12;
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      yPos += addWrappedText(scenario.story, margin + 3, yPos, pageWidth - 2 * margin - 6);
      yPos += 8;
    }

    // Footer
    const totalPages = doc.internal.pages.length - 1;
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(128, 128, 128);
      doc.text(`Page ${i} of ${totalPages}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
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