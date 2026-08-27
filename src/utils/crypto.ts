/**
 * Client-Side AES-256-GCM Cryptographic Engine
 * Uses modern Web Crypto API (SubtleCrypto) for Zero-Knowledge End-to-End Encryption
 */

export interface EncryptedData {
  ciphertextBuffer: ArrayBuffer;
  ivBase64: string;
  saltBase64: string;
}

// Convert ArrayBuffer to Base64
export function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

// Convert Base64 to ArrayBuffer
export function base64ToBuffer(base64: string): ArrayBuffer {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

// Derive a 256-bit AES-GCM key from password and salt using PBKDF2
async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits', 'deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt a File or ArrayBuffer using AES-256-GCM with a user-supplied password
 */
export async function encryptFileAES256(
  fileBuffer: ArrayBuffer,
  password: string
): Promise<EncryptedData> {
  // Generate a random 16-byte salt for PBKDF2
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  // Generate a random 12-byte IV for AES-GCM
  const iv = window.crypto.getRandomValues(new Uint8Array(12));

  // Derive AES-256 key
  const key = await deriveKey(password, salt);

  // Encrypt with AES-GCM (which appends 128-bit authentication tag automatically)
  const ciphertextBuffer = await window.crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv
    },
    key,
    fileBuffer
  );

  return {
    ciphertextBuffer,
    ivBase64: bufferToBase64(iv),
    saltBase64: bufferToBase64(salt)
  };
}

/**
 * Decrypt AES-256-GCM ciphertext using the password, salt, and IV
 */
export async function decryptFileAES256(
  ciphertextBuffer: ArrayBuffer,
  password: string,
  ivBase64: string,
  saltBase64: string
): Promise<ArrayBuffer> {
  const salt = new Uint8Array(base64ToBuffer(saltBase64));
  const iv = new Uint8Array(base64ToBuffer(ivBase64));

  const key = await deriveKey(password, salt);

  // Throws error if decryption fails (e.g. incorrect password or corrupted ciphertext)
  const decryptedBuffer = await window.crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: iv
    },
    key,
    ciphertextBuffer
  );

  return decryptedBuffer;
}

/**
 * Derive a cryptographic zero-knowledge proof-of-password verifier
 * This allows the server to verify password correctness BEFORE serving
 * the ciphertext or consuming one-time view counts, without ever learning the plaintext password.
 */
export async function deriveAuthVerifier(password: string, saltBase64: string): Promise<string> {
  const enc = new TextEncoder();
  const salt = new Uint8Array(base64ToBuffer(saltBase64));
  
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const verifierBits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: 50000,
      hash: 'SHA-256'
    },
    keyMaterial,
    256
  );

  return bufferToBase64(verifierBits);
}

/**
 * Generate a cryptographically secure random password
 */
export function generateSecurePassword(length = 16): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';
  const array = new Uint8Array(length);
  window.crypto.getRandomValues(array);
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars[array[i] % chars.length];
  }
  return password;
}

/**
 * Format bytes to readable string (e.g., 2.4 MB)
 */
export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}
