import { removeBackground } from '@imgly/background-removal';

export const QUALITY_PRESETS = {
  fast: {
    id: 'fast',
    label: 'Fast',
    model: 'isnet_quint8',
    note: 'Quick turnaround — ideal for mobile devices and everyday edits.',
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    model: 'isnet_fp16',
    note: 'Best balance of speed and crisp edge precision.',
  },
  high: {
    id: 'high',
    label: 'High',
    model: 'isnet',
    note: 'Maximum precision for fine hair, fur, and intricate outlines.',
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
 * Normalizes and safely caps oversized camera photos.
 * Also inspects whether the input already contains transparent pixels:
 * - Saves the original RGBA pixel buffer and alpha channel.
 * - Composites transparent inputs over solid white before model inference so
 *   RGB(0,0,0) under alpha=0 never gets misread as a black shadow.
 */
async function prepareImageInput(source) {
  const blob = source instanceof Blob ? source : await (await fetch(source)).blob();

  let bitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    return {
      input: blob,
      width: 0,
      height: 0,
      origImageData: null,
      hasTransparency: false,
    };
  }

  const { width, height } = bitmap;
  const maxSide = Math.max(width, height);
  const scale = maxSide > MAX_INPUT_DIMENSION ? MAX_INPUT_DIMENSION / maxSide : 1;
  const targetW = Math.round(width * scale);
  const targetH = Math.round(height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0, targetW, targetH);
  bitmap.close();

  const origImageData = ctx.getImageData(0, 0, targetW, targetH);
  const data = origImageData.data;

  let hasTransparency = false;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) {
      hasTransparency = true;
      break;
    }
  }

  if (!hasTransparency && scale === 1) {
    return {
      input: blob,
      width: targetW,
      height: targetH,
      origImageData,
      hasTransparency: false,
    };
  }

  // Flatten transparent inputs onto clean white so hidden RGB(0,0,0) pixels
  // never produce black shadow halos during segmentation.
  const prepCanvas = document.createElement('canvas');
  prepCanvas.width = targetW;
  prepCanvas.height = targetH;
  const prepCtx = prepCanvas.getContext('2d');
  if (hasTransparency) {
    prepCtx.fillStyle = '#FFFFFF';
    prepCtx.fillRect(0, 0, targetW, targetH);
  }
  prepCtx.drawImage(canvas, 0, 0);

  const preparedBlob = await new Promise((resolve) =>
    prepCanvas.toBlob((b) => resolve(b || blob), 'image/png')
  );

  return {
    input: preparedBlob,
    width: targetW,
    height: targetH,
    origImageData,
    hasTransparency,
  };
}

