import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import {
  addMessage,
  createConversation,
  createUser,
  deleteConversation,
  deleteCoverLetter,
  deleteCv,
  duplicateCv,
  getConversation,
  getCoverLetter,
  getCv,
  getUserByEmail,
  getUserSettings,
  listActivity,
  listAnalysisReports,
  listConversations,
  listCoverLetters,
  listCvs,
  listMessages,
  logActivity,
  newId,
  purgeUserData,
  renameCv,
  saveAnalysisReport,
  saveCoverLetter,
  saveCv,
  updateConversationCv,
  updateUserSettings,
} from './server/db.ts';
import {
  hashPassword,
  requireAuth,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { extractTextFromUpload } from './server/extract.ts';
import {
  analyzeCvText,
  checkAtsCompatibility,
  generateCoverLetter,
  improveCvText,
  sendChatAssistantMessage,
  suggestRelevantSkills,
} from './server/ai.ts';
import { cvDataToPlainText, generateCoverLetterPdfBuffer, generateCvPdfBuffer } from './server/pdf.ts';

const PORT = Number(process.env.APP_PORT || 3000);
const app = express();

app.use(express.json({ limit: '3mb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function sanitizeFilename(name: string): string {
  return (name || 'document').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 64);
}

// Health check
app.get('/api/health', (_req, res) => {
  const hasAiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
  res.json({
    ok: true,
    aiConfigured: hasAiKey,
    aiProvider: process.env.AI_PROVIDER || 'gemini',
    database: 'sqlite',
  });
});

// Authentication routes
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body as { name?: string; email?: string; password?: string };
  if (!name || !name.trim() || !email || !email.includes('@') || !password || password.length < 8) {
    res.status(400).json({ error: 'Please provide your name, a valid email, and a password of at least 8 characters.' });
    return;
  }
  const existing = getUserByEmail(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const user = createUser({
    id: newId('usr'),
    email,
    name,
    passwordHash: hashPassword(password),
    isGuest: false,
  });
  logActivity(user.id, 'account', 'Created account');
  const token = signSessionToken(user.id);
  res.status(201).json({ user, token, settings: getUserSettings(user.id) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const user = getUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const token = signSessionToken(user.id);
  res.json({
    user: { id: user.id, email: user.email, name: user.name, isGuest: user.isGuest, createdAt: user.createdAt },
    token,
    settings: getUserSettings(user.id),
  });
});

app.post('/api/auth/guest', (_req, res) => {
  const guestId = newId('usr');
  const randomSecret = newId('pwd') + newId('sec');
  const user = createUser({
    id: guestId,
    email: `${guestId}@workspace.local`,
    name: 'Guest Career Workspace',
    passwordHash: hashPassword(randomSecret),
    isGuest: true,
  });
  logActivity(user.id, 'workspace', 'Started workspace session');
  const token = signSessionToken(user.id);
  res.status(201).json({ user, token, settings: getUserSettings(user.id) });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({
    user: req.user,
    settings: getUserSettings(req.user!.id),
  });
});

// Dashboard summary
app.get('/api/dashboard', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const cvs = listCvs(userId);
  const coverLetters = listCoverLetters(userId);
  const reports = listAnalysisReports(userId);
  const activity = listActivity(userId);
  const avgCompletion =
    cvs.length > 0 ? Math.round(cvs.reduce((acc, c) => acc + c.completionScore, 0) / cvs.length) : 0;

  res.json({
    counts: {
      cvs: cvs.length,
      coverLetters: coverLetters.length,
      analyses: reports.length,
      avgCompletion,
    },
    recentCvs: cvs.slice(0, 5),
    recentCoverLetters: coverLetters.slice(0, 4),
    recentReports: reports.slice(0, 4),
    activity,
  });
});

// Settings
app.get('/api/settings', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ settings: getUserSettings(req.user!.id) });
});

app.put('/api/settings', requireAuth, (req: AuthenticatedRequest, res) => {
  const { settings, name } = req.body as { settings: ReturnType<typeof getUserSettings>; name?: string };
  if (!settings) {
    res.status(400).json({ error: 'Settings payload is required.' });
    return;
  }
  const updated = updateUserSettings(req.user!.id, settings, name);
  logActivity(req.user!.id, 'settings', 'Updated workspace preferences');
  res.json({ settings: updated });
});

