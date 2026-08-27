import React, { useState, useEffect } from 'react';
import { MobileFrame } from './components/MobileFrame';
import { Navigation, TabType } from './components/Navigation';
import { LandingView } from './components/LandingView';
import { AuthView } from './components/AuthView';
import { UploadShareView } from './components/UploadShareView';
import { MyFilesView } from './components/MyFilesView';
import { SenderVaultView } from './components/SenderVaultView';
import { ProfileView } from './components/ProfileView';
import { QRScannerView } from './components/QRScannerView';
import { AuditNotificationsView } from './components/AuditNotificationsView';
import { SecureReceiverView } from './components/SecureReceiverView';
import { QRShareModal } from './components/QRShareModal';
import { FileShareMetadata, NotificationItem, UserSession } from './types';
import { parseQRSharePayload } from './utils/qr';

export default function App() {
  // User Session (persisted in localStorage)
  const [userSession, setUserSession] = useState<UserSession | null>(() => {
    try {
      const saved = localStorage.getItem('secureshare_user_session');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to load session:', e);
    }
    return null;
  });

  // Auth screen state
  const [showAuthScreen, setShowAuthScreen] = useState<boolean>(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'signup'>('login');

  // Scanner & Audit Log modal states
  const [showScannerModal, setShowScannerModal] = useState<boolean>(false);
  const [showAuditModal, setShowAuditModal] = useState<boolean>(false);

  // Active home tab (Send File, My Files, Shared Files, Profile)
  const [activeTab, setActiveTab] = useState<TabType>('send');

  // Active receiver state (Direct Link / QR Scan / ID Decryption)
  const [receivingShareId, setReceivingShareId] = useState<string | null>(null);
  const [receivingPassword, setReceivingPassword] = useState<string | undefined>(undefined);

  // Active QR share modal state
  const [activeQRShare, setActiveQRShare] = useState<FileShareMetadata | null>(null);
  const [activeQRPassword, setActiveQRPassword] = useState<string>('');

  // Badges & Telemetry
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [activeSharesCount, setActiveSharesCount] = useState<number>(0);

  const senderId = userSession?.userId || 'vault_local_user';

  // Check URL path and hash for direct receiver links (e.g. /s/xyz, /#receive/xyz?pwd=abc, or /?share=xyz)
  useEffect(() => {
    const handleUrlChange = () => {
      const fullUrl = window.location.href;
      const parsed = parseQRSharePayload(fullUrl);
      if (parsed && parsed.shareId) {
        setReceivingShareId(parsed.shareId);
        setReceivingPassword(parsed.password);
        return;
      }

      const hash = window.location.hash;
      if (hash && hash.length > 1) {
        const parsedHash = parseQRSharePayload(hash);
        if (parsedHash && parsedHash.shareId) {
          setReceivingShareId(parsedHash.shareId);
          setReceivingPassword(parsedHash.password);
        }
      }
    };

    handleUrlChange();
    window.addEventListener('hashchange', handleUrlChange);
    window.addEventListener('popstate', handleUrlChange);
    return () => {
      window.removeEventListener('hashchange', handleUrlChange);
      window.removeEventListener('popstate', handleUrlChange);
    };
  }, []);

  // Check stored auth session on startup
  useEffect(() => {
    if (userSession?.token) {
      fetch('/api/auth/me', {
        headers: {
          Authorization: `Bearer ${userSession.token}`,
        },
      })
        .then((res) => {
          if (!res.ok) {
            // Token expired or invalid, log out
            localStorage.removeItem('secureshare_user_session');
            setUserSession(null);
          } else {
            return res.json().then((data) => {
              if (data.user) {
                setUserSession((prev) => (prev ? { ...prev, ...data.user } : null));
              }
            });
          }
        })
        .catch(() => {
          // Network hiccup - preserve session
        });
    }
  }, []);

  // Poll notifications count & active shares
  const refreshBadges = async () => {
    try {
      const headers: Record<string, string> = {};
      if (userSession?.token) {
        headers['Authorization'] = `Bearer ${userSession.token}`;
      }
      const [notifRes, statusRes] = await Promise.all([
        fetch('/api/notifications', { headers }),
        fetch('/api/status'),
      ]);

      if (notifRes.ok) {
        const data = await notifRes.json();
        const unread = (data.notifications || []).filter((n: NotificationItem) => !n.read).length;
        setUnreadCount(unread);
      }

      if (statusRes.ok) {
        const data = await statusRes.json();
        setActiveSharesCount(data.activeSharesCount || 0);
      }
    } catch (err) {
      console.warn('Failed to refresh badges:', err);
    }
  };

  useEffect(() => {
    refreshBadges();
    const interval = setInterval(refreshBadges, 5000);
    return () => clearInterval(interval);
  }, [userSession?.token]);

  // Handler when file is encrypted and uploaded
  const handleUploadSuccess = (share: FileShareMetadata, password: string) => {
    setActiveQRShare(share);
    setActiveQRPassword(password);
    refreshBadges();
  };

  // Handler when QR is scanned
  const handleScanSuccess = (shareId: string, password?: string) => {
    setShowScannerModal(false);
    setReceivingShareId(shareId);
    setReceivingPassword(password);
  };

  // Handler to open receiver view from anywhere
  const handleOpenReceiver = (shareId: string, password?: string) => {
    setActiveQRShare(null);
    setShowScannerModal(false);
    setReceivingShareId(shareId);
    setReceivingPassword(password);
  };

  // Log Out Handler
  const handleLogout = () => {
    localStorage.removeItem('secureshare_user_session');
    setUserSession(null);
    setShowAuthScreen(false);
    setActiveTab('send');
  };

  return (
    <MobileFrame isReceiving={!!receivingShareId}>
      {/* 1. If in Receiving mode, show the SecureReceiverView directly */}
      {receivingShareId ? (
        <SecureReceiverView
          shareId={receivingShareId}
          initialPassword={receivingPassword}
          onBackToMain={() => {
            setReceivingShareId(null);
            setReceivingPassword(undefined);
            window.location.hash = '';
          }}
        />
      ) : showScannerModal ? (
        /* 2. QR Camera Scanner View / Modal */
        <div className="flex-1 flex flex-col relative">
          <QRScannerView
            onScanSuccess={handleScanSuccess}
            onClose={() => setShowScannerModal(false)}
          />
        </div>
      ) : showAuditModal ? (
        /* 3. Security Audit & Telemetry View / Modal */
        <div className="flex-1 flex flex-col relative">
          <AuditNotificationsView
            senderId={senderId}
            token={userSession?.token}
            onRefreshBadge={refreshBadges}
            onClose={() => setShowAuditModal(false)}
          />
        </div>
      ) : !userSession && !showAuthScreen ? (
        /* 4. SecureShare Landing Page */
        <LandingView
          onOpenAuth={(mode) => {
            setAuthInitialMode(mode || 'login');
            setShowAuthScreen(true);
          }}
          onQuickDecrypt={(shareId, password) => handleOpenReceiver(shareId, password)}
          onOpenScanner={() => setShowScannerModal(true)}
        />
      ) : !userSession && showAuthScreen ? (
        /* 5. Login / Sign Up Screen (Saves locally) */
        <AuthView
          initialMode={authInitialMode}
          onLoginSuccess={(session) => {
            setUserSession(session);
            setShowAuthScreen(false);
          }}
          onBackToLanding={() => setShowAuthScreen(false)}
        />
      ) : (
        /* 6. Home Screen with 4 Hubs: Send File, My Files, Shared Files, Profile */
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Active Tab Component */}
          {activeTab === 'send' && (
            <UploadShareView
              onUploadSuccess={handleUploadSuccess}
              senderId={senderId}
              token={userSession?.token}
            />
          )}

          {activeTab === 'my-files' && (
            <MyFilesView
              onOpenReceiver={handleOpenReceiver}
              onOpenScanner={() => setShowScannerModal(true)}
            />
          )}

          {activeTab === 'shared' && (
            <SenderVaultView
              senderId={senderId}
              token={userSession?.token}
              onOpenQR={(share) => {
                setActiveQRShare(share);
                setActiveQRPassword(share.passwordHint || 'Passkey Configured');
              }}
              onOpenReceiver={(shareId) => handleOpenReceiver(shareId)}
            />
          )}

          {activeTab === 'profile' && userSession && (
            <ProfileView
              userSession={userSession}
              onLogout={handleLogout}
              onOpenAuditLogs={() => setShowAuditModal(true)}
              unreadCount={unreadCount}
            />
          )}

          {/* Bottom 4-Hub Navigation Bar */}
          <Navigation
            activeTab={activeTab}
            onSelectTab={(tab) => {
              setActiveTab(tab);
            }}
            unreadCount={unreadCount}
            activeSharesCount={activeSharesCount}
          />
        </div>
      )}

      {/* QR Code & Multi-Channel Sharing Modal */}
      {activeQRShare && (
        <QRShareModal
          share={activeQRShare}
          password={activeQRPassword}
          onClose={() => setActiveQRShare(null)}
          onOpenReceiver={handleOpenReceiver}
        />
      )}
    </MobileFrame>
  );
}
