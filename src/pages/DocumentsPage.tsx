import React, { useEffect, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  Mail,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { CvPreview } from '../components/CvPreview';
import { apiRequest, downloadProtectedPdf } from '../lib/api';
import type { CoverLetter, CvDocument } from '../types/cv';
import type { GmailPrefill } from './GmailPage';

interface DocumentsPageProps {
  onEditCv: (cv: CvDocument) => void;
  onNewCv: () => void;
  onSendViaGmail?: (prefill: GmailPrefill) => void;
}

export const DocumentsPage: React.FC<DocumentsPageProps> = ({ onEditCv, onNewCv, onSendViaGmail }) => {
  const [tab, setTab] = useState<'cvs' | 'letters'>('cvs');
  const [cvs, setCvs] = useState<CvDocument[]>([]);
  const [letters, setLetters] = useState<CoverLetter[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewCv, setPreviewCv] = useState<CvDocument | null>(null);
  const [previewLetter, setPreviewLetter] = useState<CoverLetter | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<{ type: 'cv' | 'letter'; id: string; title: string } | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cvRes, clRes] = await Promise.all([
        apiRequest<{ cvs: CvDocument[] }>('/api/cvs'),
        apiRequest<{ coverLetters: CoverLetter[] }>('/api/cover-letters'),
      ]);
      setCvs(cvRes.cvs);
      setLetters(clRes.coverLetters);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleRenameSubmit = async (id: string) => {
    if (!renameText.trim()) return;
    try {
      const res = await apiRequest<{ cv: CvDocument }>(`/api/cvs/${id}/rename`, {
        method: 'PATCH',
        body: JSON.stringify({ title: renameText }),
      });
      setCvs((prev) => prev.map((c) => (c.id === id ? res.cv : c)));
      setRenamingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rename failed.');
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      const res = await apiRequest<{ cv: CvDocument }>(`/api/cvs/${id}/duplicate`, { method: 'POST' });
      setCvs((prev) => [res.cv, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Duplicate failed.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    try {
      if (confirmDelete.type === 'cv') {
        await apiRequest(`/api/cvs/${confirmDelete.id}`, { method: 'DELETE' });
        setCvs((prev) => prev.filter((c) => c.id !== confirmDelete.id));
      } else {
        await apiRequest(`/api/cover-letters/${confirmDelete.id}`, { method: 'DELETE' });
        setLetters((prev) => prev.filter((l) => l.id !== confirmDelete.id));
      }
      setConfirmDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleDownloadJson = (cv: CvDocument) => {
    const blob = new Blob([JSON.stringify(cv, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cv.title.replace(/[^a-z0-9]/gi, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredCvs = cvs.filter((c) => c.title.toLowerCase().includes(query.toLowerCase()));
  const filteredLetters = letters.filter((l) => l.title.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">My Documents</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Manage saved CVs and cover letters, preview A4 layouts, rename, duplicate, or export PDFs.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewCv}
          className="inline-flex items-center gap-2 rounded-lg bg-[#6366F1] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4F46E5]"
        >
          <Plus className="h-4 w-4" />
          <span>New CV</span>
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex rounded-lg bg-[#151E30] p-1 border border-[#273449] w-fit">
          <button
            type="button"
            onClick={() => setTab('cvs')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'cvs' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            CVs ({cvs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('letters')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'letters' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            Cover Letters ({letters.length})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search documents..."
            className="w-full rounded-lg border border-[#273449] bg-[#151E30] pl-9 pr-3 py-2 text-sm text-[#F8FAFC]"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-sm text-[#FCA5A5]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-[#273449] bg-[#151E30]" />
      ) : tab === 'cvs' ? (
        filteredCvs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#273449] bg-[#151E30] p-12 text-center">
            <FileText className="mx-auto h-9 w-9 text-[#64748B]" />
            <p className="mt-3 text-sm font-semibold text-[#F8FAFC]">No CVs match your view</p>
            <button
              type="button"
              onClick={onNewCv}
              className="mt-4 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white"
            >
              Create New CV
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredCvs.map((cv) => (
              <div key={cv.id} className="rounded-2xl border border-[#273449] bg-[#151E30] p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {renamingId === cv.id ? (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          className="flex-1 rounded-lg border border-[#6366F1] bg-[#0F172A] px-2.5 py-1 text-sm text-[#F8FAFC]"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameSubmit(cv.id)}
                          className="rounded-lg bg-[#6366F1] px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <h3 className="truncate text-base font-semibold text-[#F8FAFC]">{cv.title}</h3>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                      <span>{cv.templateId}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{cv.completionScore}% complete</span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(cv.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-[#273449] pt-3">
                  <button
                    type="button"
                    onClick={() => setPreviewCv(cv)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#273449] bg-[#0F172A] px-2.5 py-1.5 text-xs text-[#F8FAFC] hover:border-[#6366F1]"
                  >
                    <Eye className="h-3.5 w-3.5" /> Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditCv(cv)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#273449] bg-[#0F172A] px-2.5 py-1.5 text-xs text-[#F8FAFC] hover:border-[#6366F1]"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(cv.id);
                      setRenameText(cv.title);
                    }}
                    className="rounded-lg border border-[#273449] bg-[#0F172A] px-2.5 py-1.5 text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicate(cv.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#273449] bg-[#0F172A] px-2.5 py-1.5 text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
                  >
                    <Copy className="h-3.5 w-3.5" /> Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadProtectedPdf(`/api/cvs/${cv.id}/pdf`, cv.title)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#6366F1] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4F46E5]"
                  >
                    <Download className="h-3.5 w-3.5" /> PDF
                  </button>
                  {onSendViaGmail && (
                    <button
                      type="button"
                      onClick={() =>
                        onSendViaGmail({
                          subject: `Application — ${cv.data.personal.fullName || cv.title}`,
                          cvId: cv.id,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#273449] bg-[#0F172A] px-2.5 py-1.5 text-xs text-[#F8FAFC] hover:border-[#6366F1]"
                    >
                      <Send className="h-3.5 w-3.5 text-[#6366F1]" /> Gmail
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDownloadJson(cv)}
                    className="rounded-lg border border-[#273449] bg-[#0F172A] px-2.5 py-1.5 text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
                  >
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete({ type: 'cv', id: cv.id, title: cv.title })}
                    className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-[#EF4444] hover:bg-[#EF4444]/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : filteredLetters.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#273449] bg-[#151E30] p-12 text-center">
          <Mail className="mx-auto h-9 w-9 text-[#64748B]" />
          <p className="mt-3 text-sm font-semibold text-[#F8FAFC]">No saved cover letters</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredLetters.map((letter) => (
            <div key={letter.id} className="rounded-2xl border border-[#273449] bg-[#151E30] p-5 space-y-3">
              <div>
                <h3 className="text-base font-semibold text-[#F8FAFC]">{letter.title}</h3>
                <div className="mt-1 text-xs text-[#94A3B8]">
                  {letter.companyName} · {letter.tone} · {new Date(letter.updatedAt).toLocaleDateString()}
                </div>
              </div>
              <p className="line-clamp-3 text-xs leading-relaxed text-[#94A3B8]">{letter.content}</p>
              <div className="flex flex-wrap items-center gap-2 border-t border-[#273449] pt-3">
                <button
                  type="button"
                  onClick={() => setPreviewLetter(letter)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#273449] bg-[#0F172A] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                >
                  <Eye className="h-3.5 w-3.5" /> Preview
                </button>
                <button
                  type="button"
                  onClick={() => downloadProtectedPdf(`/api/cover-letters/${letter.id}/pdf`, letter.title)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#6366F1] px-2.5 py-1.5 text-xs font-semibold text-white"
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </button>
                {onSendViaGmail && (
                  <button
                    type="button"
                    onClick={() =>
                      onSendViaGmail({
                        subject: `Application for ${letter.jobTitle}${letter.companyName ? ` — ${letter.companyName}` : ''}`,
                        body: letter.content,
                        cvId: letter.cvId || undefined,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#273449] bg-[#0F172A] px-2.5 py-1.5 text-xs text-[#F8FAFC] hover:border-[#6366F1]"
                  >
                    <Send className="h-3.5 w-3.5 text-[#6366F1]" /> Gmail
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmDelete({ type: 'letter', id: letter.id, title: letter.title })}
                  className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-[#EF4444] hover:bg-[#EF4444]/10"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Preview CV Modal */}
      {previewCv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
          <div className="w-full max-w-4xl rounded-2xl border border-[#273449] bg-[#151E30] p-5 my-8">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#F8FAFC]">{previewCv.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewCv(null)}
                className="rounded-lg p-1.5 text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-y-auto">
              <CvPreview cv={previewCv} />
            </div>
          </div>
        </div>
      )}

      {/* Preview Cover Letter Modal */}
      {previewLetter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-[#273449] bg-[#151E30] p-6">
            <div className="flex items-center justify-between border-b border-[#273449] pb-3">
              <h3 className="text-base font-semibold text-[#F8FAFC]">{previewLetter.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewLetter(null)}
                className="rounded-lg p-1.5 text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 max-h-[65vh] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-[#F8FAFC]">
              {previewLetter.content}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#273449] bg-[#151E30] p-6">
            <h3 className="text-lg font-semibold text-[#F8FAFC]">Confirm Deletion</h3>
            <p className="mt-2 text-sm text-[#94A3B8]">
              Are you sure you want to permanently delete &ldquo;{confirmDelete.title}&rdquo;? This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-lg border border-[#273449] bg-[#0F172A] px-4 py-2 text-xs font-medium text-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-lg bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white hover:bg-[#DC2626]"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
