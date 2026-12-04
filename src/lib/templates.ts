import type {
  CvData,
  CvDocument,
  CvFontFamily,
  CvLayoutMode,
  CvSectionKey,
  TemplateId,
} from '../types/cv';

export interface TemplateMetadata {
  id: TemplateId;
  name: string;
  audience: string;
  description: string;
  defaultLayout: CvLayoutMode;
  defaultFont: CvFontFamily;
  defaultAccent: string;
}

export const CV_TEMPLATES: TemplateMetadata[] = [
  {
    id: 'modern-professional',
    name: 'Modern Professional',
    audience: 'Industry & Product',
    description: 'Two-column asymmetric layout with a dark slate sidebar for contact and skills.',
    defaultLayout: 'two-column',
    defaultFont: 'sans',
    defaultAccent: '#6366F1',
  },
  {
    id: 'minimal-clean',
    name: 'Minimal Clean',
    audience: 'Design & Editorial',
    description: 'Centered typographic header with generous whitespace and subtle hairline rules.',
    defaultLayout: 'one-column',
    defaultFont: 'display',
    defaultAccent: '#0F172A',
  },
  {
    id: 'corporate',
    name: 'Corporate',
    audience: 'Finance & Operations',
    description: 'Structured single-column hierarchy tailored for enterprise and consulting roles.',
    defaultLayout: 'one-column',
    defaultFont: 'sans',
    defaultAccent: '#1E40AF',
  },
  {
    id: 'creative',
    name: 'Creative',
    audience: 'Media & Brand',
    description: 'Distinctive top accent band with split skill columns and portfolio-first emphasis.',
    defaultLayout: 'two-column',
    defaultFont: 'display',
    defaultAccent: '#8B5CF6',
  },
  {
    id: 'student-cv',
    name: 'Student CV',
    audience: 'Graduates & Interns',
    description: 'Education, coursework, and academic projects prioritized cleanly above experience.',
    defaultLayout: 'one-column',
    defaultFont: 'sans',
    defaultAccent: '#0284C7',
  },
  {
    id: 'developer-cv',
    name: 'Developer CV',
    audience: 'Software & Engineering',
    description: 'Monospace technical metadata, stack grouping, and project architecture highlights.',
    defaultLayout: 'two-column',
    defaultFont: 'mono',
    defaultAccent: '#059669',
  },
  {
    id: 'academic-cv',
    name: 'Academic CV',
    audience: 'Research & Faculty',
    description: 'Classical serif typography designed for multi-page research, awards, and teaching records.',
    defaultLayout: 'one-column',
    defaultFont: 'serif',
    defaultAccent: '#334155',
  },
  {
    id: 'executive-cv',
    name: 'Executive CV',
    audience: 'Directors & VP',
    description: 'High-authority serif header with spacious executive summary and board-level polish.',
    defaultLayout: 'one-column',
    defaultFont: 'serif',
    defaultAccent: '#4338CA',
  },
];

export const DEFAULT_SECTION_ORDER: CvSectionKey[] = [
  'summary',
  'experience',
  'education',
  'skills',
  'projects',
  'additional',
];

export const SECTION_LABELS: Record<CvSectionKey, string> = {
  summary: 'Professional Summary',
  experience: 'Work Experience',
  education: 'Education',
  skills: 'Skills & Credentials',
  projects: 'Projects',
  additional: 'Additional Sections',
};

export function createEmptyCvData(): CvData {
  return {
    personal: {
      fullName: '',
      headline: '',
      email: '',
      phone: '',
      location: '',
      linkedinUrl: '',
      portfolioUrl: '',
      photoDataUrl: '',
    },
    summary: '',
    experience: [
      {
        id: crypto.randomUUID(),
        jobTitle: '',
        company: '',
        location: '',
        startDate: '',
        endDate: '',
        isCurrent: false,
        responsibilities: '',
        achievements: '',
      },
    ],
    education: [
      {
        id: crypto.randomUUID(),
        institution: '',
        degree: '',
        fieldOfStudy: '',
        startDate: '',
        graduationDate: '',
        achievements: '',
      },
    ],
    skills: {
      technical: [],
      soft: [],
      languages: [],
      certifications: [],
    },
    projects: [],
    additional: {
      volunteer: [],
      awards: [],
      courses: [],
      interests: [],
    },
  };
}

