import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Inbox,
  Loader2,
  LogOut,
  Mail,
  Paperclip,
  RefreshCw,
  Reply,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { apiRequest, getAuthToken } from '../lib/api';
import {
  type GmailLabel,
  type GmailMessageSummary,
  listGmailLabels,
  listGmailMessages,
  saveGmailDraft,
  sendGmailMessage,
  trashGmailMessage,
} from '../lib/gmail';
import {
  getGmailAccessToken,
  initGoogleAuth,
  signInWithGoogleForGmail,
  signOutGoogle,
} from '../lib/googleAuth';
import type { CoverLetter, CvDocument } from '../types/cv';

export interface GmailPrefill {
  to?: string;
  subject?: string;
  body?: string;
  cvId?: string;
}

interface GmailPageProps {
  prefill?: GmailPrefill | null;
  onClearPrefill?: () => void;
}

type PendingGmailAction =
  | { kind: 'send'; to: string; subject: string; body: string; cvTitle?: string; threadId?: string }
  | { kind: 'draft'; to: string; subject: string; body: string; cvTitle?: string }
  | { kind: 'trash'; message: GmailMessageSummary };

export const GmailPage: React.FC<GmailPageProps> = ({ prefill, onClearPrefill }) => {
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(() => getGmailAccessToken());
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getGmailAccessToken());
  const [loggingIn, setLoggingIn] = useState(false);

  const [labels, setLabels] = useState<GmailLabel[]>([]);
  const [selectedLabel, setSelectedLabel] = useState<string>('INBOX');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<GmailMessageSummary | null>(null);
  const [loadingInbox, setLoadingInbox] = useState(false);

  // Composer state
  const [tab, setTab] = useState<'inbox' | 'compose'>(() => (prefill ? 'compose' : 'inbox'));
  const [to, setTo] = useState(prefill?.to || '');
  const [subject, setSubject] = useState(prefill?.subject || '');
  const [body, setBody] = useState(prefill?.body || '');
  const [replyThreadId, setReplyThreadId] = useState<string | undefined>(undefined);
  const [attachCvId, setAttachCvId] = useState<string>(prefill?.cvId || '');
  const [selectedLetterId, setSelectedLetterId] = useState<string>('');

  // Saved workspace docs
  const [savedCvs, setSavedCvs] = useState<CvDocument[]>([]);
  const [savedLetters, setSavedLetters] = useState<CoverLetter[]>([]);

  // Status & confirmations
  const [aiDrafting, setAiDrafting] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingGmailAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ cvs: CvDocument[] }>('/api/cvs')
      .then((res) => setSavedCvs(res.cvs))
      .catch(() => {});
    apiRequest<{ coverLetters: CoverLetter[] }>('/api/cover-letters')
      .then((res) => setSavedLetters(res.coverLetters))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!prefill) return;
    setTab('compose');
    if (prefill.to) setTo(prefill.to);
    if (prefill.subject) setSubject(prefill.subject);
    if (prefill.body) setBody(prefill.body);
    if (prefill.cvId) setAttachCvId(prefill.cvId);
    onClearPrefill?.();
  }, [prefill, onClearPrefill]);

  useEffect(() => {
    const unsub = initGoogleAuth(
      (u, tok) => {
        setGoogleUser(u);
        setAccessToken(tok);
        setNeedsAuth(false);
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
      },
    );
    return () => unsub();
  }, []);

  const loadMailbox = async (tok: string, labelOverride?: string, queryOverride?: string) => {
    setLoadingInbox(true);
    setError(null);
    try {
      const [fetchedLabels, fetchedMessages] = await Promise.all([
        listGmailLabels(tok),
        listGmailMessages(tok, {
          labelId: labelOverride ?? selectedLabel,
          query: queryOverride ?? searchQuery,
          maxResults: 15,
        }),
      ]);
      setLabels(fetchedLabels);
      setMessages(fetchedMessages);
      if (fetchedMessages.length > 0 && !selectedMessage) {
        setSelectedMessage(fetchedMessages[0]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load Gmail messages.';
      setError(msg);
      if (msg.toLowerCase().includes('expired')) {
        setNeedsAuth(true);
      }
    } finally {
      setLoadingInbox(false);
    }
  };

  useEffect(() => {
    if (accessToken && !needsAuth) {
      loadMailbox(accessToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, needsAuth]);

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoggingIn(true);
    try {
      const res = await signInWithGoogleForGmail();
      setGoogleUser(res.user);
      setAccessToken(res.accessToken);
      setNeedsAuth(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in was canceled or failed.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogle();
    setGoogleUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setMessages([]);
    setSelectedMessage(null);
  };

  const handleInsertCoverLetter = (letterId: string) => {
    setSelectedLetterId(letterId);
    const letter = savedLetters.find((l) => l.id === letterId);
    if (!letter) return;
    if (!subject.trim()) {
      setSubject(`Application for ${letter.jobTitle} — ${letter.companyName}`);
    }
    setBody(letter.content);
  };

  const handleAiReply = async (msg: GmailMessageSummary) => {
    setAiDrafting(true);
    setError(null);
    try {
      const res = await apiRequest<{ text: string }>('/api/ai/improve-text', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'adapt-job',
          text: `Write a polite, concise professional reply to this email from ${msg.from} with subject "${msg.subject}".\n\nOriginal Email:\n${msg.bodyText.slice(0, 2500)}`,
          tone: 'professional',
        }),
      });
      const emailMatch = msg.from.match(/<([^>]+)>/);
      setTo(emailMatch ? emailMatch[1] : msg.from);
      setSubject(msg.subject.startsWith('Re:') ? msg.subject : `Re: ${msg.subject}`);
      setBody(res.text);
      setReplyThreadId(msg.threadId);
      setTab('compose');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not draft AI reply.');
    } finally {
      setAiDrafting(false);
    }
  };

  const fetchCvAttachment = async (cvId: string) => {
    const cv = savedCvs.find((c) => c.id === cvId);
    if (!cv) return null;
    const token = getAuthToken();
    const res = await fetch(`/api/cvs/${encodeURIComponent(cvId)}/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new Error('Could not generate CV PDF attachment.');
    }
    const buf = new Uint8Array(await res.arrayBuffer());
    const safeName = `${(cv.title || 'CV').replace(/[^a-zA-Z0-9._-]+/g, '_')}.pdf`;
    return {
      filename: safeName,
      mimeType: 'application/pdf',
      bytes: buf,
    };
  };

  const executeConfirmedAction = async () => {
    if (!pendingAction || !accessToken) return;
    setMutating(true);
    setError(null);
    setNotice(null);
    try {
      if (pendingAction.kind === 'send') {
        const attachment = attachCvId ? await fetchCvAttachment(attachCvId) : null;
        await sendGmailMessage(accessToken, {
          to: pendingAction.to,
          subject: pendingAction.subject,
          body: pendingAction.body,
          threadId: pendingAction.threadId,
          attachment,
        });
        setNotice(`Email sent to ${pendingAction.to}.`);
        setTo('');
        setSubject('');
        setBody('');
        setReplyThreadId(undefined);
        setAttachCvId('');
        setSelectedLetterId('');
        setTab('inbox');
        await loadMailbox(accessToken);
      } else if (pendingAction.kind === 'draft') {
        const attachment = attachCvId ? await fetchCvAttachment(attachCvId) : null;
        await saveGmailDraft(accessToken, {
          to: pendingAction.to,
          subject: pendingAction.subject,
          body: pendingAction.body,
          attachment,
        });
        setNotice('Draft saved to your Gmail account.');
      } else if (pendingAction.kind === 'trash') {
        await trashGmailMessage(accessToken, pendingAction.message.id);
        setMessages((prev) => prev.filter((m) => m.id !== pendingAction.message.id));
        if (selectedMessage?.id === pendingAction.message.id) {
          setSelectedMessage(null);
        }
        setNotice(`Moved "${pendingAction.message.subject}" to Trash.`);
      }
      setPendingAction(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gmail action failed.');
      setPendingAction(null);
    } finally {
      setMutating(false);
    }
  };

  const selectedCvObj = savedCvs.find((c) => c.id === attachCvId);

  if (needsAuth || !accessToken) {
    return (
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">Gmail Applications</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Connect your Google account to send CVs and cover letters directly via Gmail, track recruiter replies, and draft follow-ups.
          </p>
        </div>

        <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-8 space-y-5">
          <div className="flex items-start gap-3">
            <Mail className="h-6 w-6 text-[#6366F1] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-semibold text-[#F8FAFC]">Connect Gmail</h2>
              <p className="mt-1 text-sm leading-relaxed text-[#94A3B8]">
                Sign in with Google to authorize Gmail access for your current session. Your Google access token stays strictly in browser memory, and every send, draft, or trash action requires your confirmation first.
              </p>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-[#FCA5A5]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <GoogleSignInButton onClick={handleGoogleSignIn} loading={loggingIn} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">Gmail Applications</h1>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Connected as {googleUser?.email || 'Google Account'} · All sends and deletions ask for confirmation
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex rounded-lg bg-[#151E30] p-1 border border-[#273449]">
            <button
              type="button"
              onClick={() => setTab('inbox')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === 'inbox' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Inbox className="h-3.5 w-3.5" />
              <span>Mailbox</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('compose')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === 'compose' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Send className="h-3.5 w-3.5" />
              <span>Send Application</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleGoogleSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Disconnect</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 px-4 py-3 text-sm text-[#86EFAC]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm text-[#FCA5A5]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {tab === 'inbox' ? (
        <div className="space-y-4">
          {/* Search & Label Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadMailbox(accessToken, selectedLabel, searchQuery);
            }}
            className="flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <select
              value={selectedLabel}
              onChange={(e) => {
                const next = e.target.value;
                setSelectedLabel(next);
                loadMailbox(accessToken, next, searchQuery);
              }}
              className="rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-xs font-medium text-[#F8FAFC]"
            >
              <option value="INBOX">Inbox</option>
              <option value="SENT">Sent</option>
              <option value="DRAFT">Drafts</option>
              <option value="ALL">All Mail</option>
              {labels
                .filter((l) => l.type === 'user')
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
            </select>

            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Gmail (e.g. interview, recruiter, offer)..."
                className="w-full rounded-lg border border-[#273449] bg-[#151E30] pl-9 pr-3 py-2 text-sm text-[#F8FAFC]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                const q = 'interview OR application OR recruiter OR offer';
                setSearchQuery(q);
                setSelectedLabel('ALL');
                loadMailbox(accessToken, 'ALL', q);
              }}
              className="rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-xs font-medium text-[#F8FAFC] hover:border-[#6366F1] whitespace-nowrap"
            >
              Job Emails Filter
            </button>

            <button
              type="submit"
              disabled={loadingInbox}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-60 whitespace-nowrap"
            >
              {loadingInbox ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              <span>Refresh</span>
            </button>
          </form>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 min-h-[520px]">
            {/* Message List */}
            <div className="lg:col-span-5 rounded-2xl border border-[#273449] bg-[#151E30] divide-y divide-[#273449] overflow-y-auto max-h-[580px]">
              {loadingInbox ? (
                <div className="p-8 text-center text-xs text-[#94A3B8]">
                  <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#6366F1]" />
                  <p className="mt-2">Loading Gmail messages...</p>
                </div>
              ) : messages.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#94A3B8]">
                  No messages found for this filter.
                </div>
              ) : (
                messages.map((msg) => {
                  const active = selectedMessage?.id === msg.id;
                  return (
                    <button
                      key={msg.id}
                      type="button"
                      onClick={() => setSelectedMessage(msg)}
                      className={`w-full text-left p-4 transition-colors ${
                        active ? 'bg-[#6366F1]/15' : 'hover:bg-[#0F172A]/60'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-[#F8FAFC]">{msg.from}</span>
                        <span className="shrink-0 font-mono-tabular text-[11px] text-[#94A3B8]">
                          {msg.date ? new Date(msg.date).toLocaleDateString() : ''}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-sm font-medium text-[#F8FAFC]">{msg.subject}</div>
                      <p className="mt-1 line-clamp-2 text-xs text-[#94A3B8]">{msg.snippet}</p>
                    </button>
                  );
                })
              )}
            </div>

            {/* Reader Pane */}
            <div className="lg:col-span-7 rounded-2xl border border-[#273449] bg-[#151E30] p-6 flex flex-col">
              {!selectedMessage ? (
                <div className="flex flex-1 flex-col items-center justify-center text-center py-16">
                  <Mail className="h-9 w-9 text-[#64748B]" />
                  <p className="mt-3 text-sm font-medium text-[#F8FAFC]">Select an email to read</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#273449] pb-4">
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold text-[#F8FAFC]">{selectedMessage.subject}</h2>
                      <div className="mt-1 text-xs text-[#94A3B8]">
                        From: <span className="text-[#F8FAFC]">{selectedMessage.from}</span>
                      </div>
                      {selectedMessage.date && (
                        <div className="mt-0.5 text-xs text-[#94A3B8]">
                          Date: {selectedMessage.date}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const emailMatch = selectedMessage.from.match(/<([^>]+)>/);
                          setTo(emailMatch ? emailMatch[1] : selectedMessage.from);
                          setSubject(
                            selectedMessage.subject.startsWith('Re:')
                              ? selectedMessage.subject
                              : `Re: ${selectedMessage.subject}`,
                          );
                          setReplyThreadId(selectedMessage.threadId);
                          setBody('');
                          setTab('compose');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-[#6366F1]"
                      >
                        <Reply className="h-3.5 w-3.5" />
                        <span>Reply</span>
                      </button>
                      <button
                        type="button"
                        disabled={aiDrafting}
                        onClick={() => handleAiReply(selectedMessage)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-60"
                      >
                        {aiDrafting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        <span>Draft AI Reply</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingAction({ kind: 'trash', message: selectedMessage })}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#EF4444]/40 bg-[#0F172A] px-2.5 py-1.5 text-xs font-medium text-[#FCA5A5] hover:bg-[#EF4444]/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Trash</span>
                      </button>
                    </div>
                  </div>

                  <div className="max-h-[420px] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-[#F8FAFC]">
                    {selectedMessage.bodyText}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Compose & Attach CV PDF / Cover Letter */
        <div className="max-w-3xl rounded-2xl border border-[#273449] bg-[#151E30] p-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#F8FAFC]">Compose Job Application Email</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">
                Attach Saved CV (A4 PDF)
              </label>
              <div className="flex items-center gap-2">
                <Paperclip className="h-4 w-4 text-[#6366F1] shrink-0" />
                <select
                  value={attachCvId}
                  onChange={(e) => setAttachCvId(e.target.value)}
                  className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-xs text-[#F8FAFC]"
                >
                  <option value="">No CV PDF attached</option>
                  {savedCvs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} (.pdf)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">
                Load Saved Cover Letter into Body
              </label>
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#8B5CF6] shrink-0" />
                <select
                  value={selectedLetterId}
                  onChange={(e) => handleInsertCoverLetter(e.target.value)}
                  className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-xs text-[#F8FAFC]"
                >
                  <option value="">Select a saved cover letter...</option>
                  {savedLetters.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Recipient Email (To)</label>
            <input
              type="email"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="hiring@company.com"
              className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3.5 py-2 text-sm text-[#F8FAFC]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Application for Software Engineer — Your Name"
              className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3.5 py-2 text-sm text-[#F8FAFC]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Email Body</label>
            <textarea
              rows={12}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your application message or cover letter here..."
              className="w-full rounded-xl border border-[#273449] bg-[#0F172A] p-3.5 text-sm leading-relaxed text-[#F8FAFC]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={!subject.trim() && !body.trim()}
              onClick={() =>
                setPendingAction({
                  kind: 'draft',
                  to: to.trim(),
                  subject: subject.trim() || '(No Subject)',
                  body,
                  cvTitle: selectedCvObj?.title,
                })
              }
              className="inline-flex items-center gap-2 rounded-lg border border-[#273449] bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-[#F8FAFC] hover:border-[#6366F1] disabled:opacity-40"
            >
              <Save className="h-4 w-4 text-[#8B5CF6]" />
              <span>Save as Gmail Draft</span>
            </button>

            <button
              type="button"
              disabled={!to.trim() || !subject.trim() || !body.trim()}
              onClick={() =>
                setPendingAction({
                  kind: 'send',
                  to: to.trim(),
                  subject: subject.trim(),
                  body,
                  cvTitle: selectedCvObj?.title,
                  threadId: replyThreadId,
                })
              }
              className="inline-flex items-center gap-2 rounded-lg bg-[#6366F1] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              <span>Review & Send Email</span>
            </button>
          </div>
        </div>
      )}

      {/* Mandatory Confirmation Modal for Gmail Mutations / Deletions */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gmail-confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#273449] bg-[#151E30] p-6 space-y-4 shadow-2xl">
            <h3 id="gmail-confirm-title" className="text-lg font-semibold text-[#F8FAFC]">
              {pendingAction.kind === 'send'
                ? 'Confirm Sending Email'
                : pendingAction.kind === 'draft'
                  ? 'Save Gmail Draft?'
                  : 'Move Message to Trash?'}
            </h3>

            {pendingAction.kind === 'trash' ? (
              <p className="text-sm text-[#94A3B8]">
                Are you sure you want to move <strong className="text-[#F8FAFC]">&ldquo;{pendingAction.message.subject}&rdquo;</strong> from{' '}
                <span className="text-[#F8FAFC]">{pendingAction.message.from}</span> to Gmail Trash?
              </p>
            ) : (
              <div className="space-y-2 rounded-xl border border-[#273449] bg-[#0F172A] p-4 text-xs text-[#94A3B8]">
                <div>
                  <span className="font-semibold text-[#F8FAFC]">To:</span> {pendingAction.to || '(No recipient)'}
                </div>
                <div>
                  <span className="font-semibold text-[#F8FAFC]">Subject:</span> {pendingAction.subject}
                </div>
                {pendingAction.cvTitle && (
                  <div>
                    <span className="font-semibold text-[#F8FAFC]">Attachment:</span> {pendingAction.cvTitle}.pdf
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={mutating}
                onClick={() => setPendingAction(null)}
                className="rounded-lg border border-[#273449] bg-[#0F172A] px-4 py-2 text-xs font-medium text-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={executeConfirmedAction}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
                  pendingAction.kind === 'trash'
                    ? 'bg-[#EF4444] hover:bg-[#DC2626]'
                    : 'bg-[#6366F1] hover:bg-[#4F46E5]'
                }`}
              >
                {mutating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>
                  {pendingAction.kind === 'send'
                    ? 'Confirm & Send'
                    : pendingAction.kind === 'draft'
                      ? 'Confirm & Save Draft'
                      : 'Confirm Move to Trash'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
