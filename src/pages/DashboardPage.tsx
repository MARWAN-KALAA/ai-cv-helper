import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  FilePlus2,
  FileSearch,
  FileText,
  Mail,
  MessageSquare,
  Target,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type {
  ActivityLog,
  AppPage,
  CoverLetter,
  CvDocument,
  SavedAnalysisRecord,
  UserProfile,
} from '../types/cv';

interface DashboardData {
  counts: {
    cvs: number;
    coverLetters: number;
    analyses: number;
    avgCompletion: number;
  };
  recentCvs: CvDocument[];
  recentCoverLetters: CoverLetter[];
  recentReports: SavedAnalysisRecord[];
  activity: ActivityLog[];
}

interface DashboardPageProps {
  user: UserProfile | null;
  onNavigate: (page: AppPage) => void;
  onOpenCv: (cv: CvDocument) => void;
  onNewCv: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  user,
  onNavigate,
  onOpenCv,
  onNewCv,
}) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let mounted = true;
    setLoading(true);
    apiRequest<DashboardData>('/api/dashboard')
      .then((res) => {
        if (mounted) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [user]);

  const buildRecommendations = (): Array<{ title: string; detail: string; actionLabel: string; page: AppPage }> => {
    if (!data) return [];
    const recs: Array<{ title: string; detail: string; actionLabel: string; page: AppPage }> = [];
    if (data.counts.cvs === 0) {
      recs.push({
        title: 'Build your first CV',
        detail: 'Start the 9-step builder to generate a structured A4 resume with live preview.',
        actionLabel: 'Create New CV',
        page: 'create-cv',
      });
    } else {
      const incomplete = data.recentCvs.find((c) => c.completionScore < 85);
      if (incomplete) {
        recs.push({
          title: `Complete "${incomplete.title}" (${incomplete.completionScore}%)`,
          detail: 'Add missing summary, skills, or project details to strengthen your profile.',
          actionLabel: 'Continue Editing',
          page: 'create-cv',
        });
      }
    }
    if (data.counts.analyses === 0) {
      recs.push({
        title: 'Run an AI CV or ATS check',
        detail: 'Upload a PDF/DOCX or test your CV against a target job description.',
        actionLabel: 'Analyze Existing CV',
        page: 'analyzer',
      });
    }
    if (data.counts.coverLetters === 0) {
      recs.push({
        title: 'Prepare a tailored cover letter',
        detail: 'Pair your CV with a role-specific letter before submitting applications.',
        actionLabel: 'Open Cover Letter Tool',
        page: 'cover-letter',
      });
    }
    return recs;
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 animate-pulse rounded-2xl bg-[#151E30] border border-[#273449]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-[#151E30] border border-[#273449]" />
          ))}
        </div>
      </div>
    );
  }

  const recommendations = buildRecommendations();

  return (
    <div className="space-y-8">
      {/* Header Welcome */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
            Welcome back{user?.name ? `, ${user.name}` : ''}
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Manage your resumes, run ATS checks, and track recent edits in one workspace.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onNewCv}
            className="inline-flex items-center gap-2 rounded-lg bg-[#6366F1] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4F46E5] transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>Create New CV</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('analyzer')}
            className="inline-flex items-center gap-2 rounded-lg border border-[#273449] bg-[#151E30] px-4 py-2.5 text-sm font-semibold text-[#F8FAFC] hover:border-[#6366F1] transition-colors whitespace-nowrap"
          >
            <FileSearch className="h-4 w-4 text-[#8B5CF6]" />
            <span>Analyze Existing CV</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-[#FCA5A5]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Real Database Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-5">
          <div className="text-xs font-medium text-[#94A3B8]">Saved CVs</div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-[#F8FAFC]">
            {data?.counts.cvs ?? 0}
          </div>
          <div className="mt-1 text-xs text-[#94A3B8]">Stored in workspace database</div>
        </div>
        <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-5">
          <div className="text-xs font-medium text-[#94A3B8]">Avg CV Completion</div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-[#22C55E]">
            {data?.counts.avgCompletion ?? 0}%
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#0F172A]">
            <div
              className="h-full bg-[#22C55E] transition-all"
              style={{ width: `${data?.counts.avgCompletion ?? 0}%` }}
            />
          </div>
        </div>
        <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-5">
          <div className="text-xs font-medium text-[#94A3B8]">Cover Letters</div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-[#F8FAFC]">
            {data?.counts.coverLetters ?? 0}
          </div>
          <div className="mt-1 text-xs text-[#94A3B8]">Ready to edit or export</div>
        </div>
        <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-5">
          <div className="text-xs font-medium text-[#94A3B8]">CV & ATS Reports</div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-[#F8FAFC]">
            {data?.counts.analyses ?? 0}
          </div>
          <div className="mt-1 text-xs text-[#94A3B8]">Completed evaluations</div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={onNewCv}
          className="text-left rounded-xl border border-[#273449] bg-[#0F172A] p-4 hover:border-[#6366F1] transition-colors"
        >
          <FilePlus2 className="h-5 w-5 text-[#6366F1]" />
          <div className="mt-3 text-sm font-semibold text-[#F8FAFC]">New CV Wizard</div>
          <div className="mt-1 text-xs text-[#94A3B8]">Build step by step with live preview</div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('ats')}
          className="text-left rounded-xl border border-[#273449] bg-[#0F172A] p-4 hover:border-[#6366F1] transition-colors"
        >
          <Target className="h-5 w-5 text-[#22C55E]" />
          <div className="mt-3 text-sm font-semibold text-[#F8FAFC]">ATS Checker</div>
          <div className="mt-1 text-xs text-[#94A3B8]">Match CV against a job description</div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('cover-letter')}
          className="text-left rounded-xl border border-[#273449] bg-[#0F172A] p-4 hover:border-[#6366F1] transition-colors"
        >
          <Mail className="h-5 w-5 text-[#8B5CF6]" />
          <div className="mt-3 text-sm font-semibold text-[#F8FAFC]">Cover Letter</div>
          <div className="mt-1 text-xs text-[#94A3B8]">Draft a tailored application letter</div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('chat')}
          className="text-left rounded-xl border border-[#273449] bg-[#0F172A] p-4 hover:border-[#6366F1] transition-colors"
        >
          <MessageSquare className="h-5 w-5 text-[#F59E0B]" />
          <div className="mt-3 text-sm font-semibold text-[#F8FAFC]">AI Assistant</div>
          <div className="mt-1 text-xs text-[#94A3B8]">Ask questions about CV strategy</div>
        </button>
      </div>

      {/* Main Content Split: Recent Documents + Activity & Recommendations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-[#273449] bg-[#151E30] p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-[#F8FAFC]">Recent CV Documents</h2>
            <button
              type="button"
              onClick={() => onNavigate('documents')}
              className="text-xs font-semibold text-[#6366F1] hover:underline whitespace-nowrap"
            >
              View All Documents
            </button>
          </div>

          {!data || data.recentCvs.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-[#273449] bg-[#0F172A] p-8 text-center">
              <FileText className="mx-auto h-8 w-8 text-[#64748B]" />
              <p className="mt-3 text-sm font-medium text-[#F8FAFC]">No saved CVs yet</p>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Create your first CV in the guided builder to track completion and export A4 PDFs.
              </p>
              <button
                type="button"
                onClick={onNewCv}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5]"
              >
                Create First CV
              </button>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-[#273449]">
              {data.recentCvs.map((cv) => (
                <div
                  key={cv.id}
                  className="flex items-center justify-between gap-4 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#F8FAFC]">{cv.title}</div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-[#94A3B8]">
                      <span>{cv.templateId}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{cv.completionScore}% complete</span>
                      <span aria-hidden="true">·</span>
                      <span>Updated {new Date(cv.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenCv(cv)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-[#6366F1] whitespace-nowrap shrink-0"
                  >
                    <span>Edit</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Helpful Recommendations */}
          <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-6">
            <h2 className="text-lg font-semibold text-[#F8FAFC]">Recommended Next Steps</h2>
            {recommendations.length === 0 ? (
              <p className="mt-3 text-sm text-[#94A3B8]">
                Your workspace is active with saved CVs, cover letters, and analyses. Keep tailoring each application before sending.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {recommendations.map((rec) => (
                  <div key={rec.title} className="border-t border-[#273449] pt-3 first:border-t-0 first:pt-0">
                    <div className="text-sm font-semibold text-[#F8FAFC]">{rec.title}</div>
                    <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{rec.detail}</p>
                    <button
                      type="button"
                      onClick={() => onNavigate(rec.page)}
                      className="mt-2 text-xs font-semibold text-[#6366F1] hover:underline"
                    >
                      {rec.actionLabel} →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent AI Activity */}
          <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-6">
            <h2 className="text-lg font-semibold text-[#F8FAFC]">Recent Workspace Activity</h2>
            {!data || data.activity.length === 0 ? (
              <p className="mt-3 text-xs text-[#94A3B8]">
                Your CV edits, AI reviews, ATS checks, and cover letters will appear here.
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5 text-xs">
                {data.activity.slice(0, 6).map((act) => (
                  <li key={act.id} className="flex items-start justify-between gap-3">
                    <span className="text-[#F8FAFC]">{act.summary}</span>
                    <span className="shrink-0 font-mono-tabular text-[#94A3B8]">
                      {new Date(act.createdAt).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
