import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  Target,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AtsReport, CvDocument, SavedAnalysisRecord } from '../types/cv';

export const AtsCheckerPage: React.FC = () => {
  const [savedCvs, setSavedCvs] = useState<CvDocument[]>([]);
  const [history, setHistory] = useState<SavedAnalysisRecord[]>([]);
  const [sourceMode, setSourceMode] = useState<'upload' | 'saved'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [selectedCvId, setSelectedCvId] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeRecord, setActiveRecord] = useState<SavedAnalysisRecord | null>(null);

  useEffect(() => {
    apiRequest<{ cvs: CvDocument[] }>('/api/cvs')
      .then((res) => {
        setSavedCvs(res.cvs);
        if (res.cvs.length > 0) {
          setSelectedCvId(res.cvs[0].id);
          setSourceMode('saved');
        }
      })
      .catch(() => {});

    apiRequest<{ reports: SavedAnalysisRecord[] }>('/api/reports?type=ats_check')
      .then((res) => {
        setHistory(res.reports);
        if (res.reports.length > 0) setActiveRecord(res.reports[0]);
      })
      .catch(() => {});
  }, []);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('jobTitle', jobTitle.trim());
      formData.append('jobDescription', jobDescription.trim());

      if (sourceMode === 'upload') {
        if (!file) throw new Error('Please upload a PDF or DOCX CV file.');
        formData.append('file', file);
      } else {
        if (!selectedCvId) throw new Error('Please select a saved CV or upload a file.');
        formData.append('cvId', selectedCvId);
      }

      const res = await apiRequest<{ record: SavedAnalysisRecord }>('/api/ai/ats-check', {
        method: 'POST',
        body: formData,
        isFormData: true,
      });

      setActiveRecord(res.record);
      setHistory((prev) => [res.record, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ATS check failed.');
    } finally {
      setLoading(false);
    }
  };

  const report = activeRecord?.report as AtsReport | undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">ATS Compatibility Checker</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Evaluate how well your CV aligns with a specific job description across keywords, structure, and formatting clarity.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <form
          onSubmit={handleCheck}
          className="lg:col-span-5 rounded-2xl border border-[#273449] bg-[#151E30] p-6 space-y-4"
        >
          <div className="flex rounded-lg bg-[#0F172A] p-1 border border-[#273449]">
            <button
              type="button"
              onClick={() => setSourceMode('upload')}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                sourceMode === 'upload' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Upload PDF / DOCX
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('saved')}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                sourceMode === 'saved' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Use Saved CV
            </button>
          </div>

          {sourceMode === 'upload' ? (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#273449] bg-[#0F172A] p-6 text-center hover:border-[#6366F1]">
              <Upload className="h-6 w-6 text-[#6366F1]" />
              <span className="mt-2 text-xs font-medium text-[#F8FAFC]">
                {file ? file.name : 'Select PDF or DOCX resume'}
              </span>
              <input
                type="file"
                accept=".pdf,.docx"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          ) : (
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Saved CV</label>
              {savedCvs.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">No saved CVs yet. Switch to Upload PDF / DOCX above.</p>
              ) : (
                <select
                  value={selectedCvId}
                  onChange={(e) => setSelectedCvId(e.target.value)}
                  className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
                >
                  {savedCvs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Target Job Title</label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g. Product Analyst"
              className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Job Description</label>
            <textarea
              required
              rows={7}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full job posting requirements and responsibilities..."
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
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#6366F1] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Target className="h-4 w-4" />}
            <span>{loading ? 'Checking Compatibility...' : 'Analyze ATS Compatibility'}</span>
          </button>

          {history.length > 0 && (
            <div className="border-t border-[#273449] pt-4">
              <div className="text-xs font-semibold text-[#94A3B8] mb-2">Recent ATS Checks</div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveRecord(item)}
                    className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs ${
                      activeRecord?.id === item.id
                        ? 'bg-[#6366F1]/15 text-[#F8FAFC] border border-[#6366F1]/40'
                        : 'bg-[#0F172A] text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <span className="truncate">{item.jobTitle || item.sourceFilename}</span>
                    <span className="font-mono-tabular font-semibold text-[#F8FAFC]">
                      {item.overallScore}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-[#273449] bg-[#151E30] p-6">
          {!report ? (
            <div className="py-16 text-center">
              <Target className="mx-auto h-10 w-10 text-[#64748B]" />
              <h2 className="mt-3 text-base font-semibold text-[#F8FAFC]">No ATS check run yet</h2>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Select or upload your CV and paste a job description to see matched keywords and structure notes.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#273449] pb-4">
                <div>
                  <div className="text-xs text-[#94A3B8]">
                    {activeRecord?.jobTitle || 'Target Role'} · {activeRecord?.sourceFilename}
                  </div>
                  <h2 className="mt-1 text-xl font-bold text-[#F8FAFC]">ATS Alignment Report</h2>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#94A3B8]">Estimated Match</div>
                  <div
                    className={`font-mono-tabular text-3xl font-bold ${
                      report.compatibilityScore >= 75
                        ? 'text-[#22C55E]'
                        : report.compatibilityScore >= 50
                          ? 'text-[#F59E0B]'
                          : 'text-[#EF4444]'
                    }`}
                  >
                    {report.compatibilityScore}%
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[#273449] bg-[#0F172A] p-3.5 text-xs text-[#94A3B8]">
                <Info className="h-4 w-4 text-[#6366F1] shrink-0 mt-0.5" />
                <span>{report.disclaimer}</span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-[#273449] bg-[#0F172A] p-4">
                  <h3 className="text-sm font-semibold text-[#22C55E] flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" /> Matched Keywords ({report.matchedKeywords.length})
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#F8FAFC]">
                    {report.matchedKeywords.length > 0
                      ? report.matchedKeywords.join(' · ')
                      : 'No direct keyword matches found.'}
                  </p>
                </div>

                <div className="rounded-xl border border-[#273449] bg-[#0F172A] p-4">
                  <h3 className="text-sm font-semibold text-[#F59E0B] flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4" /> Missing Relevant Keywords ({report.missingRelevantKeywords.length})
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#F8FAFC]">
                    {report.missingRelevantKeywords.length > 0
                      ? report.missingRelevantKeywords.join(' · ')
                      : 'No major missing keywords detected.'}
                  </p>
                  <p className="mt-2 text-[11px] text-[#94A3B8]">
                    Only add missing terms that reflect skills and tools you have actually used.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {[
                  ['Job Title Relevance', report.jobTitleRelevance],
                  ['Experience Relevance', report.experienceRelevance],
                  ['Section Structure', report.sectionStructure],
                  ['Readability', report.readability],
                ].map(([label, text]) => (
                  <div key={label} className="border-t border-[#273449] pt-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">{label}</h4>
                    <p className="mt-1 text-sm leading-relaxed text-[#F8FAFC]">{text}</p>
                  </div>
                ))}
              </div>

              {report.formattingRisks.length > 0 && (
                <div className="border-t border-[#273449] pt-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#F59E0B]">
                    Formatting Risks
                  </h4>
                  <ul className="mt-2 space-y-1 text-sm text-[#F8FAFC] list-disc pl-5">
                    {report.formattingRisks.map((risk, i) => (
                      <li key={i}>{risk}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="border-t border-[#273449] pt-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6366F1]">
                  Recommended Truthful Edits
                </h4>
                <ol className="mt-2 space-y-1.5 text-sm text-[#F8FAFC] list-decimal pl-5">
                  {report.recommendedEdits.map((edit, i) => (
                    <li key={i}>{edit}</li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
