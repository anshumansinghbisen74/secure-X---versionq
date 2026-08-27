import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { FileShareMetadata, AuditEvent, NotificationItem } from '../src/types';
import { storage } from './storage';
import { hashPassword, comparePassword } from './auth';

const DATA_DIR = path.join(process.cwd(), 'data');
const METADATA_FILE = path.join(DATA_DIR, 'vault_metadata.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: number;
}

interface DatabaseState {
  users: Record<string, UserRecord>;
  shares: Record<string, FileShareMetadata>;
  auditEvents: AuditEvent[];
  notifications: NotificationItem[];
}

let dbState: DatabaseState = {
  users: {},
  shares: {},
  auditEvents: [],
  notifications: [],
};

function safeCompareStrings(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Load persistent data from JSON if present
function loadDatabase() {
  try {
    if (fs.existsSync(METADATA_FILE)) {
      const raw = fs.readFileSync(METADATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      dbState = {
        users: parsed.users || {},
        shares: parsed.shares || {},
        auditEvents: parsed.auditEvents || [],
        notifications: parsed.notifications || [],
      };
    }
  } catch (err) {
    console.error('Failed to load database JSON:', err);
  }

  // Pre-seed demo user if users list is empty
  const defaultDemoEmail = 'anshuman@securex.io';
  if (!dbState.users[defaultDemoEmail]) {
    dbState.users[defaultDemoEmail] = {
      id: 'user_anshuman_demo',
      email: defaultDemoEmail,
      name: 'Anshuman Singh',
      passwordHash: hashPassword('vault-pass-2026'),
      createdAt: Date.now(),
    };
    saveDatabase();
  }
}

// Save database state
function saveDatabase() {
  try {
    fs.writeFileSync(METADATA_FILE, JSON.stringify(dbState, null, 2));
  } catch (err) {
    console.error('Failed to save database JSON:', err);
  }
}

loadDatabase();

export const db = {
  // --- USER AUTHENTICATION ---
  createUser(email: string, name: string, passwordPlain: string): UserRecord {
    const normalizedEmail = email.trim().toLowerCase();
    if (dbState.users[normalizedEmail]) {
      throw new Error('User already exists with this email address.');
    }

    const userId = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const user: UserRecord = {
      id: userId,
      email: normalizedEmail,
      name: name.trim() || normalizedEmail.split('@')[0],
      passwordHash: hashPassword(passwordPlain),
      createdAt: Date.now(),
    };

    dbState.users[normalizedEmail] = user;
    saveDatabase();
    return user;
  },

  getUserByEmail(email: string): UserRecord | null {
    const normalizedEmail = email.trim().toLowerCase();
    return dbState.users[normalizedEmail] || null;
  },

  getUserById(id: string): UserRecord | null {
    const users = Object.values(dbState.users);
    return users.find((u) => u.id === id) || null;
  },

  verifyUserPassword(email: string, passwordPlain: string): UserRecord | null {
    const user = this.getUserByEmail(email);
    if (!user) return null;
    const isValid = comparePassword(passwordPlain, user.passwordHash);
    return isValid ? user : null;
  },

  // --- SHARE MANAGEMENT ---
  createShare(share: FileShareMetadata, ip = '127.0.0.1', userAgent = 'Unknown') {
    dbState.shares[share.id] = share;
    
    // Add audit event
    const audit: AuditEvent = {
      id: crypto.randomUUID(),
      shareId: share.id,
      fileName: share.originalFileName,
      eventType: 'SHARE_CREATED',
      timestamp: Date.now(),
      ipAddress: ip,
      userAgent: userAgent,
      details: `AES-256 encrypted file uploaded (${(share.fileSize / 1024).toFixed(1)} KB). Expiry: ${new Date(share.expiresAt).toLocaleTimeString()}, Max views: ${share.maxViews}`,
      senderId: share.senderId,
    };
    dbState.auditEvents.unshift(audit);

    saveDatabase();
    return share;
  },

  getShare(id: string): FileShareMetadata | null {
    return dbState.shares[id] || null;
  },

  getAllShares(senderId?: string): FileShareMetadata[] {
    const list = Object.values(dbState.shares);
    if (senderId) {
      return list.filter((s) => s.senderId === senderId);
    }
    return list;
  },

  /**
   * Records a failed decryption / access attempt without consuming views or shredding
   */
  recordFailedAttempt(
    shareId: string,
    ip = '127.0.0.1',
    userAgent = 'Unknown',
    details?: string
  ): void {
    const share = dbState.shares[shareId];
    if (!share) return;

    const now = Date.now();
    const audit: AuditEvent = {
      id: crypto.randomUUID(),
      shareId: share.id,
      fileName: share.originalFileName,
      eventType: 'FAILED_PASSWORD',
      timestamp: now,
      ipAddress: ip,
      userAgent: userAgent,
      details: `Failed access attempt with incorrect passkey. ${details || ''}`,
      senderId: share.senderId,
    };
    dbState.auditEvents.unshift(audit);

    if (share.notifyOnAccess) {
      dbState.notifications.unshift({
        id: crypto.randomUUID(),
        shareId: share.id,
        title: `Unauthorized Access Attempt: ${share.originalFileName}`,
        message: `Failed passkey entry attempt detected from IP ${ip}.`,
        type: 'alert',
        timestamp: now,
        read: false,
      });
    }

    saveDatabase();
  },

  /**
   * Synchronous atomic view consumption:
   * 1. Validates share exists & is not expired/purged.
   * 2. Validates authVerifier (proof of password) BEFORE incrementing view count or shredding.
   * 3. Atomically increments currentViews and marks purged if maxViews reached.
   */
  consumeShareViewAtomic(
    shareId: string,
    authVerifier: string | undefined,
    ip = '127.0.0.1',
    userAgent = 'Unknown',
    details?: string
  ): {
    status: 'ok' | 'not_found' | 'expired_or_purged' | 'invalid_password';
    share?: FileShareMetadata;
    autoPurged?: boolean;
    viewsRemaining?: number;
  } {
    const share = dbState.shares[shareId];
    if (!share) {
      return { status: 'not_found' };
    }

    const now = Date.now();
    if (share.isPurged || now >= share.expiresAt || share.currentViews >= share.maxViews) {
      return { status: 'expired_or_purged' };
    }

    // Zero-knowledge proof-of-password verifier check
    if (share.authVerifier) {
      if (!authVerifier || !safeCompareStrings(share.authVerifier, authVerifier)) {
        this.recordFailedAttempt(shareId, ip, userAgent, 'Invalid Access Passkey');
        return { status: 'invalid_password' };
      }
    }

    // Password is verified! Atomically increment view count
    share.currentViews += 1;
    let autoPurged = false;

    // Log success audit
    const audit: AuditEvent = {
      id: crypto.randomUUID(),
      shareId: share.id,
      fileName: share.originalFileName,
      eventType: 'ACCESS_SUCCESS',
      timestamp: now,
      ipAddress: ip,
      userAgent: userAgent,
      details: `Decrypted and viewed (View ${share.currentViews} of ${share.maxViews}). ${details || ''}`,
      senderId: share.senderId,
    };
    dbState.auditEvents.unshift(audit);

    // Create notification for sender
    if (share.notifyOnAccess) {
      dbState.notifications.unshift({
        id: crypto.randomUUID(),
        shareId: share.id,
        title: `File Accessed: ${share.originalFileName}`,
        message: `Viewed successfully from IP ${ip} (View ${share.currentViews}/${share.maxViews}).`,
        type: 'success',
        timestamp: now,
        read: false,
      });
    }

    // Check if max views reached
    if (share.currentViews >= share.maxViews) {
      share.isPurged = true;
      share.purgeReason = 'max_views_reached';
      share.purgeTimestamp = now;
      autoPurged = true;
    }

    saveDatabase();
    return {
      status: 'ok',
      share,
      autoPurged,
      viewsRemaining: Math.max(0, share.maxViews - share.currentViews),
    };
  },

  async purgeShare(
    shareId: string,
    reason: 'expired' | 'max_views_reached' | 'manual_revoke',
    ip = '127.0.0.1'
  ) {
    const share = dbState.shares[shareId];
    if (!share || share.isPurged) return;

    share.isPurged = true;
    share.purgeReason = reason;
    share.purgeTimestamp = Date.now();

    // Securely shred the file payload from S3 or local disk
    await storage.shredEncryptedFile(share.id, share.s3Key, share.localPath);

    const eventType =
      reason === 'expired'
        ? 'AUTO_PURGED_EXPIRED'
        : reason === 'max_views_reached'
        ? 'AUTO_PURGED_MAX_VIEWS'
        : 'MANUAL_REVOKED';

    const details =
      reason === 'expired'
        ? `Cryptographically shredded after expiry time (${new Date(share.expiresAt).toLocaleTimeString()}).`
        : reason === 'max_views_reached'
        ? `Cryptographically shredded after hitting view ceiling (${share.currentViews}/${share.maxViews} views).`
        : `Manually revoked and shredded by sender.`;

    dbState.auditEvents.unshift({
      id: crypto.randomUUID(),
      shareId: share.id,
      fileName: share.originalFileName,
      eventType,
      timestamp: Date.now(),
      ipAddress: ip,
      userAgent: 'System Cryptographic Shredder',
      details,
      senderId: share.senderId,
    });

    dbState.notifications.unshift({
      id: crypto.randomUUID(),
      shareId: share.id,
      title: `File Destroyed: ${share.originalFileName}`,
      message: details,
      type: 'warning',
      timestamp: Date.now(),
      read: false,
    });

    saveDatabase();
  },

  getAuditEvents(senderId?: string): AuditEvent[] {
    if (senderId) {
      return dbState.auditEvents.filter((e) => e.senderId === senderId);
    }
    return dbState.auditEvents;
  },

  getNotifications(senderId?: string): NotificationItem[] {
    if (senderId) {
      return dbState.notifications.filter((n) => {
        const share = dbState.shares[n.shareId];
        return share && share.senderId === senderId;
      });
    }
    return dbState.notifications;
  },

  markNotificationsRead(senderId?: string) {
    dbState.notifications.forEach((n) => {
      if (senderId) {
        const share = dbState.shares[n.shareId];
        if (share && share.senderId === senderId) {
          n.read = true;
        }
      } else {
        n.read = true;
      }
    });
    saveDatabase();
  },

  clearNotifications(senderId?: string) {
    if (senderId) {
      dbState.notifications = dbState.notifications.filter((n) => {
        const share = dbState.shares[n.shareId];
        return share && share.senderId !== senderId;
      });
    } else {
      dbState.notifications = [];
    }
    saveDatabase();
  },

  getStatus() {
    const list = Object.values(dbState.shares);
    const active = list.filter((s) => !s.isPurged && s.expiresAt > Date.now());
    const purged = list.filter((s) => s.isPurged || s.expiresAt <= Date.now());
    return {
      activeSharesCount: active.length,
      totalPurgedCount: purged.length,
    };
  },
};

// Automatic sweeper to shred expired files every 5 seconds
setInterval(async () => {
  const now = Date.now();
  const shares = Object.values(dbState.shares);
  for (const share of shares) {
    if (!share.isPurged && share.expiresAt <= now) {
      await db.purgeShare(share.id, 'expired');
    }
  }
}, 5000);

