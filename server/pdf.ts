import PDFDocument from 'pdfkit';
import type { CoverLetter, CvData, CvDocument, CvSectionKey } from '../src/types/cv.ts';

function resolvePdfFonts(fontFamily: CvDocument['fontFamily']): { regular: string; bold: string; italic: string } {
  switch (fontFamily) {
    case 'serif':
      return { regular: 'Times-Roman', bold: 'Times-Bold', italic: 'Times-Italic' };
    case 'mono':
      return { regular: 'Courier', bold: 'Courier-Bold', italic: 'Courier-Oblique' };
    default:
      return { regular: 'Helvetica', bold: 'Helvetica-Bold', italic: 'Helvetica-Oblique' };
  }
}

function getScale(fontSize: CvDocument['fontSize']): number {
  if (fontSize === 'sm') return 0.9;
  if (fontSize === 'lg') return 1.1;
  return 1;
}

export function cvDataToPlainText(data: CvData): string {
  const lines: string[] = [];
  if (data.personal.fullName) lines.push(data.personal.fullName);
  if (data.personal.headline) lines.push(data.personal.headline);
  const contacts = [
    data.personal.email,
    data.personal.phone,
    data.personal.location,
    data.personal.linkedinUrl,
    data.personal.portfolioUrl,
  ].filter(Boolean);
  if (contacts.length) lines.push(contacts.join(' | '));
  if (data.summary) lines.push('\nPROFESSIONAL SUMMARY\n' + data.summary);
  if (data.experience.length) {
    lines.push('\nWORK EXPERIENCE');
    data.experience.forEach((exp) => {
      lines.push(`${exp.jobTitle} — ${exp.company} (${exp.startDate} - ${exp.isCurrent ? 'Present' : exp.endDate})`);
      if (exp.location) lines.push(exp.location);
      if (exp.responsibilities) lines.push(exp.responsibilities);
      if (exp.achievements) lines.push(exp.achievements);
    });
  }
  if (data.education.length) {
    lines.push('\nEDUCATION');
    data.education.forEach((edu) => {
      lines.push(`${edu.degree} in ${edu.fieldOfStudy} — ${edu.institution} (${edu.startDate} - ${edu.graduationDate})`);
      if (edu.achievements) lines.push(edu.achievements);
    });
  }
  const allSkills = [
    ...data.skills.technical,
    ...data.skills.soft,
    ...data.skills.languages,
    ...data.skills.certifications,
  ];
  if (allSkills.length) {
    lines.push('\nSKILLS');
    if (data.skills.technical.length) lines.push('Technical: ' + data.skills.technical.join(', '));
    if (data.skills.soft.length) lines.push('Soft Skills: ' + data.skills.soft.join(', '));
    if (data.skills.languages.length) lines.push('Languages: ' + data.skills.languages.join(', '));
    if (data.skills.certifications.length) lines.push('Certifications: ' + data.skills.certifications.join(', '));
  }
  if (data.projects.length) {
    lines.push('\nPROJECTS');
    data.projects.forEach((p) => {
      lines.push(`${p.name}${p.technologies ? ` (${p.technologies})` : ''}`);
      if (p.description) lines.push(p.description);
    });
  }
  return lines.join('\n');
}

