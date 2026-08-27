import express, { Request, Response } from 'express';
import path from 'path';
import multer from 'multer';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { storage } from './server/storage';
import { db } from './server/db';
import { authMiddleware, AuthRequest, generateToken } from './server/auth';
import { FileShareMetadata } from './src/types';

// Configure multer for memory storage (max 100MB per file)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  // JSON & Form parsers
  app.use(express.json({ limit: '100mb' }));
  app.use(express.urlencoded({ extended: true, limit: '100mb' }));

  // Helper to extract client IP
  const getClientIp = (req: Request): string => {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') {
      return forwarded.split(',')[0].trim();
    }
    return req.socket.remoteAddress || '127.0.0.1';
  };

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      time: Date.now(),
      s3Configured: storage.isS3Configured(),
    });
  });

  // User Signup Route
  app.post('/api/auth/signup', (req: Request, res: Response): void => {
    try {
      const { email, password, name } = req.body;
      if (!email || typeof email !== 'string' || !email.includes('@')) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (!password || typeof password !== 'string' || password.length < 4) {
        res.status(400).json({ error: 'Password must be at least 4 characters.' });
        return;
      }

      const user = db.createUser(email, name || '', password);
      const token = generateToken(user.id, user.email);

      res.status(201).json({
        success: true,
        token,
        user: {
          userId: user.id,
          email: user.email,
          name: user.name,
        },
      });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Signup failed' });
    }
  });

  // User Login Route
  app.post('/api/auth/login', (req: Request, res: Response): void => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const user = db.verifyUserPassword(email, password);
      if (!user) {
        res.status(401).json({ error: 'Invalid email or password. Please try again.' });
        return;
      }

      const token = generateToken(user.id, user.email);
      res.json({
        success: true,
        token,
        user: {
          userId: user.id,
          email: user.email,
          name: user.name,
        },
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Login verification failed' });
    }
  });

  // Get current logged in user profile
  app.get('/api/auth/me', authMiddleware, (req: AuthRequest, res: Response): void => {
    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User session not found' });
      return;
    }
    res.json({
      valid: true,
      user: {
        userId: user.id,
        email: user.email,
        name: user.name,
      },
    });
  });

  // Legacy/Compatibility Auth token route (requires valid signup/login)
  app.post('/api/auth/token', (req, res) => {
    const { email, password } = req.body;
    if (email && password) {
      const user = db.verifyUserPassword(email, password);
      if (user) {
        const token = generateToken(user.id, user.email);
        res.json({ userId: user.id, email: user.email, name: user.name, token });
        return;
      }
    }
    res.status(401).json({ error: 'Authentication required. Please use /api/auth/login or /api/auth/signup.' });
  });

  // System Status & Storage health
  app.get('/api/status', (req, res) => {
    const status = db.getStatus();
    res.json({
      ...status,
      hasS3Configured: storage.isS3Configured(),
      s3Bucket: process.env.AWS_S3_BUCKET_NAME || undefined,
      hasMongoConfigured: !!process.env.MONGODB_URI,
    });
  });

  // Upload Encrypted File Route
  app.post('/api/upload', authMiddleware, upload.single('file'), async (req: AuthRequest, res: Response): Promise<void> => {
    let savedStorageResult: { storageProvider: 's3' | 'encrypted_local'; s3Key?: string; localPath?: string } | null = null;
    let shareId = crypto.randomUUID().replace(/-/g, '').slice(0, 16);

    try {
      if (!req.file) {
        res.status(400).json({ error: 'No encrypted file payload received' });
        return;
      }

      const {
        originalFileName,
        fileSize,
        mimeType,
        fileCategory,
        iv,
        salt,
        authVerifier,
        expiresInMs,
        maxViews,
        notifyOnAccess,
        watermarkEnabled,
        passwordHint,
      } = req.body;

      if (!iv || !salt) {
        res.status(400).json({ error: 'Missing cryptographic IV or Salt metadata' });
        return;
      }

      const expiryDuration = parseInt(expiresInMs, 10) || 60 * 60 * 1000; // default 1 hour
      const maxViewsCount = parseInt(maxViews, 10) || 1;

      // Save encrypted ciphertext to S3 or local disk
      const storageResult = await storage.saveEncryptedFile(
        shareId,
        req.file.buffer,
        mimeType || 'application/octet-stream'
      );
      savedStorageResult = storageResult;

      const metadata: FileShareMetadata = {
        id: shareId,
        originalFileName: originalFileName || 'secure_file.bin',
        fileSize: parseInt(fileSize, 10) || req.file.size,
        mimeType: mimeType || 'application/octet-stream',
        fileCategory: (fileCategory as any) || 'other',
        createdAt: Date.now(),
        expiresAt: Date.now() + expiryDuration,
        maxViews: maxViewsCount,
        currentViews: 0,
        isPurged: false,
        purgeReason: null,
        purgeTimestamp: null,
        storageProvider: storageResult.storageProvider,
        s3Key: storageResult.s3Key,
        localPath: storageResult.localPath,
        iv,
        salt,
        authVerifier: authVerifier || undefined,
        passwordHint: passwordHint || undefined,
        senderId: req.userId!,
        senderEmail: req.userEmail,
        notifyOnAccess: notifyOnAccess === 'true' || notifyOnAccess === true,
        watermarkEnabled: watermarkEnabled === 'true' || watermarkEnabled === true,
      };

      const saved = db.createShare(
        metadata,
        getClientIp(req),
        req.headers['user-agent'] || 'SecureVault Mobile'
      );

      res.status(201).json({
        success: true,
        share: saved,
      });
    } catch (err: any) {
      console.error('Error during upload:', err);
      // Clean up orphaned file from disk/S3 if saving failed
      if (savedStorageResult) {
        try {
          await storage.shredEncryptedFile(shareId, savedStorageResult.s3Key, savedStorageResult.localPath);
        } catch (cleanupErr) {
          console.error('Failed to cleanup orphaned storage file:', cleanupErr);
        }
      }
      res.status(500).json({ error: err.message || 'Upload processing failed' });
    }
  });

  // Get sender's shares (Verified Owner)
  app.get('/api/shares', authMiddleware, (req: AuthRequest, res: Response) => {
    const senderId = req.userId!;
    const shares = db.getAllShares(senderId);
    res.json({ shares });
  });

  // Receiver: Get public metadata before access attempt
  app.get('/api/shares/:id', (req: Request, res: Response): void => {
    const { id } = req.params;
    const share = db.getShare(id);

    if (!share) {
      res.status(404).json({ error: 'File share not found or has been permanently destroyed.' });
      return;
    }

    if (share.isPurged || Date.now() >= share.expiresAt) {
      res.status(410).json({
        error: 'This secure file has expired or reached its maximum views and was shredded.',
        isPurged: true,
        purgeReason: share.purgeReason || 'expired',
        share: {
          id: share.id,
          originalFileName: share.originalFileName,
          isPurged: true,
        },
      });
      return;
    }

    // Return public decryption metadata (salt, iv, mimeType, name, views left)
    // NEVER expose authVerifier, s3Key, or localPath to public
    res.json({
      share: {
        id: share.id,
        originalFileName: share.originalFileName,
        fileSize: share.fileSize,
        mimeType: share.mimeType,
        fileCategory: share.fileCategory,
        createdAt: share.createdAt,
        expiresAt: share.expiresAt,
        maxViews: share.maxViews,
        currentViews: share.currentViews,
        viewsRemaining: Math.max(0, share.maxViews - share.currentViews),
        iv: share.iv,
        salt: share.salt,
        passwordHint: share.passwordHint,
        watermarkEnabled: share.watermarkEnabled,
      },
    });
  });

  // Receiver: Fetch encrypted ciphertext payload (with atomic view consumption & password verification)
  app.post('/api/shares/:id/access', async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { authVerifier, clientDetails } = req.body;
      const clientIp = getClientIp(req);
      const userAgent = req.headers['user-agent'] || 'SecureVault Receiver';

      // Atomic verification & consumption
      const accessResult = db.consumeShareViewAtomic(
        id,
        authVerifier,
        clientIp,
        userAgent,
        clientDetails || 'Receiver decrypted in-memory'
      );

      if (accessResult.status === 'not_found') {
        res.status(404).json({ error: 'File not found or was permanently destroyed.' });
        return;
      }

      if (accessResult.status === 'invalid_password') {
        res.status(401).json({ error: 'Incorrect access passkey. Please verify your password and try again.' });
        return;
      }

      if (accessResult.status === 'expired_or_purged' || !accessResult.share) {
        res.status(410).json({
          error: 'This secure file has expired or exceeded its maximum view limit and was destroyed.',
        });
        return;
      }

      const share = accessResult.share;

      // Fetch encrypted ciphertext buffer from S3 or local disk
      const cipherBuffer = await storage.getEncryptedFile(share.id, share.s3Key, share.localPath);

      if (!cipherBuffer) {
        res.status(404).json({ error: 'Encrypted payload missing on storage' });
        return;
      }

      // If this access hit max views and auto-purged, immediately shred from storage
      if (accessResult.autoPurged) {
        await storage.shredEncryptedFile(share.id, share.s3Key, share.localPath);
      }

      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('x-views-remaining', String(accessResult.viewsRemaining ?? 0));
      res.setHeader('x-auto-purged', accessResult.autoPurged ? 'true' : 'false');
      res.send(cipherBuffer);
    } catch (err: any) {
      console.error('Error serving file access:', err);
      res.status(500).json({ error: 'Failed to retrieve encrypted file payload' });
    }
  });

  // Receiver: Record failed password attempt
  app.post('/api/shares/:id/fail', (req: Request, res: Response): void => {
    const { id } = req.params;
    const { reason } = req.body;
    const clientIp = getClientIp(req);
    const userAgent = req.headers['user-agent'] || 'SecureVault Receiver';

    db.recordFailedAttempt(id, clientIp, userAgent, reason || 'Invalid Decryption Key');
    res.json({ success: true, logged: true });
  });

  // Sender: Manually revoke & shred file (Verified Owner Authorization Check)
  app.post('/api/shares/:id/revoke', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params;
    const share = db.getShare(id);

    if (!share) {
      res.status(404).json({ error: 'Share not found' });
      return;
    }

    // Verify ownership: only the owner can revoke their share
    if (share.senderId !== req.userId) {
      res.status(403).json({ error: 'Forbidden: You do not have permission to revoke this share.' });
      return;
    }

    await db.purgeShare(id, 'manual_revoke', getClientIp(req));
    res.json({ success: true, message: 'File securely shredded' });
  });

  // Audit Events (Verified Owner)
  app.get('/api/audit', authMiddleware, (req: AuthRequest, res: Response) => {
    const events = db.getAuditEvents(req.userId!);
    res.json({ events });
  });

  // Notifications (Verified Owner)
  app.get('/api/notifications', authMiddleware, (req: AuthRequest, res: Response) => {
    const notifications = db.getNotifications(req.userId!);
    res.json({ notifications });
  });

  app.post('/api/notifications/read', authMiddleware, (req: AuthRequest, res: Response) => {
    db.markNotificationsRead(req.userId!);
    res.json({ success: true });
  });

  app.delete('/api/notifications', authMiddleware, (req: AuthRequest, res: Response) => {
    db.clearNotifications(req.userId!);
    res.json({ success: true });
  });

  // Vite middleware for development or Static files for production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SecureVault] Node.js Express server running on port ${PORT}`);
  });
}

startServer();