function colorDistSq(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

/**
 * Post-processes the segmentation output to:
 * 1. Preserve original alpha transparency on already-transparent PNG inputs
 *    (eliminating phantom black shadows).
 * 2. Detect enclosed holes completely surrounded by the foreground object and
 *    restore them when their color matches the object interior/rim rather than
 *    the exterior background (e.g., inside a shoe collar), while keeping true
 *    background gaps transparent (e.g., inside a mug handle).
 */
async function refineCutoutBlob(resultBlob, origImageData, hasTransparency) {
  if (!origImageData) return resultBlob;

  let resultBitmap;
  try {
    resultBitmap = await createImageBitmap(resultBlob);
  } catch {
    return resultBlob;
  }

  const w = resultBitmap.width;
  const h = resultBitmap.height;
  if (w !== origImageData.width || h !== origImageData.height) {
    resultBitmap.close();
    return resultBlob;
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(resultBitmap, 0, 0);
  resultBitmap.close();

  const outImg = ctx.getImageData(0, 0, w, h);
  const out = outImg.data;
  const orig = origImageData.data;
  const totalPixels = w * h;

  // 1. Intersect with original alpha when input already had transparency
  if (hasTransparency) {
    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      const origA = orig[idx + 3];
      if (origA === 0) {
        out[idx + 3] = 0;
      } else if (origA < 255) {
        out[idx + 3] = Math.round((out[idx + 3] * origA) / 255);
      }
    }
  }

  // 2. Identify foreground vs exterior background via border flood-fill
  const FG_THRESHOLD = 140;
  const isFg = new Uint8Array(totalPixels);
  let fgCount = 0;
  for (let i = 0; i < totalPixels; i++) {
    if (out[i * 4 + 3] >= FG_THRESHOLD) {
      isFg[i] = 1;
      fgCount++;
    }
  }

  // Skip hole recovery if image is nearly empty or nearly full
  if (fgCount > 100 && fgCount < totalPixels * 0.98) {
    const visited = new Uint8Array(totalPixels);
    const queue = new Int32Array(totalPixels);
    let qHead = 0;
    let qTail = 0;

    const pushBg = (pos) => {
      if (!visited[pos] && !isFg[pos]) {
        visited[pos] = 1;
        queue[qTail++] = pos;
      }
    };

    for (let x = 0; x < w; x++) {
      pushBg(x);
      pushBg((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      pushBg(y * w);
      pushBg(y * w + (w - 1));
    }

    // Flood-fill all exterior background pixels reachable from the image edges
    while (qHead < qTail) {
      const pos = queue[qHead++];
      const x = pos % w;
      const y = (pos - x) / w;
      if (x > 0) pushBg(pos - 1);
      if (x < w - 1) pushBg(pos + 1);
      if (y > 0) pushBg(pos - w);
      if (y < h - 1) pushBg(pos + w);
    }

    // Compute exterior background color (preferring non-transparent original pixels)
    let extR = 0;
    let extG = 0;
    let extB = 0;
    let extCount = 0;
    const stride = Math.max(1, Math.floor(totalPixels / 80000));
    for (let i = 0; i < totalPixels; i += stride) {
      if (visited[i]) {
        const idx = i * 4;
        if (orig[idx + 3] > 200) {
          extR += orig[idx];
          extG += orig[idx + 1];
          extB += orig[idx + 2];
          extCount++;
        }
      }
    }
    if (extCount > 0) {
      extR /= extCount;
      extG /= extCount;
      extB /= extCount;
    }

    // Find enclosed interior holes (not foreground and not reachable from edges)
    const holePixels = [];
    const rimVisited = new Uint32Array(totalPixels);
    let holeId = 0;

    for (let i = 0; i < totalPixels; i++) {
      if (isFg[i] || visited[i]) continue;

      holeId++;
      holePixels.length = 0;
      let hHead = 0;
      let hTail = 0;
      visited[i] = 2;
      queue[hTail++] = i;

      let holeR = 0;
      let holeG = 0;
      let holeB = 0;
      let holeOpaqueCount = 0;
      let rimR = 0;
      let rimG = 0;
      let rimB = 0;
      let rimCount = 0;
      let minX = w;
      let maxX = 0;
      let minY = h;
      let maxY = 0;

      while (hHead < hTail) {
        const pos = queue[hHead++];
        holePixels.push(pos);
        const x = pos % w;
        const y = (pos - x) / w;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;

        const idx = pos * 4;
        if (orig[idx + 3] > 200) {
          holeR += orig[idx];
          holeG += orig[idx + 1];
          holeB += orig[idx + 2];
          holeOpaqueCount++;
        }

        const neighbors = [
          x > 0 ? pos - 1 : -1,
          x < w - 1 ? pos + 1 : -1,
          y > 0 ? pos - w : -1,
          y < h - 1 ? pos + w : -1,
        ];

        for (let n = 0; n < 4; n++) {
          const np = neighbors[n];
          if (np < 0) continue;
          if (isFg[np]) {
            if (rimVisited[np] !== holeId) {
              rimVisited[np] = holeId;
              const nIdx = np * 4;
              rimR += orig[nIdx];
              rimG += orig[nIdx + 1];
              rimB += orig[nIdx + 2];
              rimCount++;
            }
          } else if (!visited[np]) {
            visited[np] = 2;
            queue[hTail++] = np;
          }
        }
      }

      // Never fill areas that were originally transparent in the source PNG
      if (hasTransparency && holeOpaqueCount < holePixels.length * 0.7) {
        continue;
      }

      const holeRatio = holePixels.length / fgCount;
      if (holeRatio > 0.12 || rimCount === 0 || holeOpaqueCount === 0) {
        continue;
      }

      const meanHoleR = holeR / holeOpaqueCount;
      const meanHoleG = holeG / holeOpaqueCount;
      const meanHoleB = holeB / holeOpaqueCount;
      const meanRimR = rimR / rimCount;
      const meanRimG = rimG / rimCount;
      const meanRimB = rimB / rimCount;

      // Sample exterior background pixels in a local window around this hole
      const pad = Math.max(24, Math.round(Math.max(maxX - minX, maxY - minY) * 1.8));
      const sx0 = Math.max(0, minX - pad);
      const sx1 = Math.min(w - 1, maxX + pad);
      const sy0 = Math.max(0, minY - pad);
      const sy1 = Math.min(h - 1, maxY + pad);

      let localBgR = 0;
      let localBgG = 0;
      let localBgB = 0;
      let localBgCount = 0;
      const step = Math.max(1, Math.floor(Math.max(sx1 - sx0, sy1 - sy0) / 48));

      for (let sy = sy0; sy <= sy1; sy += step) {
        for (let sx = sx0; sx <= sx1; sx += step) {
          const sp = sy * w + sx;
          if (visited[sp] === 1) {
            const sIdx = sp * 4;
            if (orig[sIdx + 3] > 200) {
              localBgR += orig[sIdx];
              localBgG += orig[sIdx + 1];
              localBgB += orig[sIdx + 2];
              localBgCount++;
            }
          }
        }
      }

      const bgR = localBgCount > 10 ? localBgR / localBgCount : extR;
      const bgG = localBgCount > 10 ? localBgG / localBgCount : extG;
      const bgB = localBgCount > 10 ? localBgB / localBgCount : extB;

      const distToRim = colorDistSq(meanHoleR, meanHoleG, meanHoleB, meanRimR, meanRimG, meanRimB);
      const distToBg = colorDistSq(meanHoleR, meanHoleG, meanHoleB, bgR, bgG, bgB);

      // Fill tiny enclosed specks (<0.25% of subject) OR interior pockets whose
      // color resembles the surrounding object more than the exterior background.
      const isTinySpeck = holeRatio < 0.0025;
      const resemblesObjectInterior =
        holeRatio < 0.08 && distToRim < distToBg * 1.15 && distToRim < 6500;

      if (isTinySpeck || resemblesObjectInterior) {
        for (let k = 0; k < holePixels.length; k++) {
          const idx = holePixels[k] * 4;
          out[idx] = orig[idx];
          out[idx + 1] = orig[idx + 1];
          out[idx + 2] = orig[idx + 2];
          out[idx + 3] = orig[idx + 3];
        }
      }
    }
  }

  ctx.putImageData(outImg, 0, 0);
  return new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b || resultBlob), 'image/png')
  );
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
    subtext: 'Processing privately on your device',
    percent: 4,
  });

  const { input, origImageData, hasTransparency } = await prepareImageInput(source);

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
          'Loading cutout engine…',
          'Stored locally for faster future edits',
          8 + ratio * 52
        );
      } else if (key.startsWith('compute:inference')) {
        const ratio = total > 0 ? current / total : 0.5;
        report('Removing background…', 'Detecting subject and refining edges', 64 + ratio * 26);
      } else if (key.startsWith('compute:')) {
        report('Refining edges & interior…', 'Preserving object detail', 92);
      }
    },
  };

  const rawResultBlob = await removeBackground(input, config);

  report('Finishing cutout…', 'Preserving interior detail & edges', 96);
  const refinedBlob = await refineCutoutBlob(rawResultBlob, origImageData, hasTransparency);

  const elapsedMs = Math.round(performance.now() - startedAt);

  onProgress?.({
    stage: 'Done',
    subtext: 'Ready to download',
    percent: 100,
  });

  return {
    blob: refinedBlob,
    elapsedMs,
    quality: preset.id,
  };
}
