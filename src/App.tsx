import React, { useState } from 'react';
import { Menu } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { Sidebar } from './components/Sidebar';
import { apiRequest, setAuthToken } from './lib/api';
import { CV_TEMPLATES, DEFAULT_SECTION_ORDER, createEmptyCvData } from './lib/templates';
import { AboutPage } from './pages/AboutPage';
import { AnalyzerPage } from './pages/AnalyzerPage';
import { AtsCheckerPage } from './pages/AtsCheckerPage';
import { ChatPage } from './pages/ChatPage';
import { CoverLetterPage } from './pages/CoverLetterPage';
import { CreateCvPage } from './pages/CreateCvPage';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { GmailPage, type GmailPrefill } from './pages/GmailPage';
import { HelpSupportPage } from './pages/HelpSupportPage';
import { LandingPage } from './pages/LandingPage';
import { SettingsPage } from './pages/SettingsPage';
import { TemplatesPage } from './pages/TemplatesPage';
import type { AppPage, CvDocument, TemplateId, UserProfile, UserSettings } from './types/cv';

function buildDraftCv(templateId: TemplateId = 'modern-professional', settings?: UserSettings | null): CvDocument {
  const tpl = CV_TEMPLATES.find((t) => t.id === templateId) || CV_TEMPLATES[0];
  return {
    id: `draft-${crypto.randomUUID()}`,
    userId: '',
    title: 'Untitled CV',
    templateId: tpl.id,
    accentColor: settings?.defaultAccent || tpl.defaultAccent,
    fontFamily: settings?.defaultFont || tpl.defaultFont,
    fontSize: settings?.defaultFontSize || 'md',
    layoutMode: tpl.defaultLayout,
    sectionOrder: [...DEFAULT_SECTION_ORDER],
    data: createEmptyCvData(),
    completionScore: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export default function App() {
  const [page, setPage] = useState<AppPage>('landing');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings>({
    defaultTemplate: 'modern-professional',
    defaultAccent: '#6366F1',
    defaultFont: 'sans',
    defaultFontSize: 'md',
    targetRole: '',
    aiTone: 'professional',
  });
  const [activeCv, setActiveCv] = useState<CvDocument>(() => buildDraftCv());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [pendingPage, setPendingPage] = useState<AppPage | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [gmailPrefill, setGmailPrefill] = useState<GmailPrefill | null>(null);

  const openGmailWithPrefill = (prefill: GmailPrefill) => {
    setGmailPrefill(prefill);
    setPage('gmail');
  };

  const ensureWorkspaceSession = async (targetPage: AppPage, onReady?: () => void) => {
    if (user) {
      if (onReady) onReady();
      setPage(targetPage);
      return;
    }
    try {
      const res = await apiRequest<{ user: UserProfile; token: string; settings: UserSettings }>(
        '/api/auth/guest',
        { method: 'POST' },
      );
      setAuthToken(res.token);
      setUser(res.user);
      setSettings(res.settings);
      if (onReady) onReady();
      setPage(targetPage);
    } catch {
      setPendingPage(targetPage);
      setAuthModalOpen(true);
    }
  };

  const handleNavigate = (target: AppPage) => {
    const publicPages: AppPage[] = ['landing', 'templates', 'about', 'help'];
    if (publicPages.includes(target)) {
      setPage(target);
      return;
    }
    if (!user) {
      ensureWorkspaceSession(target);
      return;
    }
    setPage(target);
  };

  const handleUseTemplate = (templateId: TemplateId) => {
    const draft = buildDraftCv(templateId, settings);
    setActiveCv(draft);
    ensureWorkspaceSession('create-cv');
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setUser(null);
    setActiveCv(buildDraftCv());
    setPage('landing');
  };

  const renderWorkspaceContent = () => {
    switch (page) {
      case 'dashboard':
        return (
          <DashboardPage
            user={user}
            onNavigate={handleNavigate}
            onOpenCv={(cv) => {
              setActiveCv(cv);
              setPage('create-cv');
            }}
            onNewCv={() => {
              setActiveCv(buildDraftCv(settings.defaultTemplate, settings));
              setPage('create-cv');
            }}
          />
        );
      case 'create-cv':
        return (
          <CreateCvPage
            cv={activeCv}
            onChange={setActiveCv}
            onSaved={(saved) => setActiveCv(saved)}
          />
        );
      case 'templates':
        return <TemplatesPage onUseTemplate={handleUseTemplate} />;
      case 'analyzer':
        return <AnalyzerPage />;
      case 'ats':
        return <AtsCheckerPage />;
      case 'cover-letter':
        return <CoverLetterPage onSendViaGmail={openGmailWithPrefill} />;
      case 'chat':
        return <ChatPage />;
      case 'gmail':
        return <GmailPage prefill={gmailPrefill} onClearPrefill={() => setGmailPrefill(null)} />;
      case 'documents':
        return (
          <DocumentsPage
            onEditCv={(cv) => {
              setActiveCv(cv);
              setPage('create-cv');
            }}
            onNewCv={() => {
              setActiveCv(buildDraftCv(settings.defaultTemplate, settings));
              setPage('create-cv');
            }}
            onSendViaGmail={openGmailWithPrefill}
          />
        );
      case 'settings':
        return user ? (
          <SettingsPage
            user={user}
            settings={settings}
            onUpdated={(nextSettings, nextName) => {
              setSettings(nextSettings);
              setUser({ ...user, name: nextName });
            }}
            onPurged={(accountDeleted) => {
              if (accountDeleted) {
                handleSignOut();
              } else {
                setActiveCv(buildDraftCv(settings.defaultTemplate, settings));
                setPage('dashboard');
              }
            }}
          />
        ) : null;
      case 'about':
        return <AboutPage />;
      case 'help':
        return <HelpSupportPage />;
      default:
        return null;
    }
  };

  return (
    <>
      {page === 'landing' ? (
        <LandingPage
          onGetStarted={() => ensureWorkspaceSession('dashboard')}
          onAnalyzeClick={() => ensureWorkspaceSession('analyzer')}
          onUseTemplate={handleUseTemplate}
          onNavigate={handleNavigate}
        />
      ) : (
        <div className="flex min-h-screen bg-[#090D18] text-[#F8FAFC]">
          <Sidebar
            currentPage={page}
            onNavigate={handleNavigate}
            user={user}
            onSignOut={handleSignOut}
            onOpenAuth={() => setAuthModalOpen(true)}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />

          <div className="flex flex-1 flex-col min-w-0">
            <header className="no-print flex items-center justify-between border-b border-[#273449] bg-[#0F172A] px-4 py-3 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#273449] bg-[#151E30] px-3 py-1.5 text-xs font-medium text-[#F8FAFC]"
              >
                <Menu className="h-4 w-4" />
                <span>Menu</span>
              </button>
              <span className="font-display text-sm font-bold text-[#F8FAFC]">AI CV Helper</span>
              <button
                type="button"
                onClick={() => setPage('landing')}
                className="text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                Home
              </button>
            </header>

            <main className="flex-1 p-5 sm:p-8 max-w-[1440px] w-full mx-auto">
              {renderWorkspaceContent()}
            </main>
          </div>
        </div>
      )}

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => {
          setAuthModalOpen(false);
          setPendingPage(null);
        }}
        onAuthenticated={(loggedInUser, userSettings) => {
          setUser(loggedInUser);
          setSettings(userSettings);
          if (pendingPage) {
            setPage(pendingPage);
            setPendingPage(null);
          } else if (page === 'landing') {
            setPage('dashboard');
          }
        }}
      />

      <OfflineIndicator />
    </>
  );
}
