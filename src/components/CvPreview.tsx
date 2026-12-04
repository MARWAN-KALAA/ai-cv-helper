import React from 'react';
import { Globe, Linkedin, Mail, MapPin, Phone } from 'lucide-react';
import type { CvDocument, CvSectionKey } from '../types/cv';

interface CvPreviewProps {
  cv: CvDocument;
  compact?: boolean;
}

export const CvPreview: React.FC<CvPreviewProps> = ({ cv, compact = false }) => {
  const { data, templateId, accentColor, fontFamily, fontSize, layoutMode, sectionOrder } = cv;
  const accent = accentColor || '#4F46E5';

  const fontClass =
    fontFamily === 'serif'
      ? 'cv-font-serif'
      : fontFamily === 'mono'
        ? 'cv-font-mono'
        : fontFamily === 'display'
          ? 'cv-font-display'
          : 'cv-font-sans';

  const sizeScale =
    fontSize === 'sm' ? 'text-[10.5px]' : fontSize === 'lg' ? 'text-[12.5px]' : 'text-[11.5px]';

  const isTwoCol =
    layoutMode === 'two-column' &&
    templateId !== 'minimal-clean' &&
    templateId !== 'corporate' &&
    templateId !== 'academic-cv' &&
    templateId !== 'executive-cv';

  const isCentered =
    templateId === 'minimal-clean' || templateId === 'academic-cv' || templateId === 'executive-cv';

  const isDarkSidebar = templateId === 'modern-professional' || templateId === 'developer-cv';

  const hasContent = (key: CvSectionKey): boolean => {
    switch (key) {
      case 'summary':
        return Boolean(data.summary.trim());
      case 'experience':
        return data.experience.some((e) => e.jobTitle.trim() || e.company.trim());
      case 'education':
        return data.education.some((e) => e.institution.trim() || e.degree.trim());
      case 'skills':
        return (
          data.skills.technical.length > 0 ||
          data.skills.soft.length > 0 ||
          data.skills.languages.length > 0 ||
          data.skills.certifications.length > 0
        );
      case 'projects':
        return data.projects.some((p) => p.name.trim());
      case 'additional':
        return (
          data.additional.volunteer.length > 0 ||
          data.additional.awards.length > 0 ||
          data.additional.courses.length > 0 ||
          data.additional.interests.length > 0
        );
    }
  };

  const renderSectionHeading = (title: string) => {
    if (templateId === 'minimal-clean') {
      return (
        <h3 className="mb-2 border-b border-slate-200 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          {title}
        </h3>
      );
    }
    if (templateId === 'executive-cv' || templateId === 'academic-cv') {
      return (
        <h3
          className="mb-2 border-b-2 pb-1 text-[11px] font-bold uppercase tracking-[0.12em]"
          style={{ borderColor: accent, color: '#0F172A' }}
        >
          {title}
        </h3>
      );
    }
    return (
      <h3
        className="mb-2 border-b pb-1 text-[10.5px] font-bold uppercase tracking-[0.1em]"
        style={{ borderColor: `${accent}40`, color: accent }}
      >
        {title}
      </h3>
    );
  };

  const renderBullets = (text: string) => {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return null;
    return (
      <ul className="mt-1 space-y-0.5 pl-3.5 text-slate-700 list-disc">
        {lines.map((line, i) => (
          <li key={i} className="leading-relaxed">
            {line.replace(/^[•\-*]\s*/, '')}
          </li>
        ))}
      </ul>
    );
  };

  const renderMainSection = (key: CvSectionKey) => {
    if (!hasContent(key)) return null;

    if (key === 'summary') {
      return (
        <section key={key} className="cv-avoid-break">
          {renderSectionHeading('Professional Summary')}
          <p className="leading-relaxed text-slate-700 whitespace-pre-line">{data.summary}</p>
        </section>
      );
    }

    if (key === 'experience') {
      return (
        <section key={key}>
          {renderSectionHeading('Work Experience')}
          <div className="space-y-3">
            {data.experience
              .filter((e) => e.jobTitle.trim() || e.company.trim())
              .map((exp) => (
                <div key={exp.id} className="cv-avoid-break">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="font-bold text-slate-900">
                      {exp.jobTitle || 'Role'}
                      {exp.company && (
                        <span className="font-medium text-slate-600"> — {exp.company}</span>
                      )}
                    </div>
                    <span className="shrink-0 text-[10px] font-medium text-slate-500">
                      {[exp.startDate, exp.isCurrent ? 'Present' : exp.endDate].filter(Boolean).join(' – ')}
                    </span>
                  </div>
                  {exp.location && <div className="text-[10px] text-slate-500">{exp.location}</div>}
                  {renderBullets(exp.responsibilities)}
                  {renderBullets(exp.achievements)}
                </div>
              ))}
          </div>
        </section>
      );
    }

    if (key === 'education') {
      return (
        <section key={key}>
          {renderSectionHeading('Education')}
          <div className="space-y-2.5">
            {data.education
              .filter((e) => e.institution.trim() || e.degree.trim())
              .map((edu) => (
                <div key={edu.id} className="cv-avoid-break">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="font-bold text-slate-900">
                      {edu.degree}
                      {edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}
                    </div>
                    <span className="shrink-0 text-[10px] font-medium text-slate-500">
                      {[edu.startDate, edu.graduationDate].filter(Boolean).join(' – ')}
                    </span>
                  </div>
                  <div className="text-slate-600">{edu.institution}</div>
                  {edu.achievements && (
                    <p className="mt-0.5 text-[10.5px] text-slate-600">{edu.achievements}</p>
                  )}
                </div>
              ))}
          </div>
        </section>
      );
    }

    if (key === 'projects') {
      return (
        <section key={key}>
          {renderSectionHeading('Projects')}
          <div className="space-y-2.5">
            {data.projects
              .filter((p) => p.name.trim())
              .map((proj) => (
                <div key={proj.id} className="cv-avoid-break">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-bold text-slate-900">{proj.name}</span>
                    {proj.technologies && (
                      <span className="text-[10px] text-slate-500">{proj.technologies}</span>
                    )}
                  </div>
                  {proj.description && (
                    <p className="mt-0.5 leading-relaxed text-slate-700">{proj.description}</p>
                  )}
                  {proj.url && (
                    <div className="mt-0.5 text-[10px]" style={{ color: accent }}>
                      {proj.url}
                    </div>
                  )}
                </div>
              ))}
          </div>
        </section>
      );
    }

    if (key === 'skills' && !isTwoCol) {
      return (
        <section key={key} className="cv-avoid-break">
          {renderSectionHeading('Skills & Credentials')}
          <div className="grid grid-cols-1 gap-1.5 text-slate-700">
            {data.skills.technical.length > 0 && (
              <div>
                <span className="font-semibold text-slate-900">Technical: </span>
                {data.skills.technical.join(' · ')}
              </div>
            )}
            {data.skills.soft.length > 0 && (
              <div>
                <span className="font-semibold text-slate-900">Core Strengths: </span>
                {data.skills.soft.join(' · ')}
              </div>
            )}
            {data.skills.languages.length > 0 && (
              <div>
                <span className="font-semibold text-slate-900">Languages: </span>
                {data.skills.languages.join(' · ')}
              </div>
            )}
            {data.skills.certifications.length > 0 && (
              <div>
                <span className="font-semibold text-slate-900">Certifications: </span>
                {data.skills.certifications.join(' · ')}
              </div>
            )}
          </div>
        </section>
      );
    }

    if (key === 'additional' && !isTwoCol) {
      return (
        <section key={key} className="cv-avoid-break">
          {renderSectionHeading('Additional Information')}
          <div className="space-y-1 text-slate-700">
            {data.additional.volunteer.length > 0 && (
              <div>
                <span className="font-semibold text-slate-900">Volunteer: </span>
                {data.additional.volunteer.join(' · ')}
              </div>
            )}
            {data.additional.awards.length > 0 && (
              <div>
                <span className="font-semibold text-slate-900">Awards: </span>
                {data.additional.awards.join(' · ')}
              </div>
            )}
            {data.additional.courses.length > 0 && (
              <div>
                <span className="font-semibold text-slate-900">Courses: </span>
                {data.additional.courses.join(' · ')}
              </div>
            )}
            {data.additional.interests.length > 0 && (
              <div>
                <span className="font-semibold text-slate-900">Interests: </span>
                {data.additional.interests.join(' · ')}
              </div>
            )}
          </div>
        </section>
      );
    }

    return null;
  };

  const sidebarSkillsBlock = (darkText: boolean) => {
    const labelCls = darkText
      ? 'text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-300 mb-1.5'
      : 'text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-500 mb-1.5';
    const itemCls = darkText ? 'text-slate-200' : 'text-slate-700';

    return (
      <div className="space-y-4">
        {data.skills.technical.length > 0 && (
          <div>
            <div className={labelCls}>Technical Skills</div>
            <ul className={`space-y-0.5 text-[10.5px] ${itemCls}`}>
              {data.skills.technical.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}
        {data.skills.soft.length > 0 && (
          <div>
            <div className={labelCls}>Soft Skills</div>
            <ul className={`space-y-0.5 text-[10.5px] ${itemCls}`}>
              {data.skills.soft.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}
        {data.skills.languages.length > 0 && (
          <div>
            <div className={labelCls}>Languages</div>
            <ul className={`space-y-0.5 text-[10.5px] ${itemCls}`}>
              {data.skills.languages.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}
        {data.skills.certifications.length > 0 && (
          <div>
            <div className={labelCls}>Certifications</div>
            <ul className={`space-y-0.5 text-[10.5px] ${itemCls}`}>
              {data.skills.certifications.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}
        {(data.additional.volunteer.length > 0 ||
          data.additional.awards.length > 0 ||
          data.additional.courses.length > 0 ||
          data.additional.interests.length > 0) && (
          <div>
            <div className={labelCls}>Additional</div>
            <div className={`space-y-1 text-[10px] ${itemCls}`}>
              {data.additional.volunteer.length > 0 && (
                <p>Volunteer: {data.additional.volunteer.join(', ')}</p>
              )}
              {data.additional.awards.length > 0 && (
                <p>Awards: {data.additional.awards.join(', ')}</p>
              )}
              {data.additional.courses.length > 0 && (
                <p>Courses: {data.additional.courses.join(', ')}</p>
              )}
              {data.additional.interests.length > 0 && (
                <p>Interests: {data.additional.interests.join(', ')}</p>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className={`print-only-sheet bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden ${fontClass} ${sizeScale} ${
        compact ? 'rounded-xl' : 'rounded-sm'
      }`}
      style={{
        width: '100%',
        maxWidth: '794px',
        minHeight: compact ? 'auto' : '1123px',
      }}
    >
      {/* Top visual accent strip for Creative / Corporate / Executive */}
      {(templateId === 'creative' || templateId === 'corporate' || templateId === 'executive-cv') && (
        <div className="h-2.5 w-full" style={{ backgroundColor: accent }} />
      )}

      {isTwoCol ? (
        <div className="grid grid-cols-1 md:grid-cols-12 min-h-full">
          {/* Sidebar */}
          <aside
            className={`md:col-span-4 p-6 space-y-5 ${
              isDarkSidebar ? 'bg-[#0F172A] text-slate-100' : 'bg-slate-50 text-slate-900 border-r border-slate-200'
            }`}
          >
            {data.personal.photoDataUrl && (
              <div className="flex justify-start">
                <img
                  src={data.personal.photoDataUrl}
                  alt={data.personal.fullName || 'Profile portrait'}
                  referrerPolicy="no-referrer"
                  className="h-20 w-20 rounded-xl object-cover border-2"
                  style={{ borderColor: accent }}
                />
              </div>
            )}

            <div>
              <h2 className={`text-lg font-bold tracking-tight ${isDarkSidebar ? 'text-white' : 'text-slate-900'}`}>
                {data.personal.fullName || 'Your Full Name'}
              </h2>
              {data.personal.headline && (
                <p className="mt-0.5 text-xs font-medium" style={{ color: isDarkSidebar ? '#A5B4FC' : accent }}>
                  {data.personal.headline}
                </p>
              )}
            </div>

            <div className={`space-y-1.5 text-[10.5px] ${isDarkSidebar ? 'text-slate-300' : 'text-slate-600'}`}>
              {data.personal.email && (
                <div className="flex items-center gap-2 break-all">
                  <Mail className="h-3 w-3 shrink-0" style={{ color: isDarkSidebar ? '#818CF8' : accent }} />
                  <span>{data.personal.email}</span>
                </div>
              )}
              {data.personal.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-3 w-3 shrink-0" style={{ color: isDarkSidebar ? '#818CF8' : accent }} />
                  <span>{data.personal.phone}</span>
                </div>
              )}
              {data.personal.location && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-3 w-3 shrink-0" style={{ color: isDarkSidebar ? '#818CF8' : accent }} />
                  <span>{data.personal.location}</span>
                </div>
              )}
              {data.personal.linkedinUrl && (
                <div className="flex items-center gap-2 break-all">
                  <Linkedin className="h-3 w-3 shrink-0" style={{ color: isDarkSidebar ? '#818CF8' : accent }} />
                  <span>{data.personal.linkedinUrl}</span>
                </div>
              )}
              {data.personal.portfolioUrl && (
                <div className="flex items-center gap-2 break-all">
                  <Globe className="h-3 w-3 shrink-0" style={{ color: isDarkSidebar ? '#818CF8' : accent }} />
                  <span>{data.personal.portfolioUrl}</span>
                </div>
              )}
            </div>

            <div className={`border-t pt-4 ${isDarkSidebar ? 'border-slate-700/80' : 'border-slate-200'}`}>
              {sidebarSkillsBlock(isDarkSidebar)}
            </div>
          </aside>

          {/* Main Body */}
          <div className="md:col-span-8 p-7 space-y-5">
            {sectionOrder
              .filter((s) => s !== 'skills' && s !== 'additional')
              .map((sectionKey) => renderMainSection(sectionKey))}
          </div>
        </div>
      ) : (
        <div className="p-8 space-y-5">
          {/* Header */}
          <header
            className={`border-b border-slate-200 pb-4 ${
              isCentered ? 'text-center flex flex-col items-center' : 'flex items-start justify-between gap-4'
            }`}
          >
            <div className={isCentered ? 'flex flex-col items-center' : ''}>
              {data.personal.photoDataUrl && (
                <img
                  src={data.personal.photoDataUrl}
                  alt={data.personal.fullName || 'Profile portrait'}
                  referrerPolicy="no-referrer"
                  className="mb-3 h-16 w-16 rounded-full object-cover border border-slate-300"
                />
              )}
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                {data.personal.fullName || 'Your Full Name'}
              </h2>
              {data.personal.headline && (
                <p className="mt-0.5 text-sm font-medium" style={{ color: accent }}>
                  {data.personal.headline}
                </p>
              )}
              <div
                className={`mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] text-slate-600 ${
                  isCentered ? 'justify-center' : ''
                }`}
              >
                {[
                  data.personal.email,
                  data.personal.phone,
                  data.personal.location,
                  data.personal.linkedinUrl,
                  data.personal.portfolioUrl,
                ]
                  .filter(Boolean)
                  .map((item, idx, arr) => (
                    <React.Fragment key={idx}>
                      <span>{item}</span>
                      {idx < arr.length - 1 && <span aria-hidden="true">·</span>}
                    </React.Fragment>
                  ))}
              </div>
            </div>
          </header>

          {/* Main 1-column content */}
          <div className="space-y-5">
            {sectionOrder.map((sectionKey) => renderMainSection(sectionKey))}
          </div>
        </div>
      )}
    </div>
  );
};
