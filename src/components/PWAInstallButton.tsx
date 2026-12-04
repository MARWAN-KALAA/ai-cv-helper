import React, { useState } from 'react';
import { Download, Monitor, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall, usePlatformDetect } from '../hooks/usePWAInstall';

interface SmartInstallButtonProps {
  onNavigateHelp?: () => void;
  compact?: boolean;
}

export const SmartInstallButton: React.FC<SmartInstallButtonProps> = ({
  onNavigateHelp,
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const platform = usePlatformDetect();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const getLabel = () => {
    if (isInstallable) {
      if (platform === 'windows') return 'Install Web App (Windows)';
      if (platform === 'android') return 'Install App (Android PWA)';
      return 'Install App';
    }
    if (isIOS) return 'Install on iPhone / iPad';
    if (platform === 'windows') return 'Windows & PWA Setup';
    if (platform === 'android') return 'Android & PWA Setup';
    return 'Install / Desktop Setup';
  };

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center gap-2 rounded-lg border border-[#273449] bg-[#151E30] px-3 py-2 text-xs font-medium text-[#F8FAFC] hover:border-[#6366F1] transition-colors whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-2 rounded-lg border border-[#273449] bg-[#151E30] px-4 py-2.5 text-sm font-medium text-[#F8FAFC] hover:border-[#6366F1] transition-colors whitespace-nowrap shrink-0'
        }
      >
        {platform === 'android' || isIOS ? (
          <Smartphone className="h-4 w-4 text-[#8B5CF6]" />
        ) : (
          <Download className="h-4 w-4 text-[#6366F1]" />
        )}
        <span>{getLabel()}</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#273449] bg-[#151E30] p-6 text-[#F8FAFC] shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="install-guide-title" className="text-lg font-semibold text-[#F8FAFC]">
                  {isIOS ? 'Install on iPhone or iPad' : 'Install AI CV Helper'}
                </h3>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Detected platform: {platform.toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#0F172A] hover:text-[#F8FAFC]"
                aria-label="Close installation guide"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-5 space-y-3 text-sm text-[#94A3B8]">
                <p>
                  Safari on iOS installs web apps directly from the browser toolbar:
                </p>
                <ol className="list-decimal space-y-2 pl-5 text-[#F8FAFC]">
                  <li className="leading-relaxed">
                    Tap the <span className="inline-flex items-center gap-1 font-semibold text-[#6366F1]"><Share className="h-3.5 w-3.5" /> Share</span> button in Safari.
                  </li>
                  <li className="leading-relaxed">
                    Scroll down and select <strong className="text-[#F8FAFC]">Add to Home Screen</strong>.
                  </li>
                  <li className="leading-relaxed">
                    Tap <strong className="text-[#F8FAFC]">Add</strong> in the top corner to launch AI CV Helper full-screen.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="mt-5 space-y-4 text-sm text-[#94A3B8]">
                <div className="rounded-xl border border-[#273449] bg-[#0F172A] p-4">
                  <div className="flex items-center gap-2 font-semibold text-[#F8FAFC]">
                    <Monitor className="h-4 w-4 text-[#6366F1]" />
                    <span>Install via Browser (PWA)</span>
                  </div>
                  <p className="mt-1.5 leading-relaxed">
                    In Chrome or Edge, open your browser menu or address bar install icon and select <strong className="text-[#F8FAFC]">Install AI CV Helper</strong> for an offline-ready desktop or mobile app experience.
                  </p>
                </div>

                <div className="rounded-xl border border-[#273449] bg-[#0F172A] p-4">
                  <p className="font-semibold text-[#F8FAFC]">Native Windows (.exe) & Android (.apk) Packaging</p>
                  <p className="mt-1.5 leading-relaxed">
                    Pre-compiled binary installers are not hosted from this web preview environment. Complete Electron (<code className="text-[#8B5CF6]">desktop/</code>) and Capacitor Android (<code className="text-[#8B5CF6]">mobile/</code>) build configurations are included in the project repository.
                  </p>
                  {onNavigateHelp && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowGuideModal(false);
                        onNavigateHelp();
                      }}
                      className="mt-3 text-xs font-semibold text-[#6366F1] hover:underline"
                    >
                      View build instructions in Help & Support
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-lg bg-[#6366F1] px-4 py-2 text-sm font-medium text-white hover:bg-[#4F46E5] transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-[#F59E0B]/40 bg-[#151E30] px-3.5 py-2 text-xs font-medium text-[#F59E0B] shadow-lg no-print">
      <WifiOff className="h-3.5 w-3.5" />
      <span>Offline Mode — Reconnect to run AI tools or sync documents.</span>
    </div>
  );
};