export const SAMPLE_LANDING_CV: CvDocument = {
  id: 'sample-preview',
  userId: 'preview',
  title: 'Elena Rostova — Senior Product Designer',
  templateId: 'modern-professional',
  accentColor: '#4F46E5',
  fontFamily: 'sans',
  fontSize: 'md',
  layoutMode: 'two-column',
  sectionOrder: DEFAULT_SECTION_ORDER,
  completionScore: 100,
  createdAt: '2026-01-15T10:00:00.000Z',
  updatedAt: '2026-01-15T10:00:00.000Z',
  data: {
    personal: {
      fullName: 'Elena Rostova',
      headline: 'Senior Product Designer',
      email: 'elena.rostova@example.com',
      phone: '+44 20 7946 0192',
      location: 'London, United Kingdom',
      linkedinUrl: 'linkedin.com/in/elenarostova',
      portfolioUrl: 'elenarostova.design',
      photoDataUrl: '/src/assets/images/sample_cv_portrait_1796073667614.jpg',
    },
    summary:
      'Product designer with 7 years of experience shaping B2B SaaS workflows, design systems, and accessible web applications. Led cross-functional discovery with engineering and product teams to simplify complex data interfaces.',
    experience: [
      {
        id: 'exp-1',
        jobTitle: 'Senior Product Designer',
        company: 'Northbridge Financial Systems',
        location: 'London, UK',
        startDate: 'Mar 2022',
        endDate: 'Present',
        isCurrent: true,
        responsibilities:
          'Owned end-to-end UX architecture for multi-currency treasury dashboards used by 42,000 finance teams.\nMaintained a 65-component Figma and React design system.',
        achievements:
          'Reduced onboarding completion time from 18 minutes to 6 minutes across enterprise workspaces.\nImproved WCAG AA contrast compliance across 140+ application screens.',
      },
      {
        id: 'exp-2',
        jobTitle: 'Product Designer',
        company: 'Camber Analytics',
        location: 'Manchester, UK',
        startDate: 'Jun 2019',
        endDate: 'Feb 2022',
        isCurrent: false,
        responsibilities:
          'Designed interactive report builders and user permission matrices for operations managers.',
        achievements: 'Conducted 50+ moderated usability sessions that informed three core product releases.',
      },
    ],
    education: [
      {
        id: 'edu-1',
        institution: 'University of Edinburgh',
        degree: 'B.Sc. (Hons)',
        fieldOfStudy: 'Interactive Media & Computing',
        startDate: '2015',
        graduationDate: '2019',
        achievements: 'First Class Honours · Capstone Distinction in Accessible Web Interfaces',
      },
    ],
    skills: {
      technical: ['Figma', 'Design Systems', 'HTML/CSS', 'Prototyping', 'WCAG Accessibility'],
      soft: ['Stakeholder Alignment', 'User Research', 'Design Critique'],
      languages: ['English (Native)', 'French (Conversational)'],
      certifications: ['NN/g UX Certification'],
    },
    projects: [
      {
        id: 'proj-1',
        name: 'OpenGrid Tokens',
        description: 'Open-source accessible color and spacing token specification for dark UI products.',
        technologies: 'Figma, JSON Tokens, CSS Variables',
        url: 'github.com/erostova/opengrid',
      },
    ],
    additional: {
      volunteer: ['ADPList Design Mentor (2023–Present)'],
      awards: [],
      courses: [],
      interests: ['Editorial Typography', 'Architectural Photography'],
    },
  },
};