app.delete('/api/account/data', requireAuth, (req: AuthenticatedRequest, res) => {
  const deleteAccount = Boolean((req.body as { deleteAccount?: boolean })?.deleteAccount);
  purgeUserData(req.user!.id, deleteAccount);
  if (!deleteAccount) {
    logActivity(req.user!.id, 'privacy', 'Cleared all saved documents and reports');
  }
  res.json({ ok: true, accountDeleted: deleteAccount });
});

// CV CRUD & PDF
app.get('/api/cvs', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ cvs: listCvs(req.user!.id) });
});

app.get('/api/cvs/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const cv = getCv(req.user!.id, String(req.params.id));
  if (!cv) {
    res.status(404).json({ error: 'CV not found.' });
    return;
  }
  res.json({ cv });
});

app.post('/api/cvs', requireAuth, (req: AuthenticatedRequest, res) => {
  const payload = req.body;
  if (!payload || !payload.data) {
    res.status(400).json({ error: 'CV data payload is required.' });
    return;
  }
  const saved = saveCv(req.user!.id, payload);
  logActivity(req.user!.id, 'cv', `${payload.id ? 'Updated' : 'Created'} CV "${saved.title}"`);
  res.json({ cv: saved });
});

app.patch('/api/cvs/:id/rename', requireAuth, (req: AuthenticatedRequest, res) => {
  const { title } = req.body as { title?: string };
  if (!title || !title.trim()) {
    res.status(400).json({ error: 'A new document title is required.' });
    return;
  }
  const updated = renameCv(req.user!.id, String(req.params.id), title);
  if (!updated) {
    res.status(404).json({ error: 'CV not found.' });
    return;
  }
  res.json({ cv: updated });
});

app.post('/api/cvs/:id/duplicate', requireAuth, (req: AuthenticatedRequest, res) => {
  const copy = duplicateCv(req.user!.id, String(req.params.id));
  if (!copy) {
    res.status(404).json({ error: 'CV not found.' });
    return;
  }
  logActivity(req.user!.id, 'cv', `Duplicated CV "${copy.title}"`);
  res.status(201).json({ cv: copy });
});

app.delete('/api/cvs/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const ok = deleteCv(req.user!.id, String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: 'CV not found.' });
    return;
  }
  logActivity(req.user!.id, 'cv', 'Deleted a CV document');
  res.json({ ok: true });
});

app.get('/api/cvs/:id/pdf', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const cv = getCv(req.user!.id, String(req.params.id));
    if (!cv) {
      res.status(404).json({ error: 'CV not found.' });
      return;
    }
    const pdfBuffer = await generateCvPdfBuffer(cv);
    const filename = `${sanitizeFilename(cv.title || 'CV')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'PDF generation failed.' });
  }
});

// Cover Letters CRUD & PDF
app.get('/api/cover-letters', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ coverLetters: listCoverLetters(req.user!.id) });
});

app.post('/api/cover-letters', requireAuth, (req: AuthenticatedRequest, res) => {
  const payload = req.body;
  if (!payload || !payload.content) {
    res.status(400).json({ error: 'Cover letter content is required.' });
    return;
  }
  const saved = saveCoverLetter(req.user!.id, payload);
  logActivity(req.user!.id, 'cover_letter', `Saved cover letter "${saved.title}"`);
  res.json({ coverLetter: saved });
});

app.delete('/api/cover-letters/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const ok = deleteCoverLetter(req.user!.id, String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: 'Cover letter not found.' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/cover-letters/:id/pdf', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const letter = getCoverLetter(req.user!.id, String(req.params.id));
    if (!letter) {
      res.status(404).json({ error: 'Cover letter not found.' });
      return;
    }
    const pdfBuffer = await generateCoverLetterPdfBuffer(letter);
    const filename = `${sanitizeFilename(letter.title || 'Cover_Letter')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'PDF generation failed.' });
  }
});

// AI CV Helper Tools
app.post('/api/ai/improve-text', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { mode, text, cvContext, jobDescription, tone } = req.body;
    const improved = await improveCvText({ mode, text, cvContext, jobDescription, tone });
    logActivity(req.user!.id, 'ai_writer', `Used AI writing tool (${mode})`);
    res.json({ text: improved });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'AI processing failed.' });
  }
});

