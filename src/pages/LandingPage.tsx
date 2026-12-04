import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  FileCheck2,
  FileSearch,
  Layers,
  Mail,
  MessageSquare,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { CvPreview } from '../components/CvPreview';
import { SmartInstallButton } from '../components/PWAInstallButton';
import { CV_TEMPLATES, SAMPLE_LANDING_CV } from '../lib/templates';
import type { AppPage, TemplateId } from '../types/cv';

interface LandingPageProps {
  onGetStarted: () => void;
  onAnalyzeClick: () => void;
  onUseTemplate: (templateId: TemplateId) => void;
  onNavigate: (page: AppPage) => void;
}

const FAQS = [
  {
    q: 'Does AI CV Helper ever invent experience, degrees, or skills?',
    a: 'No. Every AI writer, summary generator, cover letter prompt, and ATS recommendation is strictly instructed to rely only on the facts, roles, and skills you supply.',
  },
  {
    q: 'What file formats are supported for CV analysis and ATS checks?',
    a: 'You can upload selectable-text PDF and DOCX resumes (up to 5 MB), or select any CV you have already built inside your workspace.',
  },
  {
    q: 'Are ATS compatibility scores a guarantee of passing an employer filter?',
    a: 'No. Scores are structured estimates comparing your text against a job description to help you spot missing keywords you genuinely possess and reduce formatting risks.',
  },
  {
    q: 'Can I install AI CV Helper on desktop or mobile?',
    a: 'Yes. Install it directly as a Progressive Web App from Chrome, Edge, Android, or iOS Safari. Complete Electron (.exe) and Capacitor Android (.apk) packaging configurations are also included in the repository.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onGetStarted,
  onAnalyzeClick,
  onUseTemplate,
  onNavigate,
}) => {
  const [selectedTemplateId, setSelectedTemplateId] = useState<TemplateId>('modern-professional');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const previewTemplateMeta =
    CV_TEMPLATES.find((t) => t.id === selectedTemplateId) || CV_TEMPLATES[0];

  const previewCv = {
    ...SAMPLE_LANDING_CV,
    templateId: selectedTemplateId,
    layoutMode: previewTemplateMeta.defaultLayout,
    fontFamily: previewTemplateMeta.defaultFont,
    accentColor: previewTemplateMeta.defaultAccent,
  };

  return (
    <div className="min-h-screen bg-[#090D18] text-[#F8FAFC]">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[#273449] bg-[#090D18]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0"
          >
            AI CV Helper
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#94A3B8]">
            <a href="#features" className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#templates" className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0">
              Templates
            </a>
            <a href="#faq" className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onGetStarted}
              className="rounded-lg bg-[#6366F1] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4F46E5] transition-colors whitespace-nowrap shrink-0"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="mx-auto max-w-7xl px-6 pt-14 pb-20 lg:pt-20">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-sm font-medium text-[#8B5CF6]">
              Build a Better CV. Get Better Opportunities.
            </p>
            <h1
              className="font-display font-bold tracking-tight text-[#F8FAFC] leading-[1.1]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', textWrap: 'balance' }}
            >
              Create a CV That Opens Doors.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[#94A3B8]">
              Draft clear, truthful resumes with guided AI editing, test compatibility against real job descriptions, generate tailored cover letters, and export clean A4 PDFs with selectable text.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 rounded-lg bg-[#6366F1] px-5 py-3 text-sm font-semibold text-white hover:bg-[#4F46E5] transition-colors whitespace-nowrap"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onAnalyzeClick}
                className="inline-flex items-center gap-2 rounded-lg border border-[#273449] bg-[#151E30] px-5 py-3 text-sm font-semibold text-[#F8FAFC] hover:border-[#6366F1] transition-colors whitespace-nowrap"
              >
                <FileSearch className="h-4 w-4 text-[#8B5CF6]" />
                <span>Analyze My CV</span>
              </button>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <SmartInstallButton onNavigateHelp={() => onNavigate('help')} />
              <span className="text-xs text-[#94A3B8]">
                A4 PDF export · 8 templates · Truthful AI guidance
              </span>
            </div>

            <div className="pt-4 overflow-hidden rounded-xl border border-[#273449] bg-[#0F172A]">
              <img
                src="/src/assets/images/hero_editorial_desk_1796073669681.jpg"
                alt="Editorial workspace desk with printed A4 CV document and laptop"
                referrerPolicy="no-referrer"
                className="h-44 w-full object-cover opacity-90"
              />
            </div>
          </div>

          {/* Live Professional CV Preview */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-4 sm:p-5 shadow-2xl">
              <div className="mb-3 flex items-center justify-between text-xs text-[#94A3B8]">
                <span>Live A4 Preview · {previewTemplateMeta.name}</span>
                <button
                  type="button"
                  onClick={() => onUseTemplate(selectedTemplateId)}
                  className="font-semibold text-[#6366F1] hover:underline whitespace-nowrap"
                >
                  Use This Template
                </button>
              </div>
              <div className="max-h-[580px] overflow-y-auto rounded-lg border border-[#273449]">
                <CvPreview cv={previewCv} compact />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Section */}
      <section id="features" className="border-t border-[#273449] bg-[#0F172A] py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#F8FAFC]">
              Everything needed from first draft to final application
            </h2>
            <p className="mt-3 text-base text-[#94A3B8]">
              Designed for students, career changers, and experienced professionals who want clear formatting and honest feedback.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-6">
              <Layers className="h-5 w-5 text-[#6366F1]" />
              <h3 className="mt-4 text-lg font-semibold text-[#F8FAFC]">01. Guided 9-Step CV Builder</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                Capture work history, education, skills, projects, and optional sections with live A4 previews and AI bullet refinement.
              </p>
            </div>

            <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-6">
              <FileSearch className="h-5 w-5 text-[#8B5CF6]" />
              <h3 className="mt-4 text-lg font-semibold text-[#F8FAFC]">02. PDF & DOCX CV Analyzer</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                Upload an existing PDF or DOCX file to receive section-by-section feedback, grammar checks, and actionable clarity improvements.
              </p>
            </div>

            <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-6">
              <Target className="h-5 w-5 text-[#22C55E]" />
              <h3 className="mt-4 text-lg font-semibold text-[#F8FAFC]">03. ATS Keyword Checker</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                Compare your CV against a target job description to surface matched keywords, honest skill gaps, and formatting risks.
              </p>
            </div>

            <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-6">
              <Mail className="h-5 w-5 text-[#6366F1]" />
              <h3 className="mt-4 text-lg font-semibold text-[#F8FAFC]">04. Tailored Cover Letters</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                Generate role-specific cover letters grounded in your actual CV details, edit directly, and export to A4 PDF.
              </p>
            </div>

            <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-6">
              <MessageSquare className="h-5 w-5 text-[#8B5CF6]" />
              <h3 className="mt-4 text-lg font-semibold text-[#F8FAFC]">05. AI Career Assistant Chat</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                Ask questions about phrasing, interview preparation, or ATS feedback with optional access to your selected saved CV.
              </p>
            </div>

            <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-6">
              <ShieldCheck className="h-5 w-5 text-[#22C55E]" />
              <h3 className="mt-4 text-lg font-semibold text-[#F8FAFC]">06. Selectable-Text A4 PDFs</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                Download structured multi-page PDFs that keep text selectable for recruiters and automated parsing tools.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-t border-[#273449] bg-[#090D18] py-20">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-[#F8FAFC]">
            How it works
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="border-t border-[#273449] pt-5">
              <div className="font-mono-tabular text-sm font-semibold text-[#6366F1]">Step 01</div>
              <h3 className="mt-2 text-lg font-semibold text-[#F8FAFC]">Enter your facts or upload a CV</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                Start from scratch in the 9-step builder or upload an existing PDF/DOCX resume for instant review.
              </p>
            </div>
            <div className="border-t border-[#273449] pt-5">
              <div className="font-mono-tabular text-sm font-semibold text-[#8B5CF6]">Step 02</div>
              <h3 className="mt-2 text-lg font-semibold text-[#F8FAFC]">Refine wording & check ATS fit</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                Strengthen bullet points, fix grammar, and align phrasing truthfully with your target job description.
              </p>
            </div>
            <div className="border-t border-[#273449] pt-5">
              <div className="font-mono-tabular text-sm font-semibold text-[#22C55E]">Step 03</div>
              <h3 className="mt-2 text-lg font-semibold text-[#F8FAFC]">Customize template & export PDF</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                Switch across 8 layouts, adjust typography and accent color, and export a clean A4 PDF plus matching cover letter.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Templates Preview Section */}
      <section id="templates" className="border-t border-[#273449] bg-[#0F172A] py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-semibold tracking-tight text-[#F8FAFC]">
                8 Purpose-Built CV Templates
              </h2>
              <p className="mt-2 text-base text-[#94A3B8]">
                Select any template below to inspect its live layout or start building immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('templates')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#6366F1] hover:underline whitespace-nowrap"
            >
              <span>Browse Full Template Gallery</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CV_TEMPLATES.map((tpl) => {
              const active = selectedTemplateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplateId(tpl.id)}
                  className={`text-left rounded-xl border p-5 transition-colors ${
                    active
                      ? 'border-[#6366F1] bg-[#151E30]'
                      : 'border-[#273449] bg-[#090D18]/60 hover:border-[#6366F1]/50 hover:bg-[#151E30]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-semibold text-[#F8FAFC]">{tpl.name}</span>
                    <FileCheck2
                      className="h-4 w-4 shrink-0"
                      style={{ color: active ? '#6366F1' : '#64748B' }}
                    />
                  </div>
                  <div className="mt-1 text-xs text-[#94A3B8]">
                    {tpl.audience} · {tpl.defaultLayout === 'two-column' ? '2-Column' : '1-Column'}
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#94A3B8]">
                    {tpl.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="border-t border-[#273449] bg-[#090D18] py-20">
        <div className="mx-auto max-w-4xl px-6">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-[#F8FAFC]">
            Frequently Asked Questions
          </h2>
          <div className="mt-8 divide-y divide-[#273449] border-y border-[#273449]">
            {FAQS.map((item, index) => {
              const open = openFaq === index;
              return (
                <div key={item.q} className="py-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : index)}
                    className="flex w-full items-center justify-between gap-4 text-left"
                  >
                    <span className="text-base font-semibold text-[#F8FAFC]">{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#94A3B8] transition-transform ${
                        open ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {open && (
                    <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#273449] bg-[#0F172A] py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center">
          <div>
            <div className="font-display text-base font-bold text-[#F8FAFC]">AI CV Helper</div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Build a Better CV. Get Better Opportunities.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-[#94A3B8]">
            <button type="button" onClick={() => onNavigate('templates')} className="hover:text-[#F8FAFC]">
              Templates
            </button>
            <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#F8FAFC]">
              About
            </button>
            <button type="button" onClick={() => onNavigate('help')} className="hover:text-[#F8FAFC]">
              Help & Support
            </button>
            <button type="button" onClick={onGetStarted} className="font-semibold text-[#6366F1] hover:underline">
              Open Workspace
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
