import { GoogleGenAI, Type } from '@google/genai';
import type { AtsReport, ChatMessage, CvAnalysisReport, CvData } from '../src/types/cv.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'AI provider key is not configured. Set GEMINI_API_KEY in Settings > Secrets to enable AI features.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getModelName(): string {
  const configured = (process.env.AI_MODEL || '').trim();
  const allowed = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite', 'gemini-4-neon', 'gemini-4-argon']);
  return allowed.has(configured) ? configured : 'gemini-4-hydrogen';
}

function formatAiError(err: unknown): Error {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return new Error('AI API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.');
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return new Error('AI rate limit reached. Please wait a moment and try again.');
  }
  return err instanceof Error ? err : new Error(msg);
}

const TRUTHFUL_SYSTEM_RULE =
  'You are an expert career coach and CV editor for AI CV Helper. ' +
  'STRICT TRUTHFULNESS RULE: Never invent, fabricate, or assume qualifications, degrees, companies, job titles, dates, metrics, or skills that the user has not provided. ' +
  'Only refine wording, grammar, clarity, structure, and professional framing based strictly on facts supplied by the user.';

export async function improveCvText(params: {
  mode: 'generate-summary' | 'improve-summary' | 'rewrite-bullets' | 'fix-grammar' | 'adapt-job';
  text: string;
  cvContext?: Partial<CvData>;
  jobDescription?: string;
  tone?: string;
}): Promise<string> {
  const ai = getAiClient();
  const model = getModelName();

  const contextBlock = params.cvContext
    ? `User Supplied Profile Facts:\n${JSON.stringify({
        headline: params.cvContext.personal?.headline,
        experience: params.cvContext.experience,
        education: params.cvContext.education,
        skills: params.cvContext.skills,
        projects: params.cvContext.projects,
      })}`
    : '';

  const jobBlock = params.jobDescription?.trim()
    ? `\nTarget Job Description (adapt phrasing truthfully without inventing experience):\n${params.jobDescription.trim().slice(0, 4000)}`
    : '';

  let instruction = '';
  switch (params.mode) {
    case 'generate-summary':
      instruction =
        'Write a concise, high-impact 3–4 sentence professional CV summary strictly grounded in the supplied profile facts. Output plain text only (no markdown headings).';
      break;
    case 'improve-summary':
      instruction =
        'Improve the clarity, flow, and impact of this professional summary without inventing any new claims or metrics. Output plain text only.';
      break;
    case 'rewrite-bullets':
      instruction =
        'Rewrite these work responsibilities/achievements as crisp, action-verb-led bullet points (one bullet per line starting with "• ") strictly faithful to the provided facts. Do not invent numbers.';
      break;
    case 'fix-grammar':
      instruction =
        'Fix spelling, grammar, punctuation, and phrasing issues while keeping the exact meaning and facts intact. Output only the corrected text.';
      break;
    case 'adapt-job':
      instruction =
        'Adapt the wording of the user text so relevant truthful experience aligns naturally with the target job description. Never fabricate skills or experience.';
      break;
  }

  try {
    const response = await ai.models.generateContent({
      model,
      contents: `${instruction}\nTone: ${params.tone || 'professional'}\n\n${contextBlock}${jobBlock}\n\nText to process:\n${params.text || '(No draft text provided — generate from Profile Facts)'}`,
      config: {
        systemInstruction: TRUTHFUL_SYSTEM_RULE,
      },
    });
    const out = (response.text || '').trim();
    if (!out) throw new Error('AI returned an empty response.');
    return out;
  } catch (err) {
    throw formatAiError(err);
  }
}

export async function suggestRelevantSkills(params: {
  headline: string;
  experienceText: string;
  currentSkills: string[];
  targetRole?: string;
}): Promise<{ technical: string[]; soft: string[]; note: string }> {
  const ai = getAiClient();
  try {
    const response = await ai.models.generateContent({
      model: getModelName(),
      contents:
        `Based ONLY on the user's stated role, experience, and target role, suggest relevant technical and soft skills they may want to confirm and include if they genuinely possess them.\n` +
        `Headline: ${params.headline}\nTarget Role: ${params.targetRole || 'Not specified'}\n` +
        `Existing Skills: ${params.currentSkills.join(', ')}\n` +
        `Experience Summary:\n${params.experienceText.slice(0, 3500)}`,
      config: {
        systemInstruction: TRUTHFUL_SYSTEM_RULE,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            technical: { type: Type.ARRAY, items: { type: Type.STRING } },
            soft: { type: Type.ARRAY, items: { type: Type.STRING } },
            note: { type: Type.STRING },
          },
          required: ['technical', 'soft', 'note'],
        },
      },
    });
    return JSON.parse((response.text || '{}').trim());
  } catch (err) {
    throw formatAiError(err);
  }
}

