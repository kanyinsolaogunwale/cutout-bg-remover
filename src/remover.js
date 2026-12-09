import { removeBackground } from '@imgly/background-removal';

export const QUALITY_PRESETS = {
  fast: {
    id: 'fast',
    label: 'Fast',
    model: 'isnet_quint8',
    note: 'Lightweight (~40 MB). Best for phones and quick cutouts.',
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    model: 'isnet_fp16',
    note: 'Recommended (~80 MB). Crisp edges with fast inference.',
  },
  high: {
    id: 'high',
    label: 'High',
    model: 'isnet',
    note: 'Full precision (~160 MB). Finest hair, fur, and detail.',
  },
};

export function getRecommendedQuality() {
  if (typeof navigator === 'undefined') return 'balanced';
  const lowMem = typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 4;
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  return lowMem || isMobile ? 'fast' : 'balanced';
}

const MAX_INPUT_DIMENSION = 3072;

/**
 * Normalizes and optionally downscales extremely large smartphone camera photos
 * so mobile browsers never run out of canvas/WASM memory.
 */
async function prepareImageBlob(source) {
  const blob = source instanceof Blob ? source : await (await fetch(source)).blob();

  let bitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    return { input: blob, width: 0, height: 0 };
  }

  const { width, height } = bitmap;
  const maxSide = Math.max(width, height);

  if (maxSide <= MAX_INPUT_DIMENSION) {
    bitmap.close();
    return { input: blob, width, height };
  }

  const scale = MAX_INPUT_DIMENSION / maxSide;
  const targetW = Math.round(width * scale);
  const targetH = Math.round(height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, targetW, targetH);
  bitmap.close();

  const resized = await new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b || blob), 'image/png')
  );

  return { input: resized, width: targetW, height: targetH };
}

/**
 * Runs on-device background removal via @imgly/background-removal and reports
 * smooth stage + percentage progress.
 */
export async function runBackgroundRemoval(source, { quality = 'balanced', onProgress } = {}) {
  const preset = QUALITY_PRESETS[quality] || QUALITY_PRESETS.balanced;
  const startedAt = performance.now();

  onProgress?.({
    stage: 'Preparing image…',
    subtext: 'Running locally on your device',
    percent: 4,
  });

  const { input } = await prepareImageBlob(source);

  const downloadTracker = new Map();
  let highestPercent = 6;

  const report = (stage, subtext, rawPercent) => {
    const clamped = Math.max(highestPercent, Math.min(98, Math.round(rawPercent)));
    highestPercent = clamped;
    onProgress?.({ stage, subtext, percent: clamped });
  };

  const config = {
    model: preset.model,
    device: 'cpu',
    output: {
      format: 'image/png',
      quality: 1,
    },
    progress: (key, current, total) => {
      if (key.startsWith('fetch:')) {
        if (total > 0) {
          downloadTracker.set(key, { current, total });
        }
        let loaded = 0;
        let expected = 0;
        for (const item of downloadTracker.values()) {
          loaded += item.current;
          expected += item.total;
        }
        const ratio = expected > 0 ? loaded / expected : 0;
        report(
          'Downloading AI model…',
          'Cached in your browser for instant reuse',
          8 + ratio * 54
        );
      } else if (key.startsWith('compute:inference')) {
        const ratio = total > 0 ? current / total : 0.5;
        report('Removing background…', 'Segmenting subject & refining edges', 66 + ratio * 28);
      } else if (key.startsWith('compute:')) {
        report('Refining cutout…', 'Compositing alpha transparency mask', 94);
      }
    },
  };

  const resultBlob = await removeBackground(input, config);
  const elapsedMs = Math.round(performance.now() - startedAt);

  onProgress?.({
    stage: 'Done',
    subtext: 'Ready to download',
    percent: 100,
  });

  return {
    blob: resultBlob,
    elapsedMs,
    quality: preset.id,
  };
}
