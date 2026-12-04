export type TemplateId =
  | 'modern-professional'
  | 'minimal-clean'
  | 'corporate'
  | 'creative'
  | 'student-cv'
  | 'developer-cv'
  | 'academic-cv'
  | 'executive-cv';

export type CvFontFamily = 'sans' | 'display' | 'serif' | 'mono';
export type CvFontSize = 'sm' | 'md' | 'lg';
export type CvLayoutMode = 'one-column' | 'two-column';

export type CvSectionKey =
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'projects'
  | 'additional';

export interface PersonalInfo {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  portfolioUrl: string;
  photoDataUrl: string;
}

export interface WorkExperienceItem {
  id: string;
  jobTitle: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  responsibilities: string;
  achievements: string;
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startDate: string;
  graduationDate: string;
  achievements: string;
}

export interface SkillsSection {
  technical: string[];
  soft: string[];
  languages: string[];
  certifications: string[];
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  technologies: string;
  url: string;
}

export interface AdditionalSection {
  volunteer: string[];
  awards: string[];
  courses: string[];
  interests: string[];
}

export interface CvData {
  personal: PersonalInfo;
  summary: string;
  experience: WorkExperienceItem[];
  education: EducationItem[];
  skills: SkillsSection;
  projects: ProjectItem[];
  additional: AdditionalSection;
}

export interface CvDocument {
  id: string;
  userId: string;
  title: string;
  templateId: TemplateId;
  accentColor: string;
  fontFamily: CvFontFamily;
  fontSize: CvFontSize;
  layoutMode: CvLayoutMode;
  sectionOrder: CvSectionKey[];
  data: CvData;
  completionScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface CoverLetter {
  id: string;
  userId: string;
  cvId: string | null;
  title: string;
  jobTitle: string;
  companyName: string;
  tone: string;
  jobDescription: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface CvAnalysisReport {
  overallScore: number;
  summaryFeedback: string;
  experienceFeedback: string;
  skillsFeedback: string;
  educationFeedback: string;
  formattingFeedback: string;
  strengths: string[];
  areasToImprove: string[];
  grammarIssues: string[];
  missingSections: string[];
  recommendations: string[];
  disclaimer: string;
}

export interface AtsReport {
  compatibilityScore: number;
  matchedKeywords: string[];
  missingRelevantKeywords: string[];
  jobTitleRelevance: string;
  experienceRelevance: string;
  sectionStructure: string;
  readability: string;
  formattingRisks: string[];
  recommendedEdits: string[];
  disclaimer: string;
}

export interface SavedAnalysisRecord {
  id: string;
  reportType: 'cv_analysis' | 'ats_check';
  sourceFilename: string;
  jobTitle: string;
  overallScore: number;
  report: CvAnalysisReport | AtsReport;
  createdAt: string;
}

export interface ChatConversation {
  id: string;
  title: string;
  attachedCvId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  isGuest: boolean;
  createdAt: string;
}

export interface UserSettings {
  defaultTemplate: TemplateId;
  defaultAccent: string;
  defaultFont: CvFontFamily;
  defaultFontSize: CvFontSize;
  targetRole: string;
  aiTone: string;
}

export interface ActivityLog {
  id: string;
  actionType: string;
  summary: string;
  createdAt: string;
}

export type AppPage =
  | 'landing'
  | 'dashboard'
  | 'create-cv'
  | 'templates'
  | 'analyzer'
  | 'ats'
  | 'cover-letter'
  | 'chat'
  | 'gmail'
  | 'documents'
  | 'settings'
  | 'about'
  | 'help';
