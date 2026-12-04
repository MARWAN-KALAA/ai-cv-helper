import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSearch,
  Info,
  Loader2,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { CvAnalysisReport, CvDocument, SavedAnalysisRecord } from '../types/cv';

export const AnalyzerPage: React.FC = () => {
  const [savedCvs, setSavedCvs] = useState<CvDocument[]>([]);
  const [history, setHistory] = useState<SavedAnalysisRecord[]>([]);
  const [sourceMode, setSourceMode] = useState<'upload' | 'saved' | 'paste'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [selectedCvId, setSelectedCvId] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeRecord, setActiveRecord] = useState<SavedAnalysisRecord | null>(null);

  useEffect(() => {
    apiRequest<{ cvs: CvDocument[] }>('/api/cvs')
      .then((res) => {
        setSavedCvs(res.cvs);
        if (res.cvs.length > 0) setSelectedCvId(res.cvs[0].id);
      })
      .catch(() => {});

    apiRequest<{ reports: SavedAnalysisRecord[] }>('/api/reports?type=cv_analysis')
      .then((res) => {
        setHistory(res.reports);
        if (res.reports.length > 0) setActiveRecord(res.reports[0]);
      })
      .catch(() => {});
  }, []);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const formData = new FormData();
      if (sourceMode === 'upload') {
        if (!file) throw new Error('Please choose a PDF or DOCX file to analyze.');
        formData.append('file', file);
      } else if (sourceMode === 'saved') {
        if (!selectedCvId) throw new Error('Please select a saved CV.');
        formData.append('cvId', selectedCvId);
      } else {
        if (pastedText.trim().length < 40) {
          throw new Error('Please paste at least 40 characters of CV text.');
        }
        formData.append('cvText', pastedText.trim());
      }

      const res = await apiRequest<{ record: SavedAnalysisRecord }>('/api/ai/analyze-cv', {
        method: 'POST',
        body: formData,
        isFormData: true,
      });

      setActiveRecord(res.record);
      setHistory((prev) => [res.record, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CV analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const report = activeRecord?.report as CvAnalysisReport | undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">AI CV Analyzer</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Upload an existing PDF or DOCX resume (or pick a saved CV) for a section-by-section quality review.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-5 rounded-2xl border border-[#273449] bg-[#151E30] p-6 space-y-5"
        >
          <div className="flex rounded-lg bg-[#0F172A] p-1 border border-[#273449]">
            {(
              [
                ['upload', 'Upload PDF / DOCX'],
                ['saved', 'Saved CV'],
                ['paste', 'Paste Text'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSourceMode(id)}
                className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                  sourceMode === id ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {sourceMode === 'upload' && (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#273449] bg-[#0F172A] p-8 text-center hover:border-[#6366F1] transition-colors">
              <Upload className="h-7 w-7 text-[#6366F1]" />
              <span className="mt-3 text-sm font-medium text-[#F8FAFC]">
                {file ? file.name : 'Choose a PDF or DOCX resume'}
              </span>
              <span className="mt-1 text-xs text-[#94A3B8]">Maximum size: 5 MB · Selectable text required</span>
              <input
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          )}

          {sourceMode === 'saved' && (
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Select Saved CV</label>
              {savedCvs.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">No saved CVs found. Upload a file or paste CV text instead.</p>
              ) : (
                <select
                  value={selectedCvId}
                  onChange={(e) => setSelectedCvId(e.target.value)}
                  className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2.5 text-sm text-[#F8FAFC]"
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

          {sourceMode === 'paste' && (
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Paste Resume Content</label>
              <textarea
                rows={8}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste your CV sections here..."
                className="w-full rounded-xl border border-[#273449] bg-[#0F172A] p-3 text-sm text-[#F8FAFC]"
              />
            </div>
          )}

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
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSearch className="h-4 w-4" />}
            <span>{loading ? 'Analyzing CV...' : 'Run AI CV Analysis'}</span>
          </button>

          {history.length > 0 && (
            <div className="border-t border-[#273449] pt-4">
              <div className="text-xs font-semibold text-[#94A3B8] mb-2">Previous Reports</div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveRecord(item)}
                    className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                      activeRecord?.id === item.id
                        ? 'bg-[#6366F1]/15 text-[#F8FAFC] border border-[#6366F1]/40'
                        : 'bg-[#0F172A] text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <span className="truncate">{item.sourceFilename}</span>
                    <span className="font-mono-tabular font-semibold text-[#F8FAFC] shrink-0">
                      {item.overallScore}/100
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>

        {/* Report Display */}
        <div className="lg:col-span-7 rounded-2xl border border-[#273449] bg-[#151E30] p-6">
          {!report ? (
            <div className="py-16 text-center">
              <FileSearch className="mx-auto h-10 w-10 text-[#64748B]" />
              <h2 className="mt-3 text-base font-semibold text-[#F8FAFC]">No CV analysis selected</h2>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Upload a PDF/DOCX file or choose a saved CV on the left to generate a detailed feedback report.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#273449] pb-4">
                <div>
                  <div className="text-xs text-[#94A3B8]">Analyzed Document · {activeRecord?.sourceFilename}</div>
                  <h2 className="mt-1 text-xl font-bold text-[#F8FAFC]">CV Quality Report</h2>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#94A3B8]">Estimated Score</div>
                  <div
                    className={`font-mono-tabular text-3xl font-bold ${
                      report.overallScore >= 75
                        ? 'text-[#22C55E]'
                        : report.overallScore >= 50
                          ? 'text-[#F59E0B]'
                          : 'text-[#EF4444]'
                    }`}
                  >
                    {report.overallScore}/100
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
                    <CheckCircle2 className="h-4 w-4" /> Strengths
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#F8FAFC] list-disc pl-4">
                    {report.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-[#273449] bg-[#0F172A] p-4">
                  <h3 className="text-sm font-semibold text-[#F59E0B] flex items-center gap-1.5">
                    <AlertCircle className="h-4 w-4" /> Areas to Improve
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#F8FAFC] list-disc pl-4">
                    {report.areasToImprove.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-3">
                {[
                  ['Professional Summary', report.summaryFeedback],
                  ['Work Experience', report.experienceFeedback],
                  ['Skills', report.skillsFeedback],
                  ['Education', report.educationFeedback],
                  ['Formatting & Organization', report.formattingFeedback],
                ].map(([label, text]) => (
                  <div key={label} className="border-t border-[#273449] pt-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">{label}</h4>
                    <p className="mt-1 text-sm leading-relaxed text-[#F8FAFC]">{text}</p>
                  </div>
                ))}
              </div>

              {report.grammarIssues.length > 0 && (
                <div className="border-t border-[#273449] pt-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#F59E0B]">
                    Spelling & Grammar Notes
                  </h4>
                  <ul className="mt-2 space-y-1 text-sm text-[#F8FAFC] list-disc pl-5">
                    {report.grammarIssues.map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ul>
                </div>
              )}

              {report.missingSections.length > 0 && (
                <div className="border-t border-[#273449] pt-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Potentially Missing Sections
                  </h4>
                  <ul className="mt-2 space-y-1 text-sm text-[#F8FAFC] list-disc pl-5">
                    {report.missingSections.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="border-t border-[#273449] pt-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6366F1]">
                  Actionable Recommendations
                </h4>
                <ol className="mt-2 space-y-1.5 text-sm text-[#F8FAFC] list-decimal pl-5">
                  {report.recommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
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
