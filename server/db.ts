import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  ActivityLog,
  ChatConversation,
  ChatMessage,
  CoverLetter,
  CvData,
  CvDocument,
  CvFontFamily,
  CvFontSize,
  CvLayoutMode,
  CvSectionKey,
  SavedAnalysisRecord,
  TemplateId,
  UserProfile,
  UserSettings,
} from '../src/types/cv.ts';

const dataDir = path.resolve(process.cwd(), 'data');
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = path.join(dataDir, 'aicvhelper.db');

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

const schemaPath = path.resolve(process.cwd(), 'db', 'schema.sql');
const schemaSql = fs.readFileSync(schemaPath, 'utf8');
db.exec(schemaSql);

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(prefix = ''): string {
  return prefix ? `${prefix}_${crypto.randomUUID()}` : crypto.randomUUID();
}

export function calculateCompletionScore(data: CvData): number {
  let score = 0;
  if (data.personal.fullName.trim()) score += 10;
  if (data.personal.email.trim()) score += 8;
  if (data.personal.phone.trim()) score += 5;
  if (data.personal.location.trim()) score += 5;
  if (data.personal.headline.trim()) score += 7;
  if (data.summary.trim().length >= 40) score += 15;
  if (data.experience.some((e) => e.jobTitle.trim() && e.company.trim())) score += 20;
  if (data.education.some((e) => e.institution.trim() && e.degree.trim())) score += 12;
  if (
    data.skills.technical.length > 0 ||
    data.skills.soft.length > 0 ||
    data.skills.languages.length > 0
  ) {
    score += 10;
  }
  if (data.projects.some((p) => p.name.trim())) score += 5;
  if (
    data.additional.volunteer.length > 0 ||
    data.additional.awards.length > 0 ||
    data.additional.courses.length > 0 ||
    data.additional.interests.length > 0
  ) {
    score += 3;
  }
  return Math.min(100, score);
}

export function getUserByEmail(email: string): {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  isGuest: boolean;
  createdAt: string;
} | null {
  const row = db
    .prepare('SELECT id, email, name, password_hash, is_guest, created_at FROM users WHERE lower(email) = lower(?)')
    .get(email.trim()) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    passwordHash: String(row.password_hash),
    isGuest: Number(row.is_guest) === 1,
    createdAt: String(row.created_at),
  };
}

export function getUserById(id: string): UserProfile | null {
  const row = db
    .prepare('SELECT id, email, name, is_guest, created_at FROM users WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    isGuest: Number(row.is_guest) === 1,
    createdAt: String(row.created_at),
  };
}

export function createUser(params: {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  isGuest?: boolean;
}): UserProfile {
  const createdAt = nowIso();
  db.prepare(
    'INSERT INTO users (id, email, name, password_hash, is_guest, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(params.id, params.email.trim().toLowerCase(), params.name.trim(), params.passwordHash, params.isGuest ? 1 : 0, createdAt);

  db.prepare(
    `INSERT INTO user_settings (user_id, default_template, default_accent, default_font, default_font_size, target_role, ai_tone, updated_at)
     VALUES (?, 'modern-professional', '#6366F1', 'sans', 'md', '', 'professional', ?)`,
  ).run(params.id, createdAt);

  return {
    id: params.id,
    email: params.email.trim().toLowerCase(),
    name: params.name.trim(),
    isGuest: Boolean(params.isGuest),
    createdAt,
  };
}

export function getUserSettings(userId: string): UserSettings {
  const row = db
    .prepare(
      'SELECT default_template, default_accent, default_font, default_font_size, target_role, ai_tone FROM user_settings WHERE user_id = ?',
    )
    .get(userId) as Record<string, unknown> | undefined;
  if (!row) {
    return {
      defaultTemplate: 'modern-professional',
      defaultAccent: '#6366F1',
      defaultFont: 'sans',
      defaultFontSize: 'md',
      targetRole: '',
      aiTone: 'professional',
    };
  }
  return {
    defaultTemplate: String(row.default_template) as TemplateId,
    defaultAccent: String(row.default_accent),
    defaultFont: String(row.default_font) as CvFontFamily,
    defaultFontSize: String(row.default_font_size) as CvFontSize,
    targetRole: String(row.target_role),
    aiTone: String(row.ai_tone),
  };
}

export function updateUserSettings(userId: string, settings: UserSettings, name?: string): UserSettings {
  const updatedAt = nowIso();
  db.prepare(
    `INSERT INTO user_settings (user_id, default_template, default_accent, default_font, default_font_size, target_role, ai_tone, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       default_template = excluded.default_template,
       default_accent = excluded.default_accent,
       default_font = excluded.default_font,
       default_font_size = excluded.default_font_size,
       target_role = excluded.target_role,
       ai_tone = excluded.ai_tone,
       updated_at = excluded.updated_at`,
  ).run(
    userId,
    settings.defaultTemplate,
    settings.defaultAccent,
    settings.defaultFont,
    settings.defaultFontSize,
    settings.targetRole,
    settings.aiTone,
    updatedAt,
  );
  if (name && name.trim()) {
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name.trim(), userId);
  }
  return settings;
}

