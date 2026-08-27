import jsQR from 'jsqr';

/**
 * Decodes a QR code from an HTMLImageElement, HTMLCanvasElement, or Blob
 */
export async function decodeQRFromImage(file: File): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (!context) {
          resolve(null);
          return;
        }

        canvas.width = img.width;
        canvas.height = img.height;
        context.drawImage(img, 0, 0, img.width, img.height);

        const imageData = context.getImageData(0, 0, img.width, img.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });

        if (code) {
          resolve(code.data);
        } else {
          // Retry with inverted colors
          const codeInverted = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'onlyInvert',
          });
          resolve(codeInverted ? codeInverted.data : null);
        }
      };
      img.onerror = () => reject(new Error('Failed to load image for QR decoding'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file for QR decoding'));
    reader.readAsDataURL(file);
  });
}

/**
 * Extracts share ID and optional password/key from any QR payload, URL, or code string
 */
export function parseQRSharePayload(payload: string): { shareId: string; password?: string } | null {
  try {
    const raw = payload.trim();
    if (!raw) return null;

    // If it's a URL or contains domain/path/hash
    if (raw.includes('http://') || raw.includes('https://') || raw.startsWith('/') || raw.startsWith('#')) {
      let targetUrl = raw;
      if (raw.startsWith('#') || raw.startsWith('/')) {
        targetUrl = `${window.location.origin}${raw.startsWith('/') ? '' : '/'}${raw}`;
      }

      const url = new URL(targetUrl);

      // Check query params (?share=... or ?id=...)
      let shareId = url.searchParams.get('share') || url.searchParams.get('id');
      let password = url.searchParams.get('pwd') || url.searchParams.get('password') || url.searchParams.get('key') || undefined;

      // Check hash fragment (e.g. #receive/123?pwd=abc or #/s/123#key=abc or #123)
      if (url.hash) {
        const hashContent = url.hash.replace(/^#\/?/, '');
        
        // Check if hash has query params e.g. receive/123?pwd=xyz
        if (hashContent.includes('?')) {
          const [hashPath, hashQuery] = hashContent.split('?');
          const hashParams = new URLSearchParams(hashQuery);
          if (!password) {
            password = hashParams.get('pwd') || hashParams.get('password') || hashParams.get('key') || undefined;
          }
          const hashParts = hashPath.split('/').filter(Boolean);
          if (hashParts.length > 0) {
            shareId = hashParts[hashParts.length - 1];
          }
        } else if (hashContent.includes('&') || hashContent.startsWith('key=') || hashContent.startsWith('pwd=')) {
          const hashParams = new URLSearchParams(hashContent);
          if (!password) {
            password = hashParams.get('pwd') || hashParams.get('password') || hashParams.get('key') || undefined;
          }
        } else {
          const hashParts = hashContent.split('/').filter(Boolean);
          if (hashParts.length > 0) {
            shareId = hashParts[hashParts.length - 1];
          }
        }
      }

      // Check path parts e.g. /s/123, /share/123, /receive/123
      if (!shareId) {
        const parts = url.pathname.split('/').filter(Boolean);
        if (parts.length >= 2 && ['s', 'share', 'receive', 'v'].includes(parts[0])) {
          shareId = parts[1];
        } else if (parts.length === 1 && /^[a-zA-Z0-9_-]{6,64}$/.test(parts[0])) {
          shareId = parts[0];
        }
      }

      if (shareId && /^[a-zA-Z0-9_-]{6,64}$/.test(shareId)) {
        return { shareId, password };
      }
    }

    // If it's JSON formatted { "type": "SECURE_SHARE", "id": "...", "pwd": "..." }
    if (raw.startsWith('{') && raw.endsWith('}')) {
      const parsed = JSON.parse(raw);
      if (parsed.id) {
        return {
          shareId: parsed.id,
          password: parsed.pwd || parsed.password || parsed.key,
        };
      }
    }

    // If it's pure share ID (alphanumeric/uuid)
    if (/^[a-zA-Z0-9_-]{6,64}$/.test(raw)) {
      return {
        shareId: raw,
      };
    }
  } catch (err) {
    console.error('Error parsing QR payload:', err);
  }

  return null;
}
