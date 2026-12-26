/**
 * Avatar asset mapping, pastel fallback colors, and client-side image compression.
 */

export const AVATAR_MAP = {
  yasin_dev: '/assets/avatar-yasin.png',
  ananya_ui: '/assets/avatar-ananya.png',
  arjun_mern: '/assets/avatar-arjun.png',
  priya_builds: '/assets/avatar-priya.png',
};

const PASTEL_PALETTE = [
  '#ede9fe', // soft lavender
  '#fef3c7', // soft amber
  '#d1fae5', // soft mint
  '#e0f2fe', // soft sky
  '#fce7f3', // soft pink
  '#ffedd5', // soft peach
];

/**
 * Return the local illustrated avatar path for a known username, or null.
 */
export function getAvatar(username = '') {
  const key = String(username).trim().toLowerCase();
  if (!key) return null;
  if (AVATAR_MAP[key]) return AVATAR_MAP[key];
  if (key.includes('yasin')) return AVATAR_MAP.yasin_dev;
  if (key.includes('ananya')) return AVATAR_MAP.ananya_ui;
  if (key.includes('arjun')) return AVATAR_MAP.arjun_mern;
  if (key.includes('priya')) return AVATAR_MAP.priya_builds;
  return null;
}

/**
 * Deterministic pastel background hex for any username.
 */
export function getPastelColor(username = '') {
  const str = String(username).trim().toLowerCase();
  if (!str) return PASTEL_PALETTE[0];
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return PASTEL_PALETTE[hash % PASTEL_PALETTE.length];
}

/**
 * Compress an uploaded image file client-side via <canvas> before Base64 upload.
 * Caps longest dimension at 1200px and outputs JPEG at quality 0.8.
 */
export function compressImageFile(file, maxDim = 1200, quality = 0.8) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const dataUrl = reader.result;
      if (file.type === 'image/gif' && String(dataUrl).length <= 1_800_000) {
        resolve(dataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode the selected image.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