function rowToCv(row: Record<string, unknown>): CvDocument {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    templateId: String(row.template_id) as TemplateId,
    accentColor: String(row.accent_color),
    fontFamily: String(row.font_family) as CvFontFamily,
    fontSize: String(row.font_size) as CvFontSize,
    layoutMode: String(row.layout_mode) as CvLayoutMode,
    sectionOrder: JSON.parse(String(row.section_order_json)) as CvSectionKey[],
    data: JSON.parse(String(row.data_json)) as CvData,
    completionScore: Number(row.completion_score),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function syncCvSections(cvId: string, sectionOrder: CvSectionKey[], data: CvData, timestamp: string): void {
  db.prepare('DELETE FROM cv_sections WHERE cv_id = ?').run(cvId);
  const insert = db.prepare(
    'INSERT INTO cv_sections (id, cv_id, section_type, sort_order, content_json, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const sectionMap: Record<CvSectionKey, unknown> = {
    summary: data.summary,
    experience: data.experience,
    education: data.education,
    skills: data.skills,
    projects: data.projects,
    additional: data.additional,
  };
  insert.run(newId('sec'), cvId, 'personal', 0, JSON.stringify(data.personal), timestamp);
  sectionOrder.forEach((key, idx) => {
    insert.run(newId('sec'), cvId, key, idx + 1, JSON.stringify(sectionMap[key] ?? null), timestamp);
  });
}

export function listCvs(userId: string): CvDocument[] {
  const rows = db
    .prepare('SELECT * FROM cv_documents WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId) as Record<string, unknown>[];
  return rows.map(rowToCv);
}

export function getCv(userId: string, cvId: string): CvDocument | null {
  const row = db
    .prepare('SELECT * FROM cv_documents WHERE id = ? AND user_id = ?')
    .get(cvId, userId) as Record<string, unknown> | undefined;
  return row ? rowToCv(row) : null;
}

export function saveCv(
  userId: string,
  payload: Omit<CvDocument, 'id' | 'userId' | 'completionScore' | 'createdAt' | 'updatedAt'> & { id?: string },
): CvDocument {
  const timestamp = nowIso();
  const completionScore = calculateCompletionScore(payload.data);
  const existing = payload.id ? getCv(userId, payload.id) : null;

  if (existing) {
    db.prepare(
      `UPDATE cv_documents SET
         title = ?, template_id = ?, accent_color = ?, font_family = ?, font_size = ?,
         layout_mode = ?, section_order_json = ?, data_json = ?, completion_score = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
    ).run(
      payload.title.trim() || 'Untitled CV',
      payload.templateId,
      payload.accentColor,
      payload.fontFamily,
      payload.fontSize,
      payload.layoutMode,
      JSON.stringify(payload.sectionOrder),
      JSON.stringify(payload.data),
      completionScore,
      timestamp,
      existing.id,
      userId,
    );
    syncCvSections(existing.id, payload.sectionOrder, payload.data, timestamp);
    return getCv(userId, existing.id)!;
  }

  const id = newId('cv');
  db.prepare(
    `INSERT INTO cv_documents (
       id, user_id, title, template_id, accent_color, font_family, font_size,
       layout_mode, section_order_json, data_json, completion_score, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    userId,
    payload.title.trim() || 'Untitled CV',
    payload.templateId,
    payload.accentColor,
    payload.fontFamily,
    payload.fontSize,
    payload.layoutMode,
    JSON.stringify(payload.sectionOrder),
    JSON.stringify(payload.data),
    completionScore,
    timestamp,
    timestamp,
  );
  syncCvSections(id, payload.sectionOrder, payload.data, timestamp);
  return getCv(userId, id)!;
}

export function renameCv(userId: string, cvId: string, title: string): CvDocument | null {
  const existing = getCv(userId, cvId);
  if (!existing) return null;
  const timestamp = nowIso();
  db.prepare('UPDATE cv_documents SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
    title.trim() || existing.title,
    timestamp,
    cvId,
    userId,
  );
  return getCv(userId, cvId);
}

export function duplicateCv(userId: string, cvId: string): CvDocument | null {
  const existing = getCv(userId, cvId);
  if (!existing) return null;
  return saveCv(userId, {
    title: `${existing.title} (Copy)`,
    templateId: existing.templateId,
    accentColor: existing.accentColor,
    fontFamily: existing.fontFamily,
    fontSize: existing.fontSize,
    layoutMode: existing.layoutMode,
    sectionOrder: existing.sectionOrder,
    data: existing.data,
  });
}

export function deleteCv(userId: string, cvId: string): boolean {
  const result = db.prepare('DELETE FROM cv_documents WHERE id = ? AND user_id = ?').run(cvId, userId);
  return Number(result.changes) > 0;
}

function rowToCoverLetter(row: Record<string, unknown>): CoverLetter {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    cvId: row.cv_id ? String(row.cv_id) : null,
    title: String(row.title),
    jobTitle: String(row.job_title),
    companyName: String(row.company_name),
    tone: String(row.tone),
    jobDescription: String(row.job_description),
    content: String(row.content),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function listCoverLetters(userId: string): CoverLetter[] {
  const rows = db
    .prepare('SELECT * FROM cover_letters WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId) as Record<string, unknown>[];
  return rows.map(rowToCoverLetter);
}

export function getCoverLetter(userId: string, id: string): CoverLetter | null {
  const row = db
    .prepare('SELECT * FROM cover_letters WHERE id = ? AND user_id = ?')
    .get(id, userId) as Record<string, unknown> | undefined;
  return row ? rowToCoverLetter(row) : null;
}

export function saveCoverLetter(
  userId: string,
  payload: Omit<CoverLetter, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string },
): CoverLetter {
  const timestamp = nowIso();
  const existing = payload.id ? getCoverLetter(userId, payload.id) : null;
  if (existing) {
    db.prepare(
      `UPDATE cover_letters SET
         cv_id = ?, title = ?, job_title = ?, company_name = ?, tone = ?,
         job_description = ?, content = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
    ).run(
      payload.cvId,
      payload.title.trim() || 'Cover Letter',
      payload.jobTitle,
      payload.companyName,
      payload.tone,
      payload.jobDescription,
      payload.content,
      timestamp,
      existing.id,
      userId,
    );
    return getCoverLetter(userId, existing.id)!;
  }

  const id = newId('cl');
  db.prepare(
    `INSERT INTO cover_letters (
       id, user_id, cv_id, title, job_title, company_name, tone,
       job_description, content, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    userId,
    payload.cvId,
    payload.title.trim() || `${payload.jobTitle} — ${payload.companyName}`,
    payload.jobTitle,
    payload.companyName,
    payload.tone,
    payload.jobDescription,
    payload.content,
    timestamp,
    timestamp,
  );
  return getCoverLetter(userId, id)!;
}

export function deleteCoverLetter(userId: string, id: string): boolean {
  const result = db.prepare('DELETE FROM cover_letters WHERE id = ? AND user_id = ?').run(id, userId);
  return Number(result.changes) > 0;
}

export function saveAnalysisReport(params: {
  userId: string;
  reportType: 'cv_analysis' | 'ats_check';
  sourceFilename: string;
  jobTitle: string;
  overallScore: number;
  report: unknown;
}): SavedAnalysisRecord {
  const id = newId('rep');
  const createdAt = nowIso();
  db.prepare(
    `INSERT INTO cv_analysis_reports (
       id, user_id, report_type, source_filename, job_title, overall_score, report_json, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    params.userId,
    params.reportType,
    params.sourceFilename,
    params.jobTitle,
    params.overallScore,
    JSON.stringify(params.report),
    createdAt,
  );
  return {
    id,
    reportType: params.reportType,
    sourceFilename: params.sourceFilename,
    jobTitle: params.jobTitle,
    overallScore: params.overallScore,
    report: params.report as SavedAnalysisRecord['report'],
    createdAt,
  };
}

export function listAnalysisReports(userId: string, reportType?: 'cv_analysis' | 'ats_check'): SavedAnalysisRecord[] {
  const rows = reportType
    ? (db
        .prepare('SELECT * FROM cv_analysis_reports WHERE user_id = ? AND report_type = ? ORDER BY created_at DESC LIMIT 20')
        .all(userId, reportType) as Record<string, unknown>[])
    : (db
        .prepare('SELECT * FROM cv_analysis_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
        .all(userId) as Record<string, unknown>[]);
  return rows.map((r) => ({
    id: String(r.id),
    reportType: String(r.report_type) as 'cv_analysis' | 'ats_check',
    sourceFilename: String(r.source_filename),
    jobTitle: String(r.job_title),
    overallScore: Number(r.overall_score),
    report: JSON.parse(String(r.report_json)),
    createdAt: String(r.created_at),
  }));
}

export function listConversations(userId: string): ChatConversation[] {
  const rows = db
    .prepare('SELECT * FROM chat_conversations WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    attachedCvId: r.attached_cv_id ? String(r.attached_cv_id) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function createConversation(userId: string, title: string, attachedCvId: string | null): ChatConversation {
  const id = newId('chat');
  const timestamp = nowIso();
  db.prepare(
    'INSERT INTO chat_conversations (id, user_id, title, attached_cv_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(id, userId, title.trim() || 'New Conversation', attachedCvId, timestamp, timestamp);
  return { id, title: title.trim() || 'New Conversation', attachedCvId, createdAt: timestamp, updatedAt: timestamp };
}

export function getConversation(userId: string, conversationId: string): ChatConversation | null {
  const row = db
    .prepare('SELECT * FROM chat_conversations WHERE id = ? AND user_id = ?')
    .get(conversationId, userId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    title: String(row.title),
    attachedCvId: row.attached_cv_id ? String(row.attached_cv_id) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function updateConversationCv(userId: string, conversationId: string, attachedCvId: string | null, title?: string): void {
  const timestamp = nowIso();
  if (title) {
    db.prepare('UPDATE chat_conversations SET attached_cv_id = ?, title = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
      attachedCvId,
      title,
      timestamp,
      conversationId,
      userId,
    );
  } else {
    db.prepare('UPDATE chat_conversations SET attached_cv_id = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
      attachedCvId,
      timestamp,
      conversationId,
      userId,
    );
  }
}

export function deleteConversation(userId: string, conversationId: string): boolean {
  const res = db.prepare('DELETE FROM chat_conversations WHERE id = ? AND user_id = ?').run(conversationId, userId);
  return Number(res.changes) > 0;
}

export function listMessages(conversationId: string): ChatMessage[] {
  const rows = db
    .prepare('SELECT * FROM chat_messages WHERE conversation_id = ? ORDER BY created_at ASC')
    .all(conversationId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    conversationId: String(r.conversation_id),
    role: String(r.role) as 'user' | 'assistant',
    content: String(r.content),
    createdAt: String(r.created_at),
  }));
}

export function addMessage(conversationId: string, role: 'user' | 'assistant', content: string): ChatMessage {
  const id = newId('msg');
  const createdAt = nowIso();
  db.prepare('INSERT INTO chat_messages (id, conversation_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)').run(
    id,
    conversationId,
    role,
    content,
    createdAt,
  );
  db.prepare('UPDATE chat_conversations SET updated_at = ? WHERE id = ?').run(createdAt, conversationId);
  return { id, conversationId, role, content, createdAt };
}

export function logActivity(userId: string, actionType: string, summary: string): void {
  db.prepare('INSERT INTO activity_logs (id, user_id, action_type, summary, created_at) VALUES (?, ?, ?, ?, ?)').run(
    newId('act'),
    userId,
    actionType,
    summary,
    nowIso(),
  );
}

export function listActivity(userId: string): ActivityLog[] {
  const rows = db
    .prepare('SELECT id, action_type, summary, created_at FROM activity_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 12')
    .all(userId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    actionType: String(r.action_type),
    summary: String(r.summary),
    createdAt: String(r.created_at),
  }));
}

export function purgeUserData(userId: string, deleteAccount: boolean): void {
  db.prepare('DELETE FROM cv_documents WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM cover_letters WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM cv_analysis_reports WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM chat_conversations WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM activity_logs WHERE user_id = ?').run(userId);
  if (deleteAccount) {
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  }
}
