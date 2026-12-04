import React, { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { CvPreview } from '../components/CvPreview';
import { CV_TEMPLATES, SAMPLE_LANDING_CV } from '../lib/templates';
import type { TemplateId } from '../types/cv';

interface TemplatesPageProps {
  onUseTemplate: (templateId: TemplateId) => void;
}

export const TemplatesPage: React.FC<TemplatesPageProps> = ({ onUseTemplate }) => {
  const [selected, setSelected] = useState<TemplateId>('modern-professional');
  const activeMeta = CV_TEMPLATES.find((t) => t.id === selected) || CV_TEMPLATES[0];

  const previewCv = {
    ...SAMPLE_LANDING_CV,
    templateId: selected,
    layoutMode: activeMeta.defaultLayout,
    fontFamily: activeMeta.defaultFont,
    accentColor: activeMeta.defaultAccent,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">CV Templates</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Inspect all 8 A4-formatted layouts. Accent color, font, size, and section order remain customizable inside the builder.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        <div className="xl:col-span-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1">
          {CV_TEMPLATES.map((tpl) => {
            const isSelected = tpl.id === selected;
            return (
              <div
                key={tpl.id}
                onClick={() => setSelected(tpl.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setSelected(tpl.id);
                }}
                className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                  isSelected
                    ? 'border-[#6366F1] bg-[#151E30]'
                    : 'border-[#273449] bg-[#0F172A] hover:border-[#6366F1]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#F8FAFC]">{tpl.name}</span>
                  {isSelected && <Check className="h-4 w-4 text-[#6366F1]" />}
                </div>
                <div className="mt-0.5 text-xs text-[#94A3B8]">
                  {tpl.audience} · {tpl.defaultLayout === 'two-column' ? 'Two-Column' : 'Single-Column'}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{tpl.description}</p>
                {isSelected && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUseTemplate(tpl.id);
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4F46E5]"
                  >
                    <span>Use This Template</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="xl:col-span-7 rounded-2xl border border-[#273449] bg-[#151E30] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F8FAFC]">{activeMeta.name}</h2>
              <p className="text-xs text-[#94A3B8]">
                {activeMeta.audience} · {activeMeta.defaultLayout === 'two-column' ? '2-Column A4' : '1-Column A4'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUseTemplate(activeMeta.id)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5]"
            >
              <span>Create CV with {activeMeta.name}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <CvPreview cv={previewCv} />
          </div>
        </div>
      </div>
    </div>
  );
};
