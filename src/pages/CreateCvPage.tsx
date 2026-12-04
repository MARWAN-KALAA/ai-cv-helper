import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Download,
  Loader2,
  Plus,
  Printer,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { CvPreview } from '../components/CvPreview';
import { apiRequest, downloadProtectedPdf } from '../lib/api';
import { CV_TEMPLATES, SECTION_LABELS } from '../lib/templates';
import type {
  CvDocument,
  CvFontFamily,
  CvFontSize,
  CvLayoutMode,
  CvSectionKey,
  TemplateId,
} from '../types/cv';

interface CreateCvPageProps {
  cv: CvDocument;
  onChange: (updated: CvDocument) => void;
  onSaved: (saved: CvDocument) => void;
}

const STEPS = [
  '1. Personal Info',
  '2. Summary',
  '3. Experience',
  '4. Education',
  '5. Skills',
  '6. Projects',
  '7. Additional',
  '8. Template & Style',
  '9. Generate & Export',
];

const ACCENT_PRESETS = ['#6366F1', '#8B5CF6', '#0F172A', '#1E40AF', '#0284C7', '#059669', '#B45309'];

function splitCommaList(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const CreateCvPage: React.FC<CreateCvPageProps> = ({ cv, onChange, onSaved }) => {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [aiBusyKey, setAiBusyKey] = useState<string | null>(null);
  const [targetJobDesc, setTargetJobDesc] = useState('');
  const [skillInput, setSkillInput] = useState({ technical: '', soft: '', languages: '', certifications: '' });
  const [suggestedSkills, setSuggestedSkills] = useState<{ technical: string[]; soft: string[]; note: string } | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const updateData = (updater: (prev: CvDocument['data']) => CvDocument['data']) => {
    onChange({
      ...cv,
      data: updater(cv.data),
    });
  };

  const handleSave = async (): Promise<CvDocument | null> => {
    setSaving(true);
    setStatusMessage(null);
    try {
      const payload = {
        id: cv.id && !cv.id.startsWith('draft-') ? cv.id : undefined,
        title: cv.title.trim() || cv.data.personal.fullName || 'Untitled CV',
        templateId: cv.templateId,
        accentColor: cv.accentColor,
        fontFamily: cv.fontFamily,
        fontSize: cv.fontSize,
        layoutMode: cv.layoutMode,
        sectionOrder: cv.sectionOrder,
        data: cv.data,
      };
      const res = await apiRequest<{ cv: CvDocument }>('/api/cvs', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onChange(res.cv);
      onSaved(res.cv);
      setStatusMessage({ type: 'success', text: 'CV saved to your workspace database.' });
      return res.cv;
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save CV.',
      });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    setStatusMessage(null);
    try {
      const saved = await handleSave();
      if (!saved) return;
      await downloadProtectedPdf(`/api/cvs/${saved.id}/pdf`, saved.title || 'AI_CV_Helper_Resume');
      setStatusMessage({ type: 'success', text: 'Selectable-text A4 PDF downloaded.' });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not export PDF.',
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handleAiImprove = async (
    key: string,
    mode: 'generate-summary' | 'improve-summary' | 'rewrite-bullets' | 'fix-grammar' | 'adapt-job',
    text: string,
    onResult: (newText: string) => void,
  ) => {
    setAiBusyKey(key);
    setStatusMessage(null);
    try {
      const res = await apiRequest<{ text: string }>('/api/ai/improve-text', {
        method: 'POST',
        body: JSON.stringify({
          mode,
          text,
          cvContext: cv.data,
          jobDescription: targetJobDesc,
          tone: 'professional',
        }),
      });
      onResult(res.text);
      setStatusMessage({
        type: 'success',
        text: 'AI suggestion applied using only your supplied facts.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'AI assistant error.',
      });
    } finally {
      setAiBusyKey(null);
    }
  };

  const handleSuggestSkills = async () => {
    setAiBusyKey('suggest-skills');
    setStatusMessage(null);
    try {
      const experienceText = cv.data.experience
        .map((e) => `${e.jobTitle} at ${e.company}: ${e.responsibilities} ${e.achievements}`)
        .join('\n');
      const res = await apiRequest<{ technical: string[]; soft: string[]; note: string }>('/api/ai/suggest-skills', {
        method: 'POST',
        body: JSON.stringify({
          headline: cv.data.personal.headline,
          experienceText,
          currentSkills: [...cv.data.skills.technical, ...cv.data.skills.soft],
          targetRole: cv.data.personal.headline,
        }),
      });
      setSuggestedSkills(res);
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not fetch skill suggestions.',
      });
    } finally {
      setAiBusyKey(null);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStatusMessage({ type: 'error', text: 'Please select a valid PNG or JPG photo.' });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setStatusMessage({ type: 'error', text: 'Photo must be smaller than 2 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateData((d) => ({ ...d, personal: { ...d.personal, photoDataUrl: reader.result as string } }));
      }
    };
    reader.readAsDataURL(file);
  };

  const addSkillTag = (category: keyof CvDocument['data']['skills']) => {
    const raw = skillInput[category].trim();
    if (!raw) return;
    const entries = splitCommaList(raw);
    updateData((d) => ({
      ...d,
      skills: {
        ...d.skills,
        [category]: Array.from(new Set([...d.skills[category], ...entries])),
      },
    }));
    setSkillInput((prev) => ({ ...prev, [category]: '' }));
  };

  const removeSkillTag = (category: keyof CvDocument['data']['skills'], index: number) => {
    updateData((d) => ({
      ...d,
      skills: {
        ...d.skills,
        [category]: d.skills[category].filter((_, i) => i !== index),
      },
    }));
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= cv.sectionOrder.length) return;
    const nextOrder = [...cv.sectionOrder];
    [nextOrder[index], nextOrder[target]] = [nextOrder[target], nextOrder[index]];
    onChange({ ...cv, sectionOrder: nextOrder });
  };

  const selectTemplate = (templateId: TemplateId) => {
    const meta = CV_TEMPLATES.find((t) => t.id === templateId);
    if (!meta) return;
    onChange({
      ...cv,
      templateId,
      layoutMode: meta.defaultLayout,
      fontFamily: meta.defaultFont,
      accentColor: meta.defaultAccent,
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <label className="sr-only" htmlFor="cv-doc-title">
            CV Document Title
          </label>
          <input
            id="cv-doc-title"
            type="text"
            value={cv.title}
            onChange={(e) => onChange({ ...cv, title: e.target.value })}
            placeholder="CV Title (e.g., Senior Frontend Engineer)"
            className="w-full max-w-md rounded-lg border border-[#273449] bg-[#151E30] px-3.5 py-2 font-display text-lg font-bold text-[#F8FAFC] focus:border-[#6366F1] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-lg border border-[#273449] bg-[#151E30] px-4 py-2 text-sm font-medium text-[#F8FAFC] hover:border-[#6366F1] disabled:opacity-60 whitespace-nowrap"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 text-[#22C55E]" />}
            <span>Save CV</span>
          </button>
          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 rounded-lg bg-[#6366F1] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-60 whitespace-nowrap"
          >
            {exportingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-[#273449] bg-[#0F172A] px-3.5 py-2 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC] whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            <span>Print A4</span>
          </button>
        </div>
      </div>

      {/* Stepper */}
      <div className="no-print flex items-center gap-1.5 overflow-x-auto pb-2">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              step === idx
                ? 'bg-[#6366F1] text-white'
                : 'border border-[#273449] bg-[#151E30] text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {statusMessage && (
        <div
          className={`no-print rounded-xl border px-4 py-3 text-sm ${
            statusMessage.type === 'success'
              ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#86EFAC]'
              : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Main Split: Form Left + Live A4 Preview Right */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        <div className="no-print xl:col-span-6 rounded-2xl border border-[#273449] bg-[#151E30] p-6 space-y-5">
          {/* STEP 1: Personal Info */}
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-[#F8FAFC]">Step 1: Personal Information</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1">Full Name</label>
                  <input
                    type="text"
                    value={cv.data.personal.fullName}
                    onChange={(e) =>
                      updateData((d) => ({ ...d, personal: { ...d.personal, fullName: e.target.value } }))
                    }
                    placeholder="Jordan Taylor"
                    className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1">Target Role / Headline</label>
                  <input
                    type="text"
                    value={cv.data.personal.headline}
                    onChange={(e) =>
                      updateData((d) => ({ ...d, personal: { ...d.personal, headline: e.target.value } }))
                    }
                    placeholder="Full-Stack Software Engineer"
                    className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1">Email</label>
                  <input
                    type="email"
                    value={cv.data.personal.email}
                    onChange={(e) =>
                      updateData((d) => ({ ...d, personal: { ...d.personal, email: e.target.value } }))
                    }
                    placeholder="jordan@example.com"
                    className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1">Phone</label>
                  <input
                    type="text"
                    value={cv.data.personal.phone}
                    onChange={(e) =>
                      updateData((d) => ({ ...d, personal: { ...d.personal, phone: e.target.value } }))
                    }
                    placeholder="+1 (555) 234-5678"
                    className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1">City & Country</label>
                  <input
                    type="text"
                    value={cv.data.personal.location}
                    onChange={(e) =>
                      updateData((d) => ({ ...d, personal: { ...d.personal, location: e.target.value } }))
                    }
                    placeholder="Toronto, Canada"
                    className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1">LinkedIn URL</label>
                  <input
                    type="text"
                    value={cv.data.personal.linkedinUrl}
                    onChange={(e) =>
                      updateData((d) => ({ ...d, personal: { ...d.personal, linkedinUrl: e.target.value } }))
                    }
                    placeholder="linkedin.com/in/jordantaylor"
                    className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1">Portfolio / Website URL</label>
                  <input
                    type="text"
                    value={cv.data.personal.portfolioUrl}
                    onChange={(e) =>
                      updateData((d) => ({ ...d, personal: { ...d.personal, portfolioUrl: e.target.value } }))
                    }
                    placeholder="jordantaylor.dev"
                    className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Professional Photo (Optional)
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#273449] bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-[#F8FAFC] hover:border-[#6366F1]">
                      <Upload className="h-3.5 w-3.5 text-[#6366F1]" />
                      <span>Upload Photo</span>
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                    </label>
                    {cv.data.personal.photoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          updateData((d) => ({ ...d, personal: { ...d.personal, photoDataUrl: '' } }))
                        }
                        className="text-xs text-[#EF4444] hover:underline"
                      >
                        Remove photo
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Professional Summary */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-[#F8FAFC]">Step 2: Professional Summary</h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={aiBusyKey !== null}
                    onClick={() =>
                      handleAiImprove('gen-sum', 'generate-summary', cv.data.summary, (text) =>
                        updateData((d) => ({ ...d, summary: text })),
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#4F46E5] disabled:opacity-60"
                  >
                    {aiBusyKey === 'gen-sum' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    <span>AI Generate</span>
                  </button>
                  <button
                    type="button"
                    disabled={aiBusyKey !== null || !cv.data.summary.trim()}
                    onClick={() =>
                      handleAiImprove('imp-sum', 'improve-summary', cv.data.summary, (text) =>
                        updateData((d) => ({ ...d, summary: text })),
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-[#8B5CF6] disabled:opacity-50"
                  >
                    {aiBusyKey === 'imp-sum' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />}
                    <span>Improve Writing</span>
                  </button>
                  <button
                    type="button"
                    disabled={aiBusyKey !== null || !cv.data.summary.trim()}
                    onClick={() =>
                      handleAiImprove('fix-sum', 'fix-grammar', cv.data.summary, (text) =>
                        updateData((d) => ({ ...d, summary: text })),
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] disabled:opacity-50"
                  >
                    Fix Grammar
                  </button>
                </div>
              </div>
              <textarea
                rows={6}
                value={cv.data.summary}
                onChange={(e) => updateData((d) => ({ ...d, summary: e.target.value }))}
                placeholder="Write a concise 3–4 sentence overview of your experience, strengths, and career direction..."
                className="w-full rounded-xl border border-[#273449] bg-[#0F172A] p-3.5 text-sm leading-relaxed text-[#F8FAFC]"
              />
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1">
                  Optional Target Job Description (for truthful phrasing alignment)
                </label>
                <textarea
                  rows={3}
                  value={targetJobDesc}
                  onChange={(e) => setTargetJobDesc(e.target.value)}
                  placeholder="Paste a job description if you want AI rewrites tailored to that role..."
                  className="w-full rounded-xl border border-[#273449] bg-[#0F172A] p-3 text-xs text-[#F8FAFC]"
                />
              </div>
            </div>
          )}

          {/* STEP 3: Work Experience */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[#F8FAFC]">Step 3: Work Experience</h2>
                <button
                  type="button"
                  onClick={() =>
                    updateData((d) => ({
                      ...d,
                      experience: [
                        ...d.experience,
                        {
                          id: crypto.randomUUID(),
                          jobTitle: '',
                          company: '',
                          location: '',
                          startDate: '',
                          endDate: '',
                          isCurrent: false,
                          responsibilities: '',
                          achievements: '',
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4F46E5]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Role</span>
                </button>
              </div>

              {cv.data.experience.map((exp, idx) => (
                <div key={exp.id} className="space-y-3 rounded-xl border border-[#273449] bg-[#0F172A] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#94A3B8]">Position {idx + 1}</span>
                    {cv.data.experience.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateData((d) => ({
                            ...d,
                            experience: d.experience.filter((item) => item.id !== exp.id),
                          }))
                        }
                        className="text-xs text-[#EF4444] hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={exp.jobTitle}
                      onChange={(e) =>
                        updateData((d) => ({
                          ...d,
                          experience: d.experience.map((x) =>
                            x.id === exp.id ? { ...x, jobTitle: e.target.value } : x,
                          ),
                        }))
                      }
                      placeholder="Job Title"
                      className="rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-sm text-[#F8FAFC]"
                    />
                    <input
                      type="text"
                      value={exp.company}
                      onChange={(e) =>
                        updateData((d) => ({
                          ...d,
                          experience: d.experience.map((x) =>
                            x.id === exp.id ? { ...x, company: e.target.value } : x,
                          ),
                        }))
                      }
                      placeholder="Company"
                      className="rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-sm text-[#F8FAFC]"
                    />
                    <input
                      type="text"
                      value={exp.location}
                      onChange={(e) =>
                        updateData((d) => ({
                          ...d,
                          experience: d.experience.map((x) =>
                            x.id === exp.id ? { ...x, location: e.target.value } : x,
                          ),
                        }))
                      }
                      placeholder="Location"
                      className="rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-sm text-[#F8FAFC]"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={exp.startDate}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            experience: d.experience.map((x) =>
                              x.id === exp.id ? { ...x, startDate: e.target.value } : x,
                            ),
                          }))
                        }
                        placeholder="Start (e.g. Jan 2022)"
                        className="w-1/2 rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-sm text-[#F8FAFC]"
                      />
                      <input
                        type="text"
                        disabled={exp.isCurrent}
                        value={exp.isCurrent ? 'Present' : exp.endDate}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            experience: d.experience.map((x) =>
                              x.id === exp.id ? { ...x, endDate: e.target.value } : x,
                            ),
                          }))
                        }
                        placeholder="End Date"
                        className="w-1/2 rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-sm text-[#F8FAFC] disabled:opacity-50"
                      />
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-[#94A3B8]">
                    <input
                      type="checkbox"
                      checked={exp.isCurrent}
                      onChange={(e) =>
                        updateData((d) => ({
                          ...d,
                          experience: d.experience.map((x) =>
                            x.id === exp.id ? { ...x, isCurrent: e.target.checked } : x,
                          ),
                        }))
                      }
                    />
                    <span>I currently work here</span>
                  </label>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-[#94A3B8]">
                        Responsibilities & Achievements
                      </label>
                      <button
                        type="button"
                        disabled={aiBusyKey !== null || !exp.responsibilities.trim()}
                        onClick={() =>
                          handleAiImprove(
                            `bullets-${exp.id}`,
                            targetJobDesc.trim() ? 'adapt-job' : 'rewrite-bullets',
                            exp.responsibilities,
                            (newText) =>
                              updateData((d) => ({
                                ...d,
                                experience: d.experience.map((x) =>
                                  x.id === exp.id ? { ...x, responsibilities: newText } : x,
                                ),
                              })),
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#6366F1] hover:underline disabled:opacity-40"
                      >
                        {aiBusyKey === `bullets-${exp.id}` ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Sparkles className="h-3 w-3" />
                        )}
                        <span>{targetJobDesc.trim() ? 'AI Rewrite & Adapt' : 'AI Rewrite Bullets'}</span>
                      </button>
                    </div>
                    <textarea
                      rows={4}
                      value={exp.responsibilities}
                      onChange={(e) =>
                        updateData((d) => ({
                          ...d,
                          experience: d.experience.map((x) =>
                            x.id === exp.id ? { ...x, responsibilities: e.target.value } : x,
                          ),
                        }))
                      }
                      placeholder="Describe your day-to-day responsibilities (one bullet per line)..."
                      className="w-full rounded-lg border border-[#273449] bg-[#151E30] p-3 text-sm text-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1">
                      Key Achievements (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={exp.achievements}
                      onChange={(e) =>
                        updateData((d) => ({
                          ...d,
                          experience: d.experience.map((x) =>
                            x.id === exp.id ? { ...x, achievements: e.target.value } : x,
                          ),
                        }))
                      }
                      placeholder="Measurable outcomes or notable projects completed in this role..."
                      className="w-full rounded-lg border border-[#273449] bg-[#151E30] p-3 text-sm text-[#F8FAFC]"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* STEP 4: Education */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[#F8FAFC]">Step 4: Education</h2>
                <button
                  type="button"
                  onClick={() =>
                    updateData((d) => ({
                      ...d,
                      education: [
                        ...d.education,
                        {
                          id: crypto.randomUUID(),
                          institution: '',
                          degree: '',
                          fieldOfStudy: '',
                          startDate: '',
                          graduationDate: '',
                          achievements: '',
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4F46E5]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Education</span>
                </button>
              </div>
              {cv.data.education.map((edu, idx) => (
                <div key={edu.id} className="space-y-3 rounded-xl border border-[#273449] bg-[#0F172A] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#94A3B8]">Education {idx + 1}</span>
                    {cv.data.education.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateData((d) => ({
                            ...d,
                            education: d.education.filter((x) => x.id !== edu.id),
                          }))
                        }
                        className="text-xs text-[#EF4444] hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={edu.institution}
                      onChange={(e) =>
                        updateData((d) => ({
                          ...d,
                          education: d.education.map((x) =>
                            x.id === edu.id ? { ...x, institution: e.target.value } : x,
                          ),
                        }))
                      }
                      placeholder="Institution / University"
                      className="rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-sm text-[#F8FAFC]"
                    />
                    <input
                      type="text"
                      value={edu.degree}
                      onChange={(e) =>
                        updateData((d) => ({
                          ...d,
                          education: d.education.map((x) =>
                            x.id === edu.id ? { ...x, degree: e.target.value } : x,
                          ),
                        }))
                      }
                      placeholder="Degree (e.g. B.Sc., M.A., Diploma)"
                      className="rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-sm text-[#F8FAFC]"
                    />
                    <input
                      type="text"
                      value={edu.fieldOfStudy}
                      onChange={(e) =>
                        updateData((d) => ({
                          ...d,
                          education: d.education.map((x) =>
                            x.id === edu.id ? { ...x, fieldOfStudy: e.target.value } : x,
                          ),
                        }))
                      }
                      placeholder="Field of Study"
                      className="rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-sm text-[#F8FAFC]"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={edu.startDate}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            education: d.education.map((x) =>
                              x.id === edu.id ? { ...x, startDate: e.target.value } : x,
                            ),
                          }))
                        }
                        placeholder="Start Year"
                        className="w-1/2 rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-sm text-[#F8FAFC]"
                      />
                      <input
                        type="text"
                        value={edu.graduationDate}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            education: d.education.map((x) =>
                              x.id === edu.id ? { ...x, graduationDate: e.target.value } : x,
                            ),
                          }))
                        }
                        placeholder="Graduation"
                        className="w-1/2 rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-sm text-[#F8FAFC]"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    value={edu.achievements}
                    onChange={(e) =>
                      updateData((d) => ({
                        ...d,
                        education: d.education.map((x) =>
                          x.id === edu.id ? { ...x, achievements: e.target.value } : x,
                        ),
                      }))
                    }
                    placeholder="Honors, thesis, relevant coursework..."
                    className="w-full rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
              ))}
            </div>
          )}

          {/* STEP 5: Skills */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-[#F8FAFC]">Step 5: Skills & Credentials</h2>
                <button
                  type="button"
                  disabled={aiBusyKey !== null}
                  onClick={handleSuggestSkills}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-60"
                >
                  {aiBusyKey === 'suggest-skills' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>AI Suggest Relevant Skills</span>
                </button>
              </div>

              {suggestedSkills && (
                <div className="rounded-xl border border-[#6366F1]/40 bg-[#0F172A] p-4 space-y-2.5 text-xs">
                  <p className="text-[#94A3B8]">
                    Click any skill below that you genuinely possess to add it to your CV:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {suggestedSkills.technical.map((skill) => (
                      <button
                        key={skill}
                        type="button"
                        onClick={() =>
                          updateData((d) => ({
                            ...d,
                            skills: {
                              ...d.skills,
                              technical: Array.from(new Set([...d.skills.technical, skill])),
                            },
                          }))
                        }
                        className="rounded-lg border border-[#273449] bg-[#151E30] px-2.5 py-1 text-[#F8FAFC] hover:border-[#6366F1]"
                      >
                        + {skill}
                      </button>
                    ))}
                    {suggestedSkills.soft.map((skill) => (
                      <button
                        key={skill}
                        type="button"
                        onClick={() =>
                          updateData((d) => ({
                            ...d,
                            skills: {
                              ...d.skills,
                              soft: Array.from(new Set([...d.skills.soft, skill])),
                            },
                          }))
                        }
                        className="rounded-lg border border-[#273449] bg-[#151E30] px-2.5 py-1 text-[#94A3B8] hover:border-[#8B5CF6] hover:text-[#F8FAFC]"
                      >
                        + {skill}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(
                [
                  ['technical', 'Technical Skills', 'e.g. TypeScript, Python, SQL'],
                  ['soft', 'Soft Skills', 'e.g. Stakeholder Management, Mentoring'],
                  ['languages', 'Languages', 'e.g. English (Native), Spanish (B2)'],
                  ['certifications', 'Certifications', 'e.g. AWS Solutions Architect, PMP'],
                ] as const
              ).map(([key, label, placeholder]) => (
                <div key={key} className="space-y-2">
                  <label className="block text-xs font-medium text-[#94A3B8]">{label}</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={skillInput[key]}
                      onChange={(e) => setSkillInput((p) => ({ ...p, [key]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addSkillTag(key);
                        }
                      }}
                      placeholder={`${placeholder} (comma-separated)`}
                      className="flex-1 rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
                    />
                    <button
                      type="button"
                      onClick={() => addSkillTag(key)}
                      className="rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-xs font-semibold text-[#F8FAFC] hover:border-[#6366F1]"
                    >
                      Add
                    </button>
                  </div>
                  {cv.data.skills[key].length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {cv.data.skills[key].map((item, idx) => (
                        <button
                          key={`${item}-${idx}`}
                          type="button"
                          onClick={() => removeSkillTag(key, idx)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#273449] bg-[#0F172A] px-2.5 py-1 text-xs text-[#F8FAFC] hover:border-[#EF4444]"
                          title="Click to remove"
                        >
                          <span>{item}</span>
                          <span className="text-[#94A3B8]">×</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* STEP 6: Projects */}
          {step === 5 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[#F8FAFC]">Step 6: Projects</h2>
                <button
                  type="button"
                  onClick={() =>
                    updateData((d) => ({
                      ...d,
                      projects: [
                        ...d.projects,
                        { id: crypto.randomUUID(), name: '', description: '', technologies: '', url: '' },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4F46E5]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Project</span>
                </button>
              </div>
              {cv.data.projects.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#273449] bg-[#0F172A] p-6 text-center text-xs text-[#94A3B8]">
                  No projects added yet. Click &ldquo;Add Project&rdquo; to showcase portfolio builds, academic capstones, or open-source work.
                </p>
              ) : (
                cv.data.projects.map((proj, idx) => (
                  <div key={proj.id} className="space-y-3 rounded-xl border border-[#273449] bg-[#0F172A] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#94A3B8]">Project {idx + 1}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateData((d) => ({
                            ...d,
                            projects: d.projects.filter((x) => x.id !== proj.id),
                          }))
                        }
                        className="text-xs text-[#EF4444] hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        value={proj.name}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            projects: d.projects.map((x) =>
                              x.id === proj.id ? { ...x, name: e.target.value } : x,
                            ),
                          }))
                        }
                        placeholder="Project Name"
                        className="rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-sm text-[#F8FAFC]"
                      />
                      <input
                        type="text"
                        value={proj.technologies}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            projects: d.projects.map((x) =>
                              x.id === proj.id ? { ...x, technologies: e.target.value } : x,
                            ),
                          }))
                        }
                        placeholder="Technologies Used"
                        className="rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-sm text-[#F8FAFC]"
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={proj.description}
                      onChange={(e) =>
                        updateData((d) => ({
                          ...d,
                          projects: d.projects.map((x) =>
                            x.id === proj.id ? { ...x, description: e.target.value } : x,
                          ),
                        }))
                      }
                      placeholder="What did you build and what problem did it solve?"
                      className="w-full rounded-lg border border-[#273449] bg-[#151E30] p-3 text-sm text-[#F8FAFC]"
                    />
                    <input
                      type="text"
                      value={proj.url}
                      onChange={(e) =>
                        updateData((d) => ({
                          ...d,
                          projects: d.projects.map((x) =>
                            x.id === proj.id ? { ...x, url: e.target.value } : x,
                          ),
                        }))
                      }
                      placeholder="Project URL (GitHub / Live Demo)"
                      className="w-full rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-sm text-[#F8FAFC]"
                    />
                  </div>
                ))
              )}
            </div>
          )}

          {/* STEP 7: Additional Sections */}
          {step === 6 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-[#F8FAFC]">Step 7: Additional Sections</h2>
              <p className="text-xs text-[#94A3B8]">
                Enter comma-separated items for any optional sections you want on your CV.
              </p>
              {(
                [
                  ['volunteer', 'Volunteer Experience'],
                  ['awards', 'Awards & Honors'],
                  ['courses', 'Relevant Courses'],
                  ['interests', 'Interests'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1">{label}</label>
                  <input
                    type="text"
                    value={cv.data.additional[key].join(', ')}
                    onChange={(e) =>
                      updateData((d) => ({
                        ...d,
                        additional: {
                          ...d.additional,
                          [key]: splitCommaList(e.target.value),
                        },
                      }))
                    }
                    placeholder={`Enter ${label.toLowerCase()} separated by commas`}
                    className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
              ))}
            </div>
          )}

          {/* STEP 8: Choose Template & Customize */}
          {step === 7 && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-[#F8FAFC]">Step 8: Template & Formatting</h2>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {CV_TEMPLATES.map((tpl) => {
                  const active = cv.templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => selectTemplate(tpl.id)}
                      className={`text-left rounded-xl border p-3.5 transition-colors ${
                        active
                          ? 'border-[#6366F1] bg-[#0F172A]'
                          : 'border-[#273449] bg-[#0F172A]/50 hover:border-[#6366F1]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-[#F8FAFC]">{tpl.name}</span>
                        {active && <Check className="h-4 w-4 text-[#6366F1]" />}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#94A3B8]">{tpl.audience}</div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-2">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Font Family</label>
                  <select
                    value={cv.fontFamily}
                    onChange={(e) => onChange({ ...cv, fontFamily: e.target.value as CvFontFamily })}
                    className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
                  >
                    <option value="sans">DM Sans (Clean)</option>
                    <option value="display">Plus Jakarta Sans</option>
                    <option value="serif">Lora (Editorial Serif)</option>
                    <option value="mono">JetBrains Mono (Tech)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Font Size</label>
                  <select
                    value={cv.fontSize}
                    onChange={(e) => onChange({ ...cv, fontSize: e.target.value as CvFontSize })}
                    className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
                  >
                    <option value="sm">Compact</option>
                    <option value="md">Standard</option>
                    <option value="lg">Comfortable</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Page Layout</label>
                  <select
                    value={cv.layoutMode}
                    onChange={(e) => onChange({ ...cv, layoutMode: e.target.value as CvLayoutMode })}
                    className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
                  >
                    <option value="two-column">Two-Column</option>
                    <option value="one-column">Single-Column</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-2">Accent Color</label>
                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onChange({ ...cv, accentColor: hex })}
                      className={`h-8 w-8 rounded-lg border-2 transition-transform ${
                        cv.accentColor === hex ? 'border-white scale-105' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Select accent ${hex}`}
                    />
                  ))}
                  <input
                    type="color"
                    value={cv.accentColor}
                    onChange={(e) => onChange({ ...cv, accentColor: e.target.value })}
                    className="h-8 w-10 cursor-pointer rounded bg-transparent"
                    aria-label="Custom accent color"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-2">Section Order</label>
                <div className="space-y-1.5">
                  {cv.sectionOrder.map((secKey: CvSectionKey, idx: number) => (
                    <div
                      key={secKey}
                      className="flex items-center justify-between rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-xs text-[#F8FAFC]"
                    >
                      <span>{SECTION_LABELS[secKey]}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSection(idx, -1)}
                          className="rounded p-1 text-[#94A3B8] hover:text-[#F8FAFC] disabled:opacity-30"
                          aria-label={`Move ${SECTION_LABELS[secKey]} up`}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === cv.sectionOrder.length - 1}
                          onClick={() => moveSection(idx, 1)}
                          className="rounded p-1 text-[#94A3B8] hover:text-[#F8FAFC] disabled:opacity-30"
                          aria-label={`Move ${SECTION_LABELS[secKey]} down`}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 9: Final Review & Export */}
          {step === 8 && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-[#F8FAFC]">Step 9: Review & Export CV</h2>
              <p className="text-sm leading-relaxed text-[#94A3B8]">
                Verify every date, role, and skill in the live preview on the right. You can return to any step to adjust wording before saving or exporting your selectable-text A4 PDF.
              </p>

              <div className="rounded-xl border border-[#273449] bg-[#0F172A] p-4 space-y-2 text-xs text-[#94A3B8]">
                <div>
                  <span className="font-semibold text-[#F8FAFC]">Selected Template:</span> {cv.templateId}
                </div>
                <div>
                  <span className="font-semibold text-[#F8FAFC]">Layout:</span> {cv.layoutMode}
                </div>
                <div>
                  <span className="font-semibold text-[#F8FAFC]">Format:</span> A4 Selectable-Text PDF
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#273449] bg-[#0F172A] px-4 py-2.5 text-sm font-semibold text-[#F8FAFC] hover:border-[#22C55E]"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 text-[#22C55E]" />}
                  <span>Save to My Documents</span>
                </button>
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#6366F1] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4F46E5]"
                >
                  {exportingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  <span>Download A4 PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#273449] bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-[#F8FAFC] hover:border-[#6366F1]"
                >
                  <Printer className="h-4 w-4" />
                  <span>Browser Print PDF</span>
                </button>
              </div>
            </div>
          )}

          {/* Step Navigation Footer */}
          <div className="flex items-center justify-between border-t border-[#273449] pt-4">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#273449] bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-[#F8FAFC] disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={step === STEPS.length - 1}
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-40"
            >
              <span>Next Step</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Live A4 Preview */}
        <div className="xl:col-span-6">
          <div className="no-print mb-2 flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Live A4 Document Preview</span>
            <span>{cv.layoutMode === 'two-column' ? '2-Column' : '1-Column'} · A4 (210 × 297 mm)</span>
          </div>
          <div className="overflow-x-auto pb-4">
            <CvPreview cv={cv} />
          </div>
        </div>
      </div>
    </div>
  );
};
