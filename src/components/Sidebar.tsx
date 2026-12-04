import React from 'react';
import {
  BookOpen,
  FilePlus2,
  FileSearch,
  FileText,
  FolderOpen,
  HelpCircle,
  Home,
  Inbox,
  Info,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Mail,
  MessageSquare,
  Settings,
  Target,
  X,
} from 'lucide-react';
import type { AppPage, UserProfile } from '../types/cv';

interface SidebarProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  user: UserProfile | null;
  onSignOut: () => void;
  onOpenAuth: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: AppPage; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'create-cv', label: 'Create CV', icon: FilePlus2 },
  { id: 'templates', label: 'CV Templates', icon: LayoutTemplate },
  { id: 'analyzer', label: 'AI CV Analyzer', icon: FileSearch },
  { id: 'ats', label: 'ATS Checker', icon: Target },
  { id: 'cover-letter', label: 'Cover Letter', icon: Mail },
  { id: 'chat', label: 'AI Assistant Chat', icon: MessageSquare },
  { id: 'gmail', label: 'Gmail Applications', icon: Inbox },
  { id: 'documents', label: 'My Documents', icon: FolderOpen },
];

const SECONDARY_ITEMS: Array<{ id: AppPage; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'about', label: 'About', icon: Info },
  { id: 'help', label: 'Help & Support', icon: HelpCircle },
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  onNavigate,
  user,
  onSignOut,
  onOpenAuth,
  mobileOpen,
  onCloseMobile,
}) => {
  const handleSelect = (page: AppPage) => {
    onNavigate(page);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0F172A] border-r border-[#273449] w-64">
      <div>
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#273449]">
          <button
            type="button"
            onClick={() => handleSelect('landing')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6366F1] text-white">
              <FileText className="h-4 w-4" />
            </div>
            <span className="font-display text-base font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap">
              AI CV Helper
            </span>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden rounded-lg p-1 text-[#94A3B8] hover:text-[#F8FAFC]"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1" aria-label="Workspace navigation">
          <button
            type="button"
            onClick={() => handleSelect('landing')}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#94A3B8] hover:bg-[#151E30] hover:text-[#F8FAFC] transition-colors whitespace-nowrap"
          >
            <Home className="h-4 w-4 shrink-0" />
            <span>Home</span>
          </button>

          <div className="my-2 border-t border-[#273449]/70" />

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#6366F1]/15 text-[#F8FAFC] border border-[#6366F1]/40'
                    : 'text-[#94A3B8] hover:bg-[#151E30] hover:text-[#F8FAFC] border border-transparent'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#6366F1]' : ''}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <div className="my-2 border-t border-[#273449]/70" />

          {SECONDARY_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#6366F1]/15 text-[#F8FAFC] border border-[#6366F1]/40'
                    : 'text-[#94A3B8] hover:bg-[#151E30] hover:text-[#F8FAFC] border border-transparent'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#6366F1]' : ''}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#273449] p-4">
        {user ? (
          <div className="space-y-3">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-[#F8FAFC]">{user.name}</div>
              <div className="truncate text-xs text-[#94A3B8]">
                {user.isGuest ? 'Guest Workspace' : user.email}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {user.isGuest && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="flex-1 rounded-lg bg-[#6366F1] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#4F46E5] transition-colors whitespace-nowrap"
                >
                  Save Account
                </button>
              )}
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#273449] bg-[#151E30] px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition-colors whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#6366F1] px-3 py-2 text-sm font-medium text-white hover:bg-[#4F46E5] transition-colors"
          >
            <BookOpen className="h-4 w-4" />
            <span>Sign In / Start</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 no-print">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-black/65" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