export async function generateCvPdfBuffer(cv: CvDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 42, bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const fonts = resolvePdfFonts(cv.fontFamily);
    const scale = getScale(cv.fontSize);
    const accent = /^#[0-9A-Fa-f]{6}$/.test(cv.accentColor) ? cv.accentColor : '#4F46E5';
    const textDark = '#0F172A';
    const textMuted = '#475569';
    const pageWidth = doc.page.width - 84;
    const { data } = cv;

    const ensureSpace = (needed = 64) => {
      if (doc.y + needed > doc.page.height - 46) {
        doc.addPage();
      }
    };

    const drawSectionHeading = (label: string) => {
      ensureSpace(44);
      doc.moveDown(0.5);
      doc
        .font(fonts.bold)
        .fontSize(10.5 * scale)
        .fillColor(accent)
        .text(label.toUpperCase(), { characterSpacing: 0.8 });
      const lineY = doc.y + 2;
      doc.moveTo(42, lineY).lineTo(42 + pageWidth, lineY).lineWidth(0.8).strokeColor(accent).stroke();
      doc.moveDown(0.45);
    };

    // Header block customized by template family
    const isCenteredHeader = cv.templateId === 'minimal-clean' || cv.templateId === 'academic-cv' || cv.templateId === 'executive-cv';
    const headerAlign = isCenteredHeader ? 'center' : 'left';

    if (cv.templateId === 'modern-professional' || cv.templateId === 'creative') {
      doc.rect(0, 0, doc.page.width, 8).fill(accent);
    }

    doc
      .font(fonts.bold)
      .fontSize(21 * scale)
      .fillColor(textDark)
      .text(data.personal.fullName || cv.title || 'Curriculum Vitae', { align: headerAlign });

    if (data.personal.headline) {
      doc
        .font(fonts.regular)
        .fontSize(11.5 * scale)
        .fillColor(accent)
        .text(data.personal.headline, { align: headerAlign });
    }

    const contactParts = [
      data.personal.email,
      data.personal.phone,
      data.personal.location,
      data.personal.linkedinUrl,
      data.personal.portfolioUrl,
    ].filter(Boolean);

    if (contactParts.length > 0) {
      doc.moveDown(0.25);
      doc
        .font(fonts.regular)
        .fontSize(8.8 * scale)
        .fillColor(textMuted)
        .text(contactParts.join('  •  '), { align: headerAlign });
    }

    doc.moveDown(0.4);

    const renderSection = (key: CvSectionKey) => {
      if (key === 'summary' && data.summary.trim()) {
        drawSectionHeading('Professional Summary');
        doc
          .font(fonts.regular)
          .fontSize(9.8 * scale)
          .fillColor(textDark)
          .text(data.summary.trim(), { lineGap: 2.5 });
      }

      if (key === 'experience' && data.experience.length > 0) {
        drawSectionHeading('Work Experience');
        data.experience.forEach((exp) => {
          if (!exp.jobTitle.trim() && !exp.company.trim()) return;
          ensureSpace(64);
          const dates = [exp.startDate, exp.isCurrent ? 'Present' : exp.endDate].filter(Boolean).join(' – ');
          doc
            .font(fonts.bold)
            .fontSize(10.5 * scale)
            .fillColor(textDark)
            .text(`${exp.jobTitle || 'Role'}${exp.company ? ` — ${exp.company}` : ''}`, { continued: Boolean(dates) });
          if (dates) {
            doc.font(fonts.regular).fontSize(9 * scale).fillColor(textMuted).text(`   (${dates})`);
          }
          if (exp.location) {
            doc.font(fonts.italic).fontSize(8.8 * scale).fillColor(textMuted).text(exp.location);
          }
          const details = [exp.responsibilities, exp.achievements].filter((s) => s.trim()).join('\n');
          if (details) {
            doc.moveDown(0.15);
            details.split('\n').forEach((line) => {
              const clean = line.trim();
              if (!clean) return;
              const bulletLine = clean.startsWith('•') || clean.startsWith('-') ? clean : `• ${clean}`;
              doc
                .font(fonts.regular)
                .fontSize(9.4 * scale)
                .fillColor(textDark)
                .text(bulletLine, { indent: 8, lineGap: 2 });
            });
          }
          doc.moveDown(0.45);
        });
      }

      if (key === 'education' && data.education.length > 0) {
        drawSectionHeading('Education');
        data.education.forEach((edu) => {
          if (!edu.institution.trim() && !edu.degree.trim()) return;
          ensureSpace(48);
          const dates = [edu.startDate, edu.graduationDate].filter(Boolean).join(' – ');
          doc
            .font(fonts.bold)
            .fontSize(10.2 * scale)
            .fillColor(textDark)
            .text(
              `${edu.degree || 'Degree'}${edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}`,
              { continued: Boolean(dates) },
            );
          if (dates) {
            doc.font(fonts.regular).fontSize(9 * scale).fillColor(textMuted).text(`   (${dates})`);
          }
          if (edu.institution) {
            doc.font(fonts.regular).fontSize(9.4 * scale).fillColor(textMuted).text(edu.institution);
          }
          if (edu.achievements.trim()) {
            doc.font(fonts.regular).fontSize(9.2 * scale).fillColor(textDark).text(edu.achievements.trim(), { lineGap: 2 });
          }
          doc.moveDown(0.35);
        });
      }

      if (key === 'skills') {
        const hasSkills =
          data.skills.technical.length > 0 ||
          data.skills.soft.length > 0 ||
          data.skills.languages.length > 0 ||
          data.skills.certifications.length > 0;
        if (!hasSkills) return;
        drawSectionHeading('Skills & Credentials');
        const rows: Array<[string, string[]]> = [
          ['Technical Skills', data.skills.technical],
          ['Core Competencies', data.skills.soft],
          ['Languages', data.skills.languages],
          ['Certifications', data.skills.certifications],
        ];
        rows.forEach(([label, items]) => {
          if (items.length === 0) return;
          ensureSpace(24);
          doc.font(fonts.bold).fontSize(9.3 * scale).fillColor(textDark).text(`${label}: `, { continued: true });
          doc.font(fonts.regular).fontSize(9.3 * scale).fillColor(textMuted).text(items.join(', '));
          doc.moveDown(0.15);
        });
      }

      if (key === 'projects' && data.projects.length > 0) {
        const validProjects = data.projects.filter((p) => p.name.trim());
        if (validProjects.length === 0) return;
        drawSectionHeading('Projects');
        validProjects.forEach((p) => {
          ensureSpace(44);
          doc
            .font(fonts.bold)
            .fontSize(10 * scale)
            .fillColor(textDark)
            .text(`${p.name}${p.technologies ? `  —  ${p.technologies}` : ''}`);
          if (p.description.trim()) {
            doc.font(fonts.regular).fontSize(9.3 * scale).fillColor(textDark).text(p.description.trim(), { lineGap: 2 });
          }
          if (p.url.trim()) {
            doc.font(fonts.italic).fontSize(8.5 * scale).fillColor(accent).text(p.url.trim());
          }
          doc.moveDown(0.35);
        });
      }

      if (key === 'additional') {
        const rows: Array<[string, string[]]> = [
          ['Volunteer Experience', data.additional.volunteer],
          ['Awards & Honors', data.additional.awards],
          ['Courses', data.additional.courses],
          ['Interests', data.additional.interests],
        ];
        const hasAny = rows.some(([, arr]) => arr.length > 0);
        if (!hasAny) return;
        drawSectionHeading('Additional Information');
        rows.forEach(([label, items]) => {
          if (items.length === 0) return;
          ensureSpace(24);
          doc.font(fonts.bold).fontSize(9.3 * scale).fillColor(textDark).text(`${label}: `, { continued: true });
          doc.font(fonts.regular).fontSize(9.3 * scale).fillColor(textMuted).text(items.join(', '));
          doc.moveDown(0.15);
        });
      }
    };

    cv.sectionOrder.forEach(renderSection);

    doc.end();
  });
}

export async function generateCoverLetterPdfBuffer(letter: CoverLetter): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 56 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.font('Helvetica-Bold').fontSize(16).fillColor('#0F172A').text(letter.title || 'Cover Letter');
    doc.moveDown(0.2);
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#4F46E5')
      .text(`${letter.jobTitle}${letter.companyName ? ` · ${letter.companyName}` : ''}`);
    doc.moveDown(0.6);
    doc.moveTo(56, doc.y).lineTo(doc.page.width - 56, doc.y).lineWidth(0.75).strokeColor('#CBD5E1').stroke();
    doc.moveDown(1);

    doc.font('Helvetica').fontSize(10.8).fillColor('#1E293B').text(letter.content, { lineGap: 4 });
    doc.end();
  });
}
