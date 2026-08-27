import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';

// Storage directory for encrypted local files
const LOCAL_STORAGE_DIR = path.join(process.cwd(), 'data', 'uploads');

// Ensure local storage directory exists
if (!fs.existsSync(LOCAL_STORAGE_DIR)) {
  fs.mkdirSync(LOCAL_STORAGE_DIR, { recursive: true });
}

export interface StorageAdapter {
  provider: 's3' | 'encrypted_local';
  saveEncryptedFile: (shareId: string, buffer: Buffer, mimeType: string) => Promise<{ storageProvider: 's3' | 'encrypted_local'; s3Key?: string; localPath?: string }>;
  getEncryptedFile: (shareId: string, s3Key?: string, localPath?: string) => Promise<Buffer | null>;
  shredEncryptedFile: (shareId: string, s3Key?: string, localPath?: string) => Promise<boolean>;
  isS3Configured: () => boolean;
}

let s3ClientInstance: S3Client | null = null;

function getS3Client(): S3Client | null {
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const region = process.env.AWS_REGION || 'us-east-1';

  if (!accessKeyId || !secretAccessKey || !process.env.AWS_S3_BUCKET_NAME) {
    return null;
  }

  if (!s3ClientInstance) {
    s3ClientInstance = new S3Client({
      region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }
  return s3ClientInstance;
}

export const storage: StorageAdapter = {
  provider: getS3Client() ? 's3' : 'encrypted_local',

  isS3Configured(): boolean {
    return !!(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY && process.env.AWS_S3_BUCKET_NAME);
  },

  async saveEncryptedFile(shareId: string, buffer: Buffer, mimeType: string) {
    const s3 = getS3Client();
    const bucket = process.env.AWS_S3_BUCKET_NAME;

    if (s3 && bucket) {
      const s3Key = `vault-encrypted/${shareId}.enc`;
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: s3Key,
          Body: buffer,
          ContentType: 'application/octet-stream',
          Metadata: {
            'x-encrypted-by': 'secure-vault-aes256',
            'x-original-mime': mimeType,
          },
        })
      );
      return {
        storageProvider: 's3',
        s3Key,
      };
    }

    // Encrypted Local Storage Fallback
    const localFileName = `${shareId}.enc`;
    const localFilePath = path.join(LOCAL_STORAGE_DIR, localFileName);
    fs.writeFileSync(localFilePath, buffer);

    return {
      storageProvider: 'encrypted_local',
      localPath: localFilePath,
    };
  },

  async getEncryptedFile(shareId: string, s3Key?: string, localPath?: string): Promise<Buffer | null> {
    const s3 = getS3Client();
    const bucket = process.env.AWS_S3_BUCKET_NAME;

    if (s3Key && s3 && bucket) {
      try {
        const response = await s3.send(
          new GetObjectCommand({
            Bucket: bucket,
            Key: s3Key,
          })
        );
        if (response.Body) {
          const byteArray = await response.Body.transformToByteArray();
          return Buffer.from(byteArray);
        }
      } catch (err) {
        console.error('Error fetching from AWS S3:', err);
      }
    }

    // Check local fallback
    const targetPath = localPath || path.join(LOCAL_STORAGE_DIR, `${shareId}.enc`);
    if (fs.existsSync(targetPath)) {
      return fs.readFileSync(targetPath);
    }

    return null;
  },

  /**
   * Cryptographically shreds the file by zeroing bytes before unlinking or deleting from S3
   */
  async shredEncryptedFile(shareId: string, s3Key?: string, localPath?: string): Promise<boolean> {
    let success = false;
    const s3 = getS3Client();
    const bucket = process.env.AWS_S3_BUCKET_NAME;

    if (s3Key && s3 && bucket) {
      try {
        await s3.send(
          new DeleteObjectCommand({
            Bucket: bucket,
            Key: s3Key,
          })
        );
        success = true;
      } catch (err) {
        console.error('Error deleting from AWS S3:', err);
      }
    }

    const targetPath = localPath || path.join(LOCAL_STORAGE_DIR, `${shareId}.enc`);
    if (fs.existsSync(targetPath)) {
      try {
        const stat = fs.statSync(targetPath);
        // Cryptographic shred: overwrite with cryptographically random noise before deletion
        const randomNoise = crypto.randomBytes(stat.size);
        fs.writeFileSync(targetPath, randomNoise);
        fs.unlinkSync(targetPath);
        success = true;
      } catch (err) {
        console.error('Error securely shredding local file:', err);
      }
    }

    return success;
  },
};
