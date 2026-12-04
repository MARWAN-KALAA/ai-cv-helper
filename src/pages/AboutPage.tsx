import React from 'react';
import { FileCheck2, ShieldCheck, Sparkles } from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">About AI CV Helper</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Build a Better CV. Get Better Opportunities.
        </p>
      </div>

      <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-6 space-y-4">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">Our Purpose</h2>
        <p className="text-sm leading-relaxed text-[#94A3B8]">
          AI CV Helper is built for students, first-time applicants, experienced professionals, freelancers, and career changers who want clear, ATS-friendly CVs and honest writing support without cluttered tools or fabricated claims.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-5">
          <Sparkles className="h-5 w-5 text-[#6366F1]" />
          <h3 className="mt-3 text-base font-semibold text-[#F8FAFC]">Truthful AI Editing</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
            Every rewrite, summary, cover letter, and ATS recommendation works strictly from facts you supply—never inventing degrees, roles, or metrics.
          </p>
        </div>

        <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-5">
          <FileCheck2 className="h-5 w-5 text-[#22C55E]" />
          <h3 className="mt-3 text-base font-semibold text-[#F8FAFC]">Selectable-Text PDFs</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
            Generated A4 PDF documents use vector typography rather than flattened screenshots so recruiters and parsing tools can read every line accurately.
          </p>
        </div>

        <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-5">
          <ShieldCheck className="h-5 w-5 text-[#8B5CF6]" />
          <h3 className="mt-3 text-base font-semibold text-[#F8FAFC]">Privacy & Control</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
            API keys stay strictly on the server, uploaded files are parsed in memory without execution, and you can delete saved documents or account data at any time.
          </p>
        </div>
      </div>
    </div>
  );
};