export async function analyzeCvText(cvText: string): Promise<CvAnalysisReport> {
  const ai = getAiClient();
  try {
    const response = await ai.models.generateContent({
      model: getModelName(),
      contents:
        `Perform a comprehensive, honest CV quality review of the following resume text. ` +
        `Evaluate summary, experience, skills, education, formatting/organization, grammar/spelling, missing sections, strengths, areas to improve, and concrete actionable recommendations. ` +
        `Never advise inventing false experience.\n\nCV TEXT:\n${cvText.slice(0, 16000)}`,
      config: {
        systemInstruction: TRUTHFUL_SYSTEM_RULE,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallScore: { type: Type.INTEGER, description: 'Estimated CV quality score from 0 to 100' },
            summaryFeedback: { type: Type.STRING },
            experienceFeedback: { type: Type.STRING },
            skillsFeedback: { type: Type.STRING },
            educationFeedback: { type: Type.STRING },
            formattingFeedback: { type: Type.STRING },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            areasToImprove: { type: Type.ARRAY, items: { type: Type.STRING } },
            grammarIssues: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingSections: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
            disclaimer: { type: Type.STRING },
          },
          required: [
            'overallScore',
            'summaryFeedback',
            'experienceFeedback',
            'skillsFeedback',
            'educationFeedback',
            'formattingFeedback',
            'strengths',
            'areasToImprove',
            'grammarIssues',
            'missingSections',
            'recommendations',
            'disclaimer',
          ],
        },
      },
    });
    const parsed = JSON.parse((response.text || '{}').trim()) as CvAnalysisReport;
    parsed.overallScore = Math.max(0, Math.min(100, Number(parsed.overallScore) || 0));
    parsed.disclaimer =
      'AI scores are estimates for guidance only and do not guarantee interviews or employment.';
    return parsed;
  } catch (err) {
    throw formatAiError(err);
  }
}

export async function checkAtsCompatibility(cvText: string, jobDescription: string): Promise<AtsReport> {
  const ai = getAiClient();
  try {
    const response = await ai.models.generateContent({
      model: getModelName(),
      contents:
        `Evaluate ATS (Applicant Tracking System) alignment between this CV and the provided Job Description. ` +
        `Identify matched keywords present in the CV, missing relevant keywords from the job description (only highlight gaps honestly — NEVER tell the user to add skills or experience they do not possess), ` +
        `job title relevance, experience relevance, section structure, readability, formatting risks, and recommended truthful edits.\n\n` +
        `JOB DESCRIPTION:\n${jobDescription.slice(0, 8000)}\n\nCV TEXT:\n${cvText.slice(0, 14000)}`,
      config: {
        systemInstruction: TRUTHFUL_SYSTEM_RULE,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            compatibilityScore: { type: Type.INTEGER, description: 'Estimated ATS keyword & role match score 0-100' },
            matchedKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingRelevantKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            jobTitleRelevance: { type: Type.STRING },
            experienceRelevance: { type: Type.STRING },
            sectionStructure: { type: Type.STRING },
            readability: { type: Type.STRING },
            formattingRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedEdits: { type: Type.ARRAY, items: { type: Type.STRING } },
            disclaimer: { type: Type.STRING },
          },
          required: [
            'compatibilityScore',
            'matchedKeywords',
            'missingRelevantKeywords',
            'jobTitleRelevance',
            'experienceRelevance',
            'sectionStructure',
            'readability',
            'formattingRisks',
            'recommendedEdits',
            'disclaimer',
          ],
        },
      },
    });
    const parsed = JSON.parse((response.text || '{}').trim()) as AtsReport;
    parsed.compatibilityScore = Math.max(0, Math.min(100, Number(parsed.compatibilityScore) || 0));
    parsed.disclaimer =
      'Estimated compatibility scores are informational only and do not guarantee passing any employer ATS system. Only include skills and experience you genuinely possess.';
    return parsed;
  } catch (err) {
    throw formatAiError(err);
  }
}

export async function generateCoverLetter(params: {
  cvSummaryText: string;
  jobTitle: string;
  companyName: string;
  jobDescription: string;
  tone: string;
  candidateName?: string;
}): Promise<string> {
  const ai = getAiClient();
  try {
    const response = await ai.models.generateContent({
      model: getModelName(),
      contents:
        `Write a tailored, ready-to-send professional cover letter with a personalized opening, relevant experience highlights strictly from the candidate's actual CV, and a clear conclusion.\n` +
        `Candidate Name: ${params.candidateName || 'Candidate'}\n` +
        `Target Role: ${params.jobTitle}\n` +
        `Company Name: ${params.companyName}\n` +
        `Preferred Tone: ${params.tone || 'professional'}\n\n` +
        `JOB DESCRIPTION:\n${params.jobDescription.slice(0, 6000)}\n\n` +
        `CANDIDATE CV FACTS:\n${params.cvSummaryText.slice(0, 10000)}`,
      config: {
        systemInstruction: TRUTHFUL_SYSTEM_RULE,
      },
    });
    const text = (response.text || '').trim();
    if (!text) throw new Error('AI returned an empty cover letter.');
    return text;
  } catch (err) {
    throw formatAiError(err);
  }
}

export async function sendChatAssistantMessage(params: {
  history: ChatMessage[];
  userMessage: string;
  attachedCvText?: string;
}): Promise<string> {
  const ai = getAiClient();
  const model = getModelName();

  const systemInstruction =
    TRUTHFUL_SYSTEM_RULE +
    ' Assist the user with CV writing, bullet improvement, ATS explanation, cover letters, and job application strategy. ' +
    (params.attachedCvText
      ? `\n\nThe user explicitly authorized sharing their CV for context:\n${params.attachedCvText.slice(0, 10000)}`
      : '');

  try {
    const chat = ai.chats.create({
      model,
      config: {
        systemInstruction,
      },
      history: params.history.slice(-16).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
    });
    const response = await chat.sendMessage({ message: params.userMessage });
    const text = (response.text || '').trim();
    if (!text) throw new Error('AI assistant returned an empty response.');
    return text;
  } catch (err) {
    throw formatAiError(err);
  }
}
