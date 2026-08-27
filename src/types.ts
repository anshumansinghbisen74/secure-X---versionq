export interface FileShareMetadata {
  id: string;
  originalFileName: string;
  fileSize: number;
  mimeType: string;
  fileCategory: 'image' | 'video' | 'document' | 'other';
  createdAt: number;
  expiresAt: number;
  maxViews: number;
  currentViews: number;
  isPurged: boolean;
  purgeReason?: 'expired' | 'max_views_reached' | 'manual_revoke' | null;
  purgeTimestamp?: number | null;
  storageProvider: 's3' | 'encrypted_local';
  s3Key?: string;
  localPath?: string;
  
  // Cryptographic metadata (public parameters for AES-256-GCM)
  iv: string; // Base64 Initialization Vector (12 bytes)
  salt: string; // Base64 PBKDF2 Salt (16 bytes)
  authTag?: string; // GCM Auth Tag (embedded in cipher)
  authVerifier?: string; // Zero-knowledge proof-of-password verifier (SHA-256 derived)
  passwordHint?: string;
  
  // Security parameters
  senderId: string;
  senderEmail?: string;
  notifyOnAccess: boolean;
  watermarkEnabled: boolean;
}

export interface AuditEvent {
  id: string;
  shareId: string;
  fileName: string;
  eventType: 'SHARE_CREATED' | 'ACCESS_SUCCESS' | 'FAILED_PASSWORD' | 'AUTO_PURGED_EXPIRED' | 'AUTO_PURGED_MAX_VIEWS' | 'MANUAL_REVOKED';
  timestamp: number;
  ipAddress: string;
  userAgent: string;
  details?: string;
  senderId: string;
}

export interface NotificationItem {
  id: string;
  shareId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'alert';
  timestamp: number;
  read: boolean;
}

export interface UserSession {
  userId: string;
  name: string;
  email: string;
  token: string;
  avatarUrl?: string;
  loginTime: number;
}

export interface ServerConfigStatus {
  hasS3Configured: boolean;
  s3Bucket?: string;
  hasMongoConfigured: boolean;
  activeSharesCount: number;
  totalPurgedCount: number;
}
