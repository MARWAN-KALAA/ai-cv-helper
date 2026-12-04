import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Loader2,
  Mail,
  RefreshCw,
  Save,
  Send,
} from 'lucide-react';
import { apiRequest, downloadProtectedPdf } from '../lib/api';
import type { CoverLetter, CvDocument } from '../types/cv';
import type { GmailPrefill } from './GmailPage';

interface CoverLetterPageProps {
  onSendViaGmail?: (prefill: GmailPrefill) => void;
}

export const CoverLetterPage: React.FC<CoverLetterPageProps> = ({ onSendViaGmail }) => {
  const [cvs, setCvs] = useState<CvDocument[]>([]);
  const [selectedCvId, setSelectedCvId] = useState('');
  const [manualCvText, setManualCvText] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [tone, setTone] = useState('professional');
  const [content, setContent] = useState('');
  const [savedLetter, setSavedLetter] = useState<CoverLetter | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ cvs: CvDocument[] }>('/api/cvs')
      .then((res) => {
        setCvs(res.cvs);
        if (res.cvs.length > 0) setSelectedCvId(res.cvs[0].id);
      })
      .catch(() => {});
  }, []);

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setGenerating(true);
    try {
      const res = await apiRequest<{ content: string; coverLetter: CoverLetter | null }>('/api/ai/cover-letter', {
        method: 'POST',
        body: JSON.stringify({
          cvId: selectedCvId || undefined,
          cvText: selectedCvId ? undefined : manualCvText,
          jobTitle,
          companyName,
          jobDescription,
          tone,
          save: true,
        }),
      });
      setContent(res.content);
      if (res.coverLetter) setSavedLetter(res.coverLetter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cover letter generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!content.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await apiRequest<{ coverLetter: CoverLetter }>('/api/cover-letters', {
        method: 'POST',
        body: JSON.stringify({
          id: savedLetter?.id,
          cvId: selectedCvId || null,
          title: `${jobTitle || 'Cover Letter'}${companyName ? ` — ${companyName}` : ''}`,
          jobTitle,
          companyName,
          tone,
          jobDescription,
          content,
        }),
      });
      setSavedLetter(res.coverLetter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save cover letter.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportPdf = async () => {
    setError(null);
    try {
      let letter = savedLetter;
      if (!letter || letter.content !== content) {
        const res = await apiRequest<{ coverLetter: CoverLetter }>('/api/cover-letters', {
          method: 'POST',
          body: JSON.stringify({
            id: savedLetter?.id,
            cvId: selectedCvId || null,
            title: `${jobTitle || 'Cover Letter'}${companyName ? ` — ${companyName}` : ''}`,
            jobTitle,
            companyName,
            tone,
            jobDescription,
            content,
          }),
        });
        letter = res.coverLetter;
        setSavedLetter(letter);
      }
      await downloadProtectedPdf(`/api/cover-letters/${letter.id}/pdf`, letter.title);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF export failed.');
    }
  };

  const handleCopy = async () => {
    if (!content) return;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">AI Cover Letter Generator</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Generate a tailored cover letter strictly grounded in your actual CV experience, then edit, copy, or export to PDF.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 rounded-2xl border border-[#273449] bg-[#151E30] p-6 space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">CV Source</label>
            {cvs.length > 0 ? (
              <select
                value={selectedCvId}
                onChange={(e) => setSelectedCvId(e.target.value)}
                className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
              >
                {cvs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
                <option value="">Enter background manually</option>
              </select>
            ) : (
              <p className="text-xs text-[#94A3B8]">No saved CVs yet — enter your background below.</p>
            )}
          </div>

          {!selectedCvId && (
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Your Background / CV Summary</label>
              <textarea
                rows={4}
                required
                value={manualCvText}
                onChange={(e) => setManualCvText(e.target.value)}
                placeholder="Summarize your real roles, achievements, and skills..."
                className="w-full rounded-xl border border-[#273449] bg-[#0F172A] p-3 text-sm text-[#F8FAFC]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Job Title</label>
              <input
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Frontend Developer"
                className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Company Name</label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Northbridge Labs"
                className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Preferred Tone</label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
            >
              <option value="professional">Professional & Clear</option>
              <option value="confident">Confident & Direct</option>
              <option value="warm">Warm & Conversational</option>
              <option value="executive">Executive & Strategic</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Job Description</label>
            <textarea
              required
              rows={5}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the job posting details..."
              className="w-full rounded-xl border border-[#273449] bg-[#0F172A] p-3 text-sm text-[#F8FAFC]"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-[#FCA5A5]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={generating}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#6366F1] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-60"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            <span>{generating ? 'Drafting Cover Letter...' : 'Generate Cover Letter'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-[#273449] bg-[#151E30] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-[#F8FAFC]">Cover Letter Editor</h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!content || generating}
                onClick={() => handleGenerate()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-[#6366F1] disabled:opacity-40"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Regenerate</span>
              </button>
              <button
                type="button"
                disabled={!content}
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-[#6366F1] disabled:opacity-40"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#22C55E]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                disabled={!content || saving}
                onClick={handleSaveEdits}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-[#22C55E] disabled:opacity-40"
              >
                <Save className="h-3.5 w-3.5 text-[#22C55E]" />
                <span>Save</span>
              </button>
              <button
                type="button"
                disabled={!content}
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export PDF</span>
              </button>
              {onSendViaGmail && (
                <button
                  type="button"
                  disabled={!content}
                  onClick={() =>
                    onSendViaGmail({
                      subject: jobTitle ? `Application for ${jobTitle}${companyName ? ` — ${companyName}` : ''}` : '',
                      body: content,
                      cvId: selectedCvId || undefined,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-[#F8FAFC] hover:border-[#6366F1] disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5 text-[#6366F1]" />
                  <span>Send via Gmail</span>
                </button>
              )}
            </div>
          </div>

          <textarea
            rows={18}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Your generated cover letter will appear here for direct editing..."
            className="w-full rounded-xl border border-[#273449] bg-[#0F172A] p-4 text-sm leading-relaxed text-[#F8FAFC]"
          />
        </div>
      </div>
    </div>
  );
};