app.post('/api/ai/suggest-skills', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { headline, experienceText, currentSkills, targetRole } = req.body;
    const suggestions = await suggestRelevantSkills({
      headline: headline || '',
      experienceText: experienceText || '',
      currentSkills: Array.isArray(currentSkills) ? currentSkills : [],
      targetRole,
    });
    res.json(suggestions);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Skill suggestion failed.' });
  }
});

app.post('/api/ai/analyze-cv', requireAuth, upload.single('file'), async (req: AuthenticatedRequest, res) => {
  try {
    let cvText = String(req.body?.cvText || '').trim();
    let filename = 'Pasted CV';

    if (req.file) {
      const extracted = await extractTextFromUpload(req.file);
      cvText = extracted.text;
      filename = sanitizeFilename(req.file.originalname);
    } else if (req.body?.cvId) {
      const cv = getCv(req.user!.id, String(req.body.cvId));
      if (!cv) {
        res.status(404).json({ error: 'Selected CV not found.' });
        return;
      }
      cvText = cvDataToPlainText(cv.data);
      filename = cv.title;
    }

    if (cvText.length < 40) {
      res.status(400).json({ error: 'Please upload a PDF/DOCX CV or provide sufficient CV text to analyze.' });
      return;
    }

    const report = await analyzeCvText(cvText);
    const saved = saveAnalysisReport({
      userId: req.user!.id,
      reportType: 'cv_analysis',
      sourceFilename: filename,
      jobTitle: '',
      overallScore: report.overallScore,
      report,
    });
    logActivity(req.user!.id, 'cv_analysis', `Analyzed CV "${filename}" (${report.overallScore}/100)`);
    res.json({ record: saved, extractedPreview: cvText.slice(0, 600) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'CV analysis failed.' });
  }
});

app.post('/api/ai/ats-check', requireAuth, upload.single('file'), async (req: AuthenticatedRequest, res) => {
  try {
    const jobDescription = String(req.body?.jobDescription || '').trim();
    const jobTitle = String(req.body?.jobTitle || '').trim();
    if (jobDescription.length < 30) {
      res.status(400).json({ error: 'Please paste a complete job description (at least 30 characters).' });
      return;
    }

    let cvText = String(req.body?.cvText || '').trim();
    let filename = 'Pasted CV';

    if (req.file) {
      const extracted = await extractTextFromUpload(req.file);
      cvText = extracted.text;
      filename = sanitizeFilename(req.file.originalname);
    } else if (req.body?.cvId) {
      const cv = getCv(req.user!.id, String(req.body.cvId));
      if (!cv) {
        res.status(404).json({ error: 'Selected CV not found.' });
        return;
      }
      cvText = cvDataToPlainText(cv.data);
      filename = cv.title;
    }

    if (cvText.length < 40) {
      res.status(400).json({ error: 'Please select a saved CV or upload a PDF/DOCX file.' });
      return;
    }

    const report = await checkAtsCompatibility(cvText, jobDescription);
    const saved = saveAnalysisReport({
      userId: req.user!.id,
      reportType: 'ats_check',
      sourceFilename: filename,
      jobTitle: jobTitle || 'Target Role',
      overallScore: report.compatibilityScore,
      report,
    });
    logActivity(req.user!.id, 'ats_check', `Ran ATS check for "${jobTitle || filename}" (${report.compatibilityScore}%)`);
    res.json({ record: saved });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'ATS compatibility check failed.' });
  }
});

app.get('/api/reports', requireAuth, (req: AuthenticatedRequest, res) => {
  const reportType = req.query.type === 'cv_analysis' || req.query.type === 'ats_check' ? req.query.type : undefined;
  res.json({ reports: listAnalysisReports(req.user!.id, reportType) });
});

