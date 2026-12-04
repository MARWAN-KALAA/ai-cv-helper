import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { ChatConversation, ChatMessage, CvDocument } from '../types/cv';

export const ChatPage: React.FC = () => {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConv, setActiveConv] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [cvs, setCvs] = useState<CvDocument[]>([]);
  const [attachedCvId, setAttachedCvId] = useState<string>('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    apiRequest<{ cvs: CvDocument[] }>('/api/cvs')
      .then((res) => setCvs(res.cvs))
      .catch(() => {});

    apiRequest<{ conversations: ChatConversation[] }>('/api/chat/conversations')
      .then(async (res) => {
        setConversations(res.conversations);
        if (res.conversations.length > 0) {
          await selectConversation(res.conversations[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, sending]);

  const selectConversation = async (id: string) => {
    setError(null);
    const res = await apiRequest<{ conversation: ChatConversation; messages: ChatMessage[] }>(
      `/api/chat/conversations/${id}/messages`,
    );
    setActiveConv(res.conversation);
    setMessages(res.messages);
    setAttachedCvId(res.conversation.attachedCvId || '');
  };

  const handleNewConversation = async () => {
    setError(null);
    try {
      const res = await apiRequest<{ conversation: ChatConversation; messages: ChatMessage[] }>(
        '/api/chat/conversations',
        {
          method: 'POST',
          body: JSON.stringify({
            title: 'New CV Consultation',
            attachedCvId: attachedCvId || null,
          }),
        },
      );
      setConversations((prev) => [res.conversation, ...prev]);
      setActiveConv(res.conversation);
      setMessages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create conversation.');
    }
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await apiRequest(`/api/chat/conversations/${id}`, { method: 'DELETE' });
      const remaining = conversations.filter((c) => c.id !== id);
      setConversations(remaining);
      if (activeConv?.id === id) {
        if (remaining.length > 0) {
          await selectConversation(remaining[0].id);
        } else {
          setActiveConv(null);
          setMessages([]);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete conversation.');
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    setError(null);
    const messageText = input.trim();
    setInput('');
    setSending(true);

    try {
      let conv = activeConv;
      if (!conv) {
        const created = await apiRequest<{ conversation: ChatConversation; messages: ChatMessage[] }>(
          '/api/chat/conversations',
          {
            method: 'POST',
            body: JSON.stringify({
              title: messageText.slice(0, 44),
              attachedCvId: attachedCvId || null,
            }),
          },
        );
        conv = created.conversation;
        setActiveConv(conv);
        setConversations((prev) => [conv!, ...prev]);
      }

      const res = await apiRequest<{
        userMessage: ChatMessage;
        assistantMessage: ChatMessage;
        conversation: ChatConversation;
      }>(`/api/chat/conversations/${conv.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          message: messageText,
          attachedCvId: attachedCvId || null,
        }),
      });

      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      setActiveConv(res.conversation);
      setConversations((prev) =>
        prev.map((c) => (c.id === res.conversation.id ? res.conversation : c)),
      );
    } catch (err) {
      setInput(messageText);
      setError(err instanceof Error ? err.message : 'AI assistant request failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">AI CV Assistant Chat</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Ask questions about CV structure, ATS feedback, bullet phrasing, or job applications.
          </p>
        </div>
        <button
          type="button"
          onClick={handleNewConversation}
          className="inline-flex items-center gap-2 rounded-lg bg-[#6366F1] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4F46E5]"
        >
          <Plus className="h-4 w-4" />
          <span>New Conversation</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 h-[640px]">
        {/* History Sidebar */}
        <div className="lg:col-span-4 rounded-2xl border border-[#273449] bg-[#151E30] p-4 flex flex-col">
          <div className="mb-3">
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">
              Share Saved CV Context (Optional)
            </label>
            <select
              value={attachedCvId}
              onChange={(e) => setAttachedCvId(e.target.value)}
              className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-xs text-[#F8FAFC]"
            >
              <option value="">Do not attach a CV</option>
              {cvs.map((c) => (
                <option key={c.id} value={c.id}>
                  Share: {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs font-semibold text-[#94A3B8] mb-2">Conversations</div>
          <div className="flex-1 space-y-1.5 overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="text-xs text-[#94A3B8] py-4">
                Start typing on the right or click &ldquo;New Conversation&rdquo;.
              </p>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs ${
                    activeConv?.id === conv.id
                      ? 'bg-[#6366F1]/15 text-[#F8FAFC] border border-[#6366F1]/40'
                      : 'bg-[#0F172A] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectConversation(conv.id)}
                    className="flex-1 truncate text-left"
                  >
                    {conv.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteConversation(conv.id)}
                    className="text-[#94A3B8] hover:text-[#EF4444]"
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="lg:col-span-8 rounded-2xl border border-[#273449] bg-[#151E30] flex flex-col overflow-hidden">
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center px-4">
                <MessageSquare className="h-10 w-10 text-[#6366F1]" />
                <h2 className="mt-3 text-base font-semibold text-[#F8FAFC]">
                  Ready to help with your CV & applications
                </h2>
                <p className="mt-1 max-w-md text-xs text-[#94A3B8]">
                  Ask how to tighten a summary, explain an ATS recommendation, or turn raw notes into clear achievements.
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#6366F1] text-white'
                        : 'border border-[#273449] bg-[#0F172A] text-[#F8FAFC]'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))
            )}
            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-[#273449] bg-[#0F172A] px-4 py-3 text-xs text-[#94A3B8]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6366F1]" />
                  <span>Thinking...</span>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="mx-5 mb-2 flex items-center gap-2 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSend} className="border-t border-[#273449] p-4 flex gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about CV wording, ATS keywords, or cover letters..."
              className="flex-1 rounded-xl border border-[#273449] bg-[#0F172A] px-4 py-2.5 text-sm text-[#F8FAFC] focus:border-[#6366F1] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
