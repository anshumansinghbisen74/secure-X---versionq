import React, { useState, useEffect } from 'react';
import {
  Bell,
  ShieldCheck,
  ShieldAlert,
  Flame,
  CheckCircle,
  Clock,
  AlertTriangle,
  Trash2,
  Check,
  RefreshCw,
  Lock,
  ArrowLeft,
} from 'lucide-react';
import { AuditEvent, NotificationItem } from '../types';

interface AuditNotificationsViewProps {
  senderId: string;
  token?: string;
  onRefreshBadge?: () => void;
  onClose?: () => void;
}

export const AuditNotificationsView: React.FC<AuditNotificationsViewProps> = ({
  senderId,
  token,
  onRefreshBadge,
  onClose,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'notifications' | 'audit'>('notifications');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const getHeaders = () => {
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const headers = getHeaders();
      const [notifRes, auditRes] = await Promise.all([
        fetch('/api/notifications', { headers }),
        fetch('/api/audit', { headers }),
      ]);

      if (notifRes.ok) {
        const notifData = await notifRes.json();
        setNotifications(notifData.notifications || []);
      }
      if (auditRes.ok) {
        const auditData = await auditRes.json();
        setAuditEvents(auditData.events || []);
      }
      if (onRefreshBadge) onRefreshBadge();
    } catch (err) {
      console.error('Error loading audit data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 3000);
    return () => clearInterval(interval);
  }, [senderId, token]);

  const handleMarkAllRead = async () => {
    try {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: getHeaders(),
      });
      fetchData();
    } catch (err) {
      console.error('Error marking notifications as read:', err);
    }
  };

  const handleClearNotifications = async () => {
    try {
      await fetch('/api/notifications', {
        method: 'DELETE',
        headers: getHeaders(),
      });
      fetchData();
    } catch (err) {
      console.error('Error clearing notifications:', err);
    }
  };

  const getEventIcon = (type: AuditEvent['eventType']) => {
    switch (type) {
      case 'ACCESS_SUCCESS':
        return <ShieldCheck className="w-4 h-4 text-emerald-400" />;
      case 'FAILED_PASSWORD':
        return <ShieldAlert className="w-4 h-4 text-red-400" />;
      case 'SHARE_CREATED':
        return <Lock className="w-4 h-4 text-cyan-400" />;
      case 'AUTO_PURGED_EXPIRED':
      case 'AUTO_PURGED_MAX_VIEWS':
      case 'MANUAL_REVOKED':
        return <Flame className="w-4 h-4 text-amber-400" />;
      default:
        return <CheckCircle className="w-4 h-4 text-slate-400" />;
    }
  };

  return (
    <div className="flex-1 flex flex-col p-4 overflow-y-auto">
      {/* Header with Immersive UI Styling */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-cyan-400 border border-white/10 transition cursor-pointer shrink-0"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-widest">
                Live Telemetry
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            </div>
            <h2 className="text-base font-extrabold text-white tracking-tight flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-cyan-400" />
              <span>Audit & Access Alerts</span>
            </h2>
            <p className="text-xs text-slate-400">
              Real-time security telemetry and decryption audit logs
            </p>
          </div>
        </div>

        <button
          onClick={fetchData}
          className="p-2 rounded-xl bg-white/5 border border-white/10 text-slate-300 hover:text-cyan-400 transition cursor-pointer shrink-0"
          title="Refresh"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Sub Tabs */}
      <div className="flex bg-slate-900/90 border border-slate-800 p-1 rounded-2xl mb-4 text-xs">
        <button
          onClick={() => setActiveSubTab('notifications')}
          className={`flex-1 py-2 rounded-xl font-bold uppercase tracking-wider text-[10px] transition ${
            activeSubTab === 'notifications'
              ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-900 shadow-[0_2px_10px_rgba(34,211,238,0.3)]'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Alerts ({notifications.filter((n) => !n.read).length} new)
        </button>
        <button
          onClick={() => setActiveSubTab('audit')}
          className={`flex-1 py-2 rounded-xl font-bold uppercase tracking-wider text-[10px] transition ${
            activeSubTab === 'audit'
              ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-900 shadow-[0_2px_10px_rgba(34,211,238,0.3)]'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Full Audit Log ({auditEvents.length})
        </button>
      </div>

      {/* Tab 1: Notifications */}
      {activeSubTab === 'notifications' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between mb-2 text-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Recent Access Events</span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleMarkAllRead}
                className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-bold uppercase tracking-wider cursor-pointer"
              >
                <Check className="w-3 h-3" />
                <span>Mark All Read</span>
              </button>
              <button
                onClick={handleClearNotifications}
                className="text-[10px] text-slate-400 hover:text-slate-200 flex items-center gap-1 font-bold uppercase tracking-wider cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 pb-6">
            {notifications.length === 0 ? (
              <div className="bg-slate-800/40 border border-slate-700/70 rounded-3xl p-8 text-center backdrop-blur-sm">
                <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-3">
                  <Bell className="w-6 h-6 text-slate-500" />
                </div>
                <h4 className="text-xs font-bold text-white mb-1 uppercase tracking-wider">
                  No alerts recorded
                </h4>
                <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                  You will receive real-time notifications whenever someone decrypts or fails to access your shared files.
                </p>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 rounded-2xl border transition-all backdrop-blur-sm ${
                    !n.read
                      ? 'bg-slate-800/60 border-cyan-400/60 shadow-[0_0_15px_rgba(34,211,238,0.15)] ring-1 ring-cyan-500/30'
                      : 'bg-slate-800/30 border-slate-700/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      {n.type === 'alert' && (
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      )}
                      {n.type === 'success' && (
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                      {n.type === 'warning' && (
                        <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      )}
                      <span className="truncate">{n.title}</span>
                    </h4>
                    <span className="text-[9px] text-slate-400 font-mono whitespace-nowrap">
                      {new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">{n.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Full Audit Trail */}
      {activeSubTab === 'audit' && (
        <div className="flex-1 overflow-y-auto space-y-2.5 pb-6">
          {auditEvents.length === 0 ? (
            <div className="bg-slate-800/40 border border-slate-700/70 rounded-3xl p-8 text-center backdrop-blur-sm">
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-3">
                <Clock className="w-6 h-6 text-slate-500" />
              </div>
              <h4 className="text-xs font-bold text-white mb-1 uppercase tracking-wider">
                Audit Trail Empty
              </h4>
              <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                All cryptographic uploads and decryption attempts will be logged with IP and tamper checks here.
              </p>
            </div>
          ) : (
            auditEvents.map((evt) => (
              <div
                key={evt.id}
                className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-3 text-xs backdrop-blur-sm shadow-md"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="p-1.5 rounded-xl bg-slate-900 border border-slate-700/80">
                      {getEventIcon(evt.eventType)}
                    </div>
                    <span className="font-bold text-white truncate">
                      {evt.fileName}
                    </span>
                  </div>

                  <span className="text-[9px] text-slate-400 font-mono">
                    {new Date(evt.timestamp).toLocaleTimeString()}
                  </span>
                </div>

                <div className="bg-slate-900/80 rounded-xl p-2.5 text-[10px] text-slate-400 border border-slate-700/50 space-y-1.5">
                  <p className="text-slate-200">{evt.details}</p>
                  <div className="flex items-center justify-between text-slate-400 pt-1 border-t border-slate-800/80 font-mono text-[9px]">
                    <span>IP: {evt.ipAddress}</span>
                    <span className="truncate max-w-[150px]">{evt.userAgent}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
