import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

export interface ExtractedDocument {
  text: string;
  fileType: 'pdf' | 'docx';
  pageCount: number;
}

const PDF_MAGIC = Buffer.from('%PDF-');
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

export async function extractTextFromUpload(file: Express.Multer.File): Promise<ExtractedDocument> {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new Error('Uploaded file is empty.');
  }
  if (file.buffer.length > 5 * 1024 * 1024) {
    throw new Error('File exceeds the 5 MB limit.');
  }

  const lowerName = (file.originalname || '').toLowerCase();
  const isPdfExt = lowerName.endsWith('.pdf') || file.mimetype === 'application/pdf';
  const isDocxExt =
    lowerName.endsWith('.docx') ||
    file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

  if (isPdfExt && file.buffer.subarray(0, 5).equals(PDF_MAGIC)) {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(file.buffer),
      useSystemFonts: true,
      disableFontFace: true,
    });
    const pdf = await loadingTask.promise;
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i += 1) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      pages.push(strings.join(' '));
    }
    const text = pages.join('\n\n').replace(/\s+\n/g, '\n').trim();
    if (text.length < 30) {
      throw new Error(
        'Could not extract sufficient readable text from this PDF. It may be a scanned image PDF without selectable text.',
      );
    }
    return { text, fileType: 'pdf', pageCount: pdf.numPages };
  }

  if (isDocxExt && file.buffer.subarray(0, 4).equals(ZIP_MAGIC)) {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    const text = (result.value || '').trim();
    if (text.length < 30) {
      throw new Error('Could not extract sufficient readable text from this DOCX document.');
    }
    return { text, fileType: 'docx', pageCount: 1 };
  }

  throw new Error('Unsupported or invalid file format. Please upload a valid PDF or DOCX file.');
}