app.post('/api/ai/cover-letter', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { cvId, cvText, jobTitle, companyName, jobDescription, tone, save } = req.body as {
      cvId?: string;
      cvText?: string;
      jobTitle?: string;
      companyName?: string;
      jobDescription?: string;
      tone?: string;
      save?: boolean;
    };

    if (!jobTitle?.trim() || !companyName?.trim() || !jobDescription?.trim()) {
      res.status(400).json({ error: 'Job title, company name, and job description are required.' });
      return;
    }

    let sourceText = (cvText || '').trim();
    let candidateName = req.user!.name;
    if (cvId) {
      const cv = getCv(req.user!.id, cvId);
      if (cv) {
        sourceText = cvDataToPlainText(cv.data);
        candidateName = cv.data.personal.fullName || candidateName;
      }
    }

    if (sourceText.length < 30) {
      res.status(400).json({ error: 'Please select a saved CV or provide your background details.' });
      return;
    }

    const content = await generateCoverLetter({
      cvSummaryText: sourceText,
      jobTitle: jobTitle.trim(),
      companyName: companyName.trim(),
      jobDescription: jobDescription.trim(),
      tone: tone || 'professional',
      candidateName,
    });

    let savedLetter = null;
    if (save !== false) {
      savedLetter = saveCoverLetter(req.user!.id, {
        cvId: cvId || null,
        title: `${jobTitle.trim()} — ${companyName.trim()}`,
        jobTitle: jobTitle.trim(),
        companyName: companyName.trim(),
        tone: tone || 'professional',
        jobDescription: jobDescription.trim(),
        content,
      });
    }

    logActivity(req.user!.id, 'cover_letter', `Generated cover letter for ${jobTitle.trim()} at ${companyName.trim()}`);
    res.json({ content, coverLetter: savedLetter });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Cover letter generation failed.' });
  }
});

// AI Chat Assistant
app.get('/api/chat/conversations', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ conversations: listConversations(req.user!.id) });
});

app.post('/api/chat/conversations', requireAuth, (req: AuthenticatedRequest, res) => {
  const { title, attachedCvId } = req.body as { title?: string; attachedCvId?: string | null };
  const conv = createConversation(req.user!.id, title || 'New CV Consultation', attachedCvId || null);
  res.status(201).json({ conversation: conv, messages: [] });
});

app.get('/api/chat/conversations/:id/messages', requireAuth, (req: AuthenticatedRequest, res) => {
  const conv = getConversation(req.user!.id, String(req.params.id));
  if (!conv) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  res.json({ conversation: conv, messages: listMessages(conv.id) });
});

app.patch('/api/chat/conversations/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const conv = getConversation(req.user!.id, String(req.params.id));
  if (!conv) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  const { attachedCvId, title } = req.body as { attachedCvId?: string | null; title?: string };
  updateConversationCv(req.user!.id, conv.id, attachedCvId ?? null, title);
  res.json({ conversation: getConversation(req.user!.id, conv.id) });
});

app.delete('/api/chat/conversations/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const ok = deleteConversation(req.user!.id, String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/chat/conversations/:id/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const conv = getConversation(req.user!.id, String(req.params.id));
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    const { message, attachedCvId } = req.body as { message?: string; attachedCvId?: string | null };
    if (!message || !message.trim()) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const effectiveCvId = attachedCvId !== undefined ? attachedCvId : conv.attachedCvId;
    if (attachedCvId !== undefined && attachedCvId !== conv.attachedCvId) {
      updateConversationCv(req.user!.id, conv.id, attachedCvId);
    }

    let attachedCvText: string | undefined;
    if (effectiveCvId) {
      const cv = getCv(req.user!.id, effectiveCvId);
      if (cv) attachedCvText = cvDataToPlainText(cv.data);
    }

    const existingHistory = listMessages(conv.id);
    const userMsg = addMessage(conv.id, 'user', message.trim());

    if (existingHistory.length === 0 && conv.title === 'New CV Consultation') {
      const autoTitle = message.trim().slice(0, 44) + (message.trim().length > 44 ? '…' : '');
      updateConversationCv(req.user!.id, conv.id, effectiveCvId ?? null, autoTitle);
    }

    const reply = await sendChatAssistantMessage({
      history: existingHistory,
      userMessage: message.trim(),
      attachedCvText,
    });
    const assistantMsg = addMessage(conv.id, 'assistant', reply);
    logActivity(req.user!.id, 'chat', 'Chatted with AI CV Assistant');

    res.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      conversation: getConversation(req.user!.id, conv.id),
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'AI assistant error.' });
  }
});

// Start Vite middleware (dev) or static dist serving (prod)
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI CV Helper server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
