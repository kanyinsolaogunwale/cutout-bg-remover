export const SOLID_SWATCHES = [
  { id: 'white', label: 'Pure White', color: '#FFFFFF' },
  { id: 'paper', label: 'Warm Paper', color: '#F5F2EB' },
  { id: 'stone', label: 'Soft Gray', color: '#E6E6E3' },
  { id: 'sage', label: 'Studio Sage', color: '#DCE7DF' },
  { id: 'sky', label: 'Soft Sky', color: '#DAE7F4' },
  { id: 'clay', label: 'Warm Clay', color: '#EBD3C5' },
  { id: 'slate', label: 'Studio Slate', color: '#2E3238' },
  { id: 'ink', label: 'Deep Ink', color: '#141413' },
];

export const GRADIENT_PRESETS = [
  {
    id: 'studio-light',
    label: 'Studio Light',
    css: 'linear-gradient(160deg, #FBFBF9 0%, #E7E5DE 100%)',
    stops: [
      { offset: 0, color: '#FBFBF9' },
      { offset: 1, color: '#E7E5DE' },
    ],
  },
  {
    id: 'warm-sand',
    label: 'Warm Sand',
    css: 'linear-gradient(155deg, #F6E9DC 0%, #DFC3AC 100%)',
    stops: [
      { offset: 0, color: '#F6E9DC' },
      { offset: 1, color: '#DFC3AC' },
    ],
  },
  {
    id: 'cool-mist',
    label: 'Cool Mist',
    css: 'linear-gradient(155deg, #E8F0F6 0%, #C7D7E5 100%)',
    stops: [
      { offset: 0, color: '#E8F0F6' },
      { offset: 1, color: '#C7D7E5' },
    ],
  },
  {
    id: 'studio-dusk',
    label: 'Studio Dusk',
    css: 'linear-gradient(155deg, #32373F 0%, #191B1F 100%)',
    stops: [
      { offset: 0, color: '#32373F' },
      { offset: 1, color: '#191B1F' },
    ],
  },
];

export function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawCoverImage(ctx, img, width, height) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = width / height;
  let drawW, drawH, offsetX, offsetY;

  if (imgRatio > canvasRatio) {
    drawH = height;
    drawW = height * imgRatio;
    offsetX = (width - drawW) / 2;
    offsetY = 0;
  } else {
    drawW = width;
    drawH = width / imgRatio;
    offsetX = 0;
    offsetY = (height - drawH) / 2;
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

/**
 * Renders the cutout onto a canvas with the chosen backdrop, shadow, and padding.
 */
export function renderComposition(canvas, cutoutImg, options = {}) {
  if (!canvas || !cutoutImg) return;

  const {
    bgType = 'transparent', // 'transparent' | 'solid' | 'gradient' | 'image'
    bgColor = '#FFFFFF',
    bgGradientId = 'studio-light',
    bgImage = null,
    shadow = false,
    paddingPct = 0,
    forceOpaque = false,
  } = options;

  const width = cutoutImg.naturalWidth || cutoutImg.width;
  const height = cutoutImg.naturalHeight || cutoutImg.height;
  if (!width || !height) return;

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);

  // 1. Draw Backdrop
  if (bgType === 'solid') {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);
  } else if (bgType === 'gradient') {
    const preset =
      GRADIENT_PRESETS.find((g) => g.id === bgGradientId) || GRADIENT_PRESETS[0];
    const grad = ctx.createLinearGradient(0, 0, width * 0.45, height);
    for (const stop of preset.stops) {
      grad.addColorStop(stop.offset, stop.color);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (bgType === 'image' && bgImage) {
    drawCoverImage(ctx, bgImage, width, height);
  } else if (forceOpaque) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Compute padding inset
  const padScale = Math.max(0, Math.min(20, paddingPct)) / 100;
  const drawW = width * (1 - padScale * 2);
  const drawH = height * (1 - padScale * 2);
  const offsetX = (width - drawW) / 2;
  const offsetY = (height - drawH) / 2;

  // 3. Draw subject with optional subtle studio shadow
  ctx.save();
  if (shadow) {
    const blur = Math.max(12, Math.round(Math.min(width, height) * 0.028));
    const offsetShadowY = Math.max(6, Math.round(Math.min(width, height) * 0.015));
    ctx.shadowColor = 'rgba(18, 18, 16, 0.24)';
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = offsetShadowY;
  }
  ctx.drawImage(cutoutImg, offsetX, offsetY, drawW, drawH);
  ctx.restore();
}

export async function exportCompositionBlob(cutoutImg, options = {}, format = 'png') {
  const mimeMap = {
    png: 'image/png',
    webp: 'image/webp',
    jpg: 'image/jpeg',
  };
  const mime = mimeMap[format] || 'image/png';
  const quality = format === 'png' ? 1 : 0.92;

  const offscreen = document.createElement('canvas');
  renderComposition(offscreen, cutoutImg, {
    ...options,
    forceOpaque: format === 'jpg',
  });

  return new Promise((resolve, reject) => {
    offscreen.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode output image.'));
      },
      mime,
      quality
    );
  });
}

export function buildDownloadFilename(originalName, format = 'png') {
  const base = (originalName || 'image')
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'image';
  return `${base}-cutout.${format}`;
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function copyBlobToClipboard(blob) {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('Clipboard image copy is not supported in this browser.');
  }
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}
