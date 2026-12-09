import './style.css';
import {
  QUALITY_PRESETS,
  getRecommendedQuality,
  runBackgroundRemoval,
} from './remover.js';
import {
  SOLID_SWATCHES,
  GRADIENT_PRESETS,
  loadImageElement,
  renderComposition,
  exportCompositionBlob,
  buildDownloadFilename,
  triggerDownload,
  copyBlobToClipboard,
} from './composer.js';

const STARTER_IMAGES = [
  {
    id: 'sneaker',
    name: 'Sneaker',
    tag: 'Product',
    src: '/samples/sneaker.jpg',
    filename: 'sneaker.jpg',
  },
  {
    id: 'dog',
    name: 'Golden Retriever',
    tag: 'Portrait',
    src: '/samples/dog.jpg',
    filename: 'golden-retriever.jpg',
  },
  {
    id: 'mug',
    name: 'Ceramic Mug',
    tag: 'Still life',
    src: '/samples/mug.jpg',
    filename: 'ceramic-mug.jpg',
  },
];

const INFO_MODALS = {
  'how-it-works': {
    title: 'How Cutout Works',
    paragraphs: [
      '<strong>Private browser processing:</strong> Cutout runs background segmentation directly inside your browser using WebAssembly. Your photos are never sent to an external server.',
      '<strong>Three simple steps:</strong> Upload, drop, or paste any PNG, JPG, or WebP image. Preview the cutout with the before/after comparison slider, customize the backdrop or drop shadow if needed, and export in PNG, WebP, or JPG.',
      '<strong>Tips for best results:</strong> Use well-lit images with a clear foreground subject. Switch to <strong>High</strong> quality for intricate outlines like fine hair or fur, or <strong>Fast</strong> for quick edits on mobile.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    paragraphs: [
      '<strong>Zero image uploads:</strong> Every image you select, drop, or paste is processed strictly in your browser memory. Cutout never uploads, stores, inspects, or shares your photos.',
      '<strong>No accounts or tracking:</strong> You do not need to sign up or log in. Cutout does not set advertising cookies or collect personal information.',
      '<strong>Local caching:</strong> The first time you remove a background, your browser downloads and caches the segmentation engine locally so future edits start faster and stay private.',
    ],
  },
  terms: {
    title: 'Terms of Use',
    paragraphs: [
      '<strong>Your content belongs to you:</strong> You retain 100% ownership and full rights to every image you edit and export with Cutout, including for personal and commercial use.',
      '<strong>Responsible use:</strong> You are responsible for ensuring you have the necessary rights to edit any images you load into the tool.',
      '<strong>Service availability:</strong> Cutout is provided "as is" without warranties of any kind. Always keep backups of your original files.',
    ],
  },
  devices: {
    title: 'Supported Devices & Formats',
    paragraphs: [
      '<strong>Cross-device compatibility:</strong> Cutout works in modern browsers across Windows, macOS, Linux, iOS (Safari), and Android (Chrome).',
      '<strong>Input formats:</strong> PNG, JPG/JPEG, and WebP — via file picker, drag-and-drop, mobile photo library, or clipboard paste (Ctrl/⌘ + V).',
      '<strong>Export formats:</strong> Full-resolution transparent PNG, lightweight WebP, and high-quality JPG with your chosen studio backdrop.',
    ],
  },
};

const ICONS = {
  brand: `<svg class="brand-mark" viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect width="32" height="32" rx="8" fill="#151513"/>
    <rect x="6" y="6" width="12" height="12" rx="2.5" stroke="#F6F5F0" stroke-width="1.8" stroke-dasharray="2.5 2"/>
    <rect x="13" y="13" width="13" height="13" rx="3" fill="#F6F5F0"/>
    <circle cx="19.5" cy="19.5" r="2.75" fill="#0F766E"/>
  </svg>`,
  shield: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M10 2.5 4 5v4.5c0 3.7 2.5 6.8 6 8 3.5-1.2 6-4.3 6-8V5l-6-2.5Z"/>
    <path d="m7.5 10 1.7 1.7 3.5-3.6"/>
  </svg>`,
  upload: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 16V4m0 0-4.5 4.5M12 4l4.5 4.5"/>
    <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>
  </svg>`,
  clipboard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="8" y="2.5" width="8" height="4" rx="1.2"/>
    <path d="M8 4.5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-13a2 2 0 0 0-2-2h-2"/>
  </svg>`,
  download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5"/>
    <path d="M4 18.5h16"/>
  </svg>`,
  copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="9" y="9" width="11" height="11" rx="2"/>
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
  </svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14"/>
  </svg>`,
  image: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2.5"/>
    <circle cx="8.5" cy="9.5" r="1.5"/>
    <path d="m21 15-4.8-4.8a1.5 1.5 0 0 0-2.1 0L6 18.5"/>
  </svg>`,
  split: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M7 6 3 10l4 4M13 6l4 4-4 4"/>
  </svg>`,
  refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M20 11a8 8 0 1 0 2 5.3"/>
    <path d="M20 4v7h-7"/>
  </svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18"/>
  </svg>`,
};

const state = {
  items: [], // { id, name, originalUrl, sourceBlob, cutoutUrl, cutoutImg, width, height, quality }
  activeId: null,
  processing: false,
  progress: { stage: '', subtext: '', percent: 0 },
  error: null,
  activeModal: null,
  pendingDeleteId: null,

  viewMode: 'compare', // 'compare' | 'result' | 'original'
  splitPct: 50,

  bgType: 'transparent', // 'transparent' | 'solid' | 'gradient' | 'image'
  bgColor: '#FFFFFF',
  customColor: '#3B82F6',
  bgGradientId: 'studio-light',
  bgImage: null,
  bgImageName: '',

  shadow: false,
  paddingPct: 0,
  quality: getRecommendedQuality(),
  exportFormat: 'png',
};

let activeRunToken = 0;
let toastTimer = null;
let dragDepth = 0;
let stageResizeObserver = null;

const appRoot = document.querySelector('#app');

function getActiveItem() {
  return state.items.find((item) => item.id === state.activeId) || null;
}

function showToast(message) {
  let toastEl = document.getElementById('app-toast');
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'app-toast';
    toastEl.className = 'toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = message;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
  }, 2400);
}

function getCompositionOptions() {
  return {
    bgType: state.bgType,
    bgColor: state.bgColor,
    bgGradientId: state.bgGradientId,
    bgImage: state.bgImage,
    shadow: state.shadow,
    paddingPct: state.paddingPct,
  };
}

function getBackdropLabel() {
  if (state.bgType === 'transparent') return 'Transparent';
  if (state.bgType === 'solid') return state.bgColor.toUpperCase();
  if (state.bgType === 'gradient') {
    return GRADIENT_PRESETS.find((g) => g.id === state.bgGradientId)?.label || 'Gradient';
  }
  return 'Custom Photo';
}

/**
 * Scales the compare frame up or down proportionally so every image — whether
 * a small logo or a high-res photo — fills the full stage cleanly without distortion.
 */
function fitStageFrame() {
  const viewport = document.getElementById('stage-viewport');
  const frame = document.getElementById('compare-frame');
  const item = getActiveItem();
  if (!viewport || !frame || !item || !item.width || !item.height) return;

  const boxW = viewport.clientWidth;
  const boxH = viewport.clientHeight;
  if (!boxW || !boxH) return;

  const imgRatio = item.width / item.height;
  const boxRatio = boxW / boxH;

  let frameW;
  let frameH;

  if (boxRatio > imgRatio) {
    frameH = boxH;
    frameW = Math.round(boxH * imgRatio);
  } else {
    frameW = boxW;
    frameH = Math.round(boxW / imgRatio);
  }

  frame.style.width = `${Math.max(1, frameW)}px`;
  frame.style.height = `${Math.max(1, frameH)}px`;
}

function observeStageViewport() {
  if (stageResizeObserver) {
    stageResizeObserver.disconnect();
    stageResizeObserver = null;
  }
  const viewport = document.getElementById('stage-viewport');
  if (!viewport || typeof ResizeObserver === 'undefined') return;

  stageResizeObserver = new ResizeObserver(() => {
    fitStageFrame();
  });
  stageResizeObserver.observe(viewport);
}

function paintStageCanvas() {
  const item = getActiveItem();
  const canvas = document.getElementById('result-canvas');
  if (!canvas || !item || !item.cutoutImg) return;
  renderComposition(canvas, item.cutoutImg, getCompositionOptions());
}

/**
 * Keeps Original and Cutout layers strictly clipped on opposite sides of the
 * divider in Compare mode so transparent PNGs never show shadow/cutout bleed-through.
 */
function updateSplitVisuals() {
  const item = getActiveItem();
  const canvas = document.getElementById('result-canvas');
  const originalLayer = document.getElementById('compare-original-layer');
  const handle = document.getElementById('split-handle');
  const pillLeft = document.getElementById('pill-original');
  const pillRight = document.getElementById('pill-cutout');

  const isCompare = Boolean(item?.cutoutImg && state.viewMode === 'compare');
  const isResult = Boolean(item?.cutoutImg && state.viewMode === 'result');

  if (canvas) {
    canvas.classList.toggle('is-hidden', !(isCompare || isResult));
    canvas.style.clipPath = isCompare ? `inset(0 0 0 ${state.splitPct}%)` : '';
  }

  if (originalLayer) {
    const showOriginal = !item?.cutoutImg || state.viewMode === 'original' || isCompare;
    originalLayer.classList.toggle('is-hidden', !showOriginal);
    originalLayer.style.clipPath = isCompare ? `inset(0 ${100 - state.splitPct}% 0 0)` : '';
  }

  if (handle) {
    handle.classList.toggle('is-hidden', !isCompare);
    handle.style.left = `${state.splitPct}%`;
    handle.setAttribute('aria-valuenow', String(Math.round(state.splitPct)));
  }

  if (pillLeft) {
    pillLeft.classList.toggle('is-hidden', !isCompare);
    pillLeft.style.opacity = state.splitPct < 6 ? '0' : '1';
  }
  if (pillRight) {
    pillRight.classList.toggle('is-hidden', !isCompare);
    pillRight.style.opacity = state.splitPct > 94 ? '0' : '1';
  }
}

/**
 * Surgically updates stage & inspector DOM state in-place with ZERO full-page
 * re-rendering, preventing any screen blink or canvas flicker when toggling settings.
 */
function syncStudioInPlace() {
  const item = getActiveItem();
  if (!item) return;

  const viewport = document.getElementById('stage-viewport');
  const frame = document.getElementById('compare-frame');
  const useCheckerboard = state.bgType === 'transparent' || state.viewMode === 'original';
  const hasBackdrop = state.bgType !== 'transparent' && state.viewMode !== 'original';

  if (viewport) {
    viewport.classList.toggle('checkerboard', useCheckerboard);
  }
  if (frame) {
    frame.classList.toggle('has-backdrop', hasBackdrop);
  }

  // Update view mode tabs
  document.querySelectorAll('[data-view-mode]').forEach((btn) => {
    const active = btn.dataset.viewMode === state.viewMode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  // Repaint cutout canvas & sync compare/result/original layer clips
  paintStageCanvas();
  updateSplitVisuals();

  // Backdrop readout & active states
  const bgValueEl = document.getElementById('backdrop-value');
  if (bgValueEl) bgValueEl.textContent = getBackdropLabel();

  document.getElementById('swatch-transparent')?.classList.toggle(
    'is-active',
    state.bgType === 'transparent'
  );

  document.querySelectorAll('[data-bg-color]').forEach((btn) => {
    btn.classList.toggle(
      'is-active',
      state.bgType === 'solid' && state.bgColor === btn.dataset.bgColor
    );
  });

  const customSwatch = document.getElementById('swatch-custom-color');
  const customInner = document.getElementById('swatch-custom-inner');
  if (customSwatch) {
    const isCustom =
      state.bgType === 'solid' && !SOLID_SWATCHES.some((s) => s.color === state.bgColor);
    customSwatch.classList.toggle('is-active', isCustom);
  }
  if (customInner) {
    customInner.style.background = state.customColor;
  }

  document.querySelectorAll('[data-bg-gradient]').forEach((btn) => {
    btn.classList.toggle(
      'is-active',
      state.bgType === 'gradient' && state.bgGradientId === btn.dataset.bgGradient
    );
  });

  const backdropBtnLabel = document.getElementById('backdrop-upload-label');
  if (backdropBtnLabel) {
    backdropBtnLabel.textContent = state.bgImageName
      ? `Backdrop: ${state.bgImageName.slice(0, 18)}`
      : 'Upload backdrop photo';
  }

  // Polish controls
  const shadowToggle = document.getElementById('toggle-shadow');
  if (shadowToggle) shadowToggle.setAttribute('aria-checked', String(state.shadow));

  const padVal = document.getElementById('padding-value');
  if (padVal) padVal.textContent = `${state.paddingPct}%`;

  // Quality selector
  const activeQuality = QUALITY_PRESETS[state.quality] || QUALITY_PRESETS.balanced;
  const qualityVal = document.getElementById('quality-value');
  if (qualityVal) qualityVal.textContent = activeQuality.label;

  const qualityNote = document.getElementById('quality-note');
  if (qualityNote) qualityNote.textContent = activeQuality.note;

  document.querySelectorAll('[data-quality]').forEach((btn) => {
    const active = btn.dataset.quality === state.quality;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-checked', String(active));
  });

  const reprocessBtn = document.getElementById('btn-reprocess');
  const reprocessLabel = document.getElementById('btn-reprocess-label');
  const qualityDiffers = Boolean(item.cutoutImg && item.quality !== state.quality);
  if (reprocessBtn) {
    reprocessBtn.classList.toggle('is-hidden', !qualityDiffers);
    reprocessBtn.disabled = state.processing;
  }
  if (reprocessLabel) {
    reprocessLabel.textContent = `Apply ${activeQuality.label} quality`;
  }

  // Export section
  const exportVal = document.getElementById('export-value');
  if (exportVal) exportVal.textContent = state.exportFormat.toUpperCase();

  document.querySelectorAll('[data-export-format]').forEach((btn) => {
    const active = btn.dataset.exportFormat === state.exportFormat;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-checked', String(active));
  });

  const jpgNote = document.getElementById('jpg-transparency-note');
  if (jpgNote) {
    jpgNote.classList.toggle(
      'is-hidden',
      !(state.exportFormat === 'jpg' && state.bgType === 'transparent')
    );
  }

  const downloadLabel = document.getElementById('btn-download-label');
  if (downloadLabel) {
    downloadLabel.textContent = `Download ${state.exportFormat.toUpperCase()}`;
  }
}

async function processSource(source, name = 'photo.png') {
  const runToken = ++activeRunToken;
  state.error = null;

  let sourceBlob;
  try {
    sourceBlob = source instanceof Blob ? source : await (await fetch(source)).blob();
  } catch {
    state.error = 'Could not read that image. Please try another file.';
    render();
    return;
  }

  if (!sourceBlob.type.startsWith('image/') && sourceBlob.type !== '') {
    state.error = 'Please choose an image file (PNG, JPG, or WebP).';
    render();
    return;
  }

  const originalUrl = URL.createObjectURL(sourceBlob);
  let width = 0;
  let height = 0;
  try {
    const img = await loadImageElement(originalUrl);
    width = img.naturalWidth;
    height = img.naturalHeight;
  } catch {
    URL.revokeObjectURL(originalUrl);
    state.error = 'This image format could not be decoded by your browser. Try PNG, JPG, or WebP.';
    render();
    return;
  }

  const id = `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const item = {
    id,
    name,
    originalUrl,
    sourceBlob,
    cutoutUrl: null,
    cutoutImg: null,
    width,
    height,
    quality: state.quality,
  };

  state.items = [item, ...state.items].slice(0, 12);
  state.activeId = id;
  state.processing = true;
  state.viewMode = 'compare';
  state.splitPct = 50;
  state.progress = {
    stage: 'Preparing image…',
    subtext: 'Processing privately on your device',
    percent: 4,
  };
  render();

  await runRemovalForItem(item, runToken);
}

async function runRemovalForItem(item, runToken) {
  try {
    const result = await runBackgroundRemoval(item.sourceBlob, {
      quality: state.quality,
      onProgress: (prog) => {
        if (runToken !== activeRunToken) return;
        state.progress = prog;
        updateProgressDom();
      },
    });

    if (runToken !== activeRunToken) return;

    const cutoutUrl = URL.createObjectURL(result.blob);
    const cutoutImg = await loadImageElement(cutoutUrl);

    if (item.cutoutUrl) URL.revokeObjectURL(item.cutoutUrl);
    item.cutoutUrl = cutoutUrl;
    item.cutoutImg = cutoutImg;
    item.width = cutoutImg.naturalWidth || item.width;
    item.height = cutoutImg.naturalHeight || item.height;
    item.quality = result.quality;

    state.processing = false;
    state.error = null;
    render();
  } catch (err) {
    if (runToken !== activeRunToken) return;
    console.error('Background removal error:', err);
    state.processing = false;
    state.error =
      'Unable to process this image right now. Please check your connection and try again.';
    render();
  }
}

async function reprocessActiveItem() {
  const item = getActiveItem();
  if (!item || state.processing) return;
  const runToken = ++activeRunToken;
  state.processing = true;
  state.error = null;
  state.progress = {
    stage: 'Updating cutout quality…',
    subtext: 'Processing privately on your device',
    percent: 6,
  };
  render();
  await runRemovalForItem(item, runToken);
}

function updateProgressDom() {
  const titleEl = document.getElementById('progress-stage');
  const pctEl = document.getElementById('progress-pct');
  const fillEl = document.getElementById('progress-fill');
  const subEl = document.getElementById('progress-sub');
  if (titleEl) titleEl.textContent = state.progress.stage;
  if (pctEl) pctEl.textContent = `${state.progress.percent}%`;
  if (fillEl) fillEl.style.width = `${state.progress.percent}%`;
  if (subEl) subEl.textContent = state.progress.subtext;
}

function confirmDeleteItem(itemId) {
  const idx = state.items.findIndex((entry) => entry.id === itemId);
  if (idx === -1) {
    state.pendingDeleteId = null;
    syncModalRoot();
    return;
  }

  const [removed] = state.items.splice(idx, 1);
  if (removed.originalUrl) URL.revokeObjectURL(removed.originalUrl);
  if (removed.cutoutUrl) URL.revokeObjectURL(removed.cutoutUrl);

  const wasActive = state.activeId === removed.id;
  state.pendingDeleteId = null;

  if (wasActive) {
    if (state.processing) {
      activeRunToken++;
      state.processing = false;
    }
    const nextItem = state.items[idx] || state.items[idx - 1] || null;
    state.activeId = nextItem ? nextItem.id : null;
    state.error = null;
  }

  render();
  showToast('Image removed');
}

async function handlePasteButton() {
  try {
    if (!navigator.clipboard || !navigator.clipboard.read) {
      showToast('Press Ctrl+V / ⌘V to paste an image');
      return;
    }
    const clipboardItems = await navigator.clipboard.read();
    for (const clip of clipboardItems) {
      const imageType = clip.types.find((t) => t.startsWith('image/'));
      if (imageType) {
        const blob = await clip.getType(imageType);
        const ext = imageType.split('/')[1] || 'png';
        await processSource(blob, `pasted-image.${ext}`);
        return;
      }
    }
    showToast('No image found in clipboard');
  } catch {
    showToast('Press Ctrl+V / ⌘V anywhere to paste an image');
  }
}

async function handleDownload() {
  const item = getActiveItem();
  if (!item || !item.cutoutImg || state.processing) return;

  try {
    const blob = await exportCompositionBlob(
      item.cutoutImg,
      getCompositionOptions(),
      state.exportFormat
    );
    const filename = buildDownloadFilename(item.name, state.exportFormat);
    triggerDownload(blob, filename);
    showToast(`Downloaded ${filename}`);
  } catch {
    showToast('Could not export image. Try PNG format.');
  }
}

async function handleCopyCutout() {
  const item = getActiveItem();
  if (!item || !item.cutoutImg || state.processing) return;

  try {
    const blob = await exportCompositionBlob(item.cutoutImg, getCompositionOptions(), 'png');
    await copyBlobToClipboard(blob);
    showToast('Copied image to clipboard');
  } catch {
    showToast('Clipboard copy unavailable — use Download instead');
  }
}

async function handleBackdropFile(file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(url);
    state.bgImage = img;
    state.bgImageName = file.name;
    state.bgType = 'image';
    syncStudioInPlace();
    showToast('Applied custom backdrop');
  } catch {
    URL.revokeObjectURL(url);
    showToast('Could not load backdrop image');
  }
}

function attachSplitSliderEvents() {
  const handle = document.getElementById('split-handle');
  const frame = document.getElementById('compare-frame');
  if (!handle || !frame) return;

  const updateFromClientX = (clientX) => {
    const rect = frame.getBoundingClientRect();
    if (!rect.width) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    state.splitPct = Math.max(0, Math.min(100, pct));
    updateSplitVisuals();
  };

  handle.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    handle.classList.add('is-dragging');
    updateFromClientX(e.clientX);
  });

  handle.addEventListener('pointermove', (e) => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    updateFromClientX(e.clientX);
  });

  const endDrag = (e) => {
    if (handle.hasPointerCapture(e.pointerId)) {
      handle.releasePointerCapture(e.pointerId);
    }
    handle.classList.remove('is-dragging');
  };

  handle.addEventListener('pointerup', endDrag);
  handle.addEventListener('pointercancel', endDrag);

  handle.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      state.splitPct = Math.max(0, state.splitPct - 4);
      updateSplitVisuals();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      state.splitPct = Math.min(100, state.splitPct + 4);
      updateSplitVisuals();
    }
  });
}

function renderLanding() {
  return `
    <section class="landing-view" aria-label="Upload an image">
      <h1 class="hero-title">Remove image backgrounds.</h1>
      <p class="hero-subtitle">
        Instant, studio-clean cutouts processed privately in your browser on phone, tablet, or desktop.
      </p>

      ${
        state.error
          ? `<div class="error-banner" role="alert" style="width:100%;margin-bottom:16px;">
              <span>${state.error}</span>
            </div>`
          : ''
      }

      <div class="dropzone-card" id="dropzone-card">
        <div class="dropzone-inner" id="dropzone-area">
          <div class="dropzone-icon">${ICONS.upload}</div>
          <div class="dropzone-copy">
            <div class="dropzone-heading">Drop an image here, or choose from your device</div>
            <div class="dropzone-hint">Works with photos, products, portraits, logos, and screenshots</div>
          </div>
          <div class="dropzone-actions">
            <button type="button" class="btn btn-primary" id="btn-choose-file">
              ${ICONS.upload}
              <span>Choose photo</span>
            </button>
            <button type="button" class="btn btn-secondary" id="btn-paste-image">
              ${ICONS.clipboard}
              <span>Paste image</span>
            </button>
          </div>
          <div class="dropzone-meta">PNG · JPG · WebP · Instant transparent cutouts</div>
        </div>
      </div>

      <div class="samples-section">
        <div class="samples-label">No image handy? Try one of these</div>
        <div class="samples-grid">
          ${STARTER_IMAGES.map(
            (photo) => `
            <button
              type="button"
              class="sample-card"
              id="starter-${photo.id}"
              data-starter-id="${photo.id}"
            >
              <div class="sample-thumb-wrap">
                <img class="sample-thumb" src="${photo.src}" alt="${photo.name}" loading="eager" />
              </div>
              <div class="sample-caption">
                <span class="sample-name">${photo.name}</span>
                <span class="sample-tag">${photo.tag}</span>
              </div>
            </button>
          `
          ).join('')}
        </div>
      </div>

      <div class="landing-notes">
        <span>Zero server uploads</span>
        <span>Transparent PNG, WebP &amp; JPG</span>
        <span>Works on mobile &amp; desktop</span>
      </div>
    </section>
  `;
}

function renderStudio(item) {
  const useCheckerboard = state.bgType === 'transparent' || state.viewMode === 'original';
  const hasBackdrop = state.bgType !== 'transparent' && state.viewMode !== 'original';
  const qualityDiffers = Boolean(item.cutoutImg && item.quality !== state.quality);
  const activeQuality = QUALITY_PRESETS[state.quality] || QUALITY_PRESETS.balanced;
  const isCompare = Boolean(item.cutoutImg && state.viewMode === 'compare');

  return `
    <section class="studio-view" aria-label="Background remover workspace">
      <div class="stage-column">
        <div class="stage-toolbar">
          <div class="segmented" role="tablist" aria-label="View mode">
            <button
              type="button"
              class="segmented-btn ${state.viewMode === 'compare' ? 'is-active' : ''}"
              id="mode-compare"
              data-view-mode="compare"
              role="tab"
              aria-selected="${state.viewMode === 'compare'}"
            >Compare</button>
            <button
              type="button"
              class="segmented-btn ${state.viewMode === 'result' ? 'is-active' : ''}"
              id="mode-result"
              data-view-mode="result"
              role="tab"
              aria-selected="${state.viewMode === 'result'}"
            >Result</button>
            <button
              type="button"
              class="segmented-btn ${state.viewMode === 'original' ? 'is-active' : ''}"
              id="mode-original"
              data-view-mode="original"
              role="tab"
              aria-selected="${state.viewMode === 'original'}"
            >Original</button>
          </div>

          <div class="stage-meta">
            ${item.width && item.height ? `<span>${item.width} × ${item.height} px</span>` : ''}
          </div>
        </div>

        ${
          state.error
            ? `<div class="error-banner" role="alert">
                <span>${state.error}</span>
                <button type="button" class="btn btn-secondary btn-sm" id="btn-retry-error">
                  ${ICONS.refresh}
                  <span>Try again</span>
                </button>
              </div>`
            : ''
        }

        <div class="stage-card">
          <div class="stage-viewport ${useCheckerboard ? 'checkerboard' : ''}" id="stage-viewport">
            <span class="stage-pill stage-pill-left ${isCompare ? '' : 'is-hidden'}" id="pill-original">Original</span>
            <span class="stage-pill stage-pill-right ${isCompare ? '' : 'is-hidden'}" id="pill-cutout">Cutout</span>

            <div class="compare-frame ${hasBackdrop ? 'has-backdrop' : ''}" id="compare-frame">
              <canvas
                id="result-canvas"
                class="compare-canvas ${item.cutoutImg && state.viewMode !== 'original' ? '' : 'is-hidden'}"
                aria-label="Cutout output"
              ></canvas>

              <div
                class="compare-layer-original ${!item.cutoutImg || state.viewMode !== 'result' ? '' : 'is-hidden'}"
                id="compare-original-layer"
              >
                <img src="${item.originalUrl}" alt="Original photo" />
              </div>

              <div
                class="split-handle ${isCompare ? '' : 'is-hidden'}"
                id="split-handle"
                role="slider"
                tabindex="0"
                aria-label="Before and after comparison slider"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow="${Math.round(state.splitPct)}"
                style="left: ${state.splitPct}%;"
              >
                <div class="split-line"></div>
                <div class="split-knob">${ICONS.split}</div>
              </div>
            </div>

            ${
              state.processing
                ? `
                  <div class="processing-overlay" role="status" aria-live="polite">
                    <div class="processing-scan"></div>
                    <div class="processing-card">
                      <div class="processing-row">
                        <span class="processing-title" id="progress-stage">${state.progress.stage}</span>
                        <span class="processing-pct" id="progress-pct">${state.progress.percent}%</span>
                      </div>
                      <div class="progress-track">
                        <div class="progress-fill" id="progress-fill" style="width: ${state.progress.percent}%;"></div>
                      </div>
                      <div class="processing-sub" id="progress-sub">${state.progress.subtext}</div>
                    </div>
                  </div>
                `
                : ''
            }
          </div>
        </div>

        <div class="history-strip" aria-label="Recent edits">
          ${state.items
            .map(
              (entry) => `
              <div class="history-item-wrap">
                <button
                  type="button"
                  class="history-item ${entry.id === state.activeId ? 'is-active' : ''}"
                  data-history-id="${entry.id}"
                  title="${entry.name}"
                >
                  <img src="${entry.originalUrl}" alt="${entry.name}" />
                </button>
                <button
                  type="button"
                  class="history-delete-btn"
                  data-delete-id="${entry.id}"
                  title="Remove ${entry.name}"
                  aria-label="Remove ${entry.name}"
                >
                  ${ICONS.close}
                </button>
              </div>
            `
            )
            .join('')}
          <button
            type="button"
            class="history-add"
            id="btn-history-add"
            title="Upload another photo"
            aria-label="Upload another photo"
          >
            ${ICONS.plus}
          </button>
        </div>
      </div>

      <aside class="inspector-card" aria-label="Cutout settings and export">
        <div class="inspector-section">
          <div class="section-header">
            <h2 class="section-title">Backdrop</h2>
            <span class="section-value" id="backdrop-value">${getBackdropLabel()}</span>
          </div>

          <div class="swatch-grid">
            <button
              type="button"
              class="swatch swatch-transparent ${state.bgType === 'transparent' ? 'is-active' : ''}"
              id="swatch-transparent"
              data-bg-transparent="true"
              title="Transparent"
              aria-label="Transparent background"
            ></button>

            ${SOLID_SWATCHES.map(
              (sw) => `
              <button
                type="button"
                class="swatch ${state.bgType === 'solid' && state.bgColor === sw.color ? 'is-active' : ''}"
                style="background-color: ${sw.color};"
                data-bg-color="${sw.color}"
                title="${sw.label}"
                aria-label="${sw.label} background"
              ></button>
            `
            ).join('')}

            <label
              id="swatch-custom-color"
              class="swatch swatch-picker ${
                state.bgType === 'solid' && !SOLID_SWATCHES.some((s) => s.color === state.bgColor)
                  ? 'is-active'
                  : ''
              }"
              title="Custom color"
              aria-label="Pick custom background color"
            >
              <span
                id="swatch-custom-inner"
                class="swatch-picker-inner"
                style="background: ${state.customColor};"
              ></span>
              <input type="color" id="input-custom-color" value="${state.customColor}" />
            </label>
          </div>

          <div class="gradient-row">
            ${GRADIENT_PRESETS.map(
              (grad) => `
              <button
                type="button"
                class="gradient-swatch ${
                  state.bgType === 'gradient' && state.bgGradientId === grad.id ? 'is-active' : ''
                }"
                style="background: ${grad.css};"
                data-bg-gradient="${grad.id}"
                title="${grad.label}"
                aria-label="${grad.label} gradient backdrop"
              ></button>
            `
            ).join('')}
          </div>

          <div class="backdrop-upload-row">
            <button type="button" class="btn btn-secondary btn-sm btn-full" id="btn-upload-backdrop">
              ${ICONS.image}
              <span id="backdrop-upload-label">${
                state.bgImageName
                  ? `Backdrop: ${state.bgImageName.slice(0, 18)}`
                  : 'Upload backdrop photo'
              }</span>
            </button>
          </div>
        </div>

        <div class="inspector-section">
          <div class="section-header">
            <h2 class="section-title">Polish</h2>
          </div>

          <div class="control-row">
            <label class="control-label" for="toggle-shadow">Soft studio shadow</label>
            <button
              type="button"
              class="toggle"
              id="toggle-shadow"
              role="switch"
              aria-checked="${state.shadow}"
            ></button>
          </div>

          <div class="range-wrap">
            <div class="control-row">
              <label class="control-label" for="range-padding">Canvas margin</label>
              <span class="section-value" id="padding-value">${state.paddingPct}%</span>
            </div>
            <input
              type="range"
              id="range-padding"
              min="0"
              max="20"
              step="1"
              value="${state.paddingPct}"
            />
          </div>
        </div>

        <div class="inspector-section">
          <div class="section-header">
            <h2 class="section-title">Quality</h2>
            <span class="section-value" id="quality-value">${activeQuality.label}</span>
          </div>

          <div class="segmented segmented-full" role="radiogroup" aria-label="Cutout quality">
            ${Object.values(QUALITY_PRESETS)
              .map(
                (preset) => `
                <button
                  type="button"
                  class="segmented-btn ${state.quality === preset.id ? 'is-active' : ''}"
                  data-quality="${preset.id}"
                  role="radio"
                  aria-checked="${state.quality === preset.id}"
                >${preset.label}</button>
              `
              )
              .join('')}
          </div>

          <p class="helper-note" id="quality-note">${activeQuality.note}</p>

          <button
            type="button"
            class="btn btn-secondary btn-sm btn-full ${qualityDiffers ? '' : 'is-hidden'}"
            id="btn-reprocess"
            ${state.processing ? 'disabled' : ''}
          >
            ${ICONS.refresh}
            <span id="btn-reprocess-label">Apply ${activeQuality.label} quality</span>
          </button>
        </div>

        <div class="inspector-section">
          <div class="section-header">
            <h2 class="section-title">Export</h2>
            <span class="section-value" id="export-value">${state.exportFormat.toUpperCase()}</span>
          </div>

          <div class="segmented segmented-full" role="radiogroup" aria-label="Export file format">
            ${['png', 'webp', 'jpg']
              .map(
                (fmt) => `
                <button
                  type="button"
                  class="segmented-btn ${state.exportFormat === fmt ? 'is-active' : ''}"
                  data-export-format="${fmt}"
                  role="radio"
                  aria-checked="${state.exportFormat === fmt}"
                >${fmt.toUpperCase()}</button>
              `
              )
              .join('')}
          </div>

          <p
            class="helper-note ${state.exportFormat === 'jpg' && state.bgType === 'transparent' ? '' : 'is-hidden'}"
            id="jpg-transparency-note"
          >JPG does not support transparency — transparent areas export as white.</p>

          <div class="export-actions">
            <button
              type="button"
              class="btn btn-primary btn-full"
              id="btn-download"
              ${state.processing || !item.cutoutImg ? 'disabled' : ''}
            >
              ${ICONS.download}
              <span id="btn-download-label">Download ${state.exportFormat.toUpperCase()}</span>
            </button>
            <button
              type="button"
              class="btn btn-secondary btn-full"
              id="btn-copy"
              ${state.processing || !item.cutoutImg ? 'disabled' : ''}
            >
              ${ICONS.copy}
              <span>Copy image</span>
            </button>
          </div>
        </div>
      </aside>
    </section>
  `;
}

function renderFooter() {
  const year = new Date().getFullYear();
  return `
    <footer class="site-footer" id="site-footer">
      <div class="footer-inner">
        <div class="footer-brand-col">
          <a href="#" class="brand" id="footer-brand-home" aria-label="Cutout Home">
            ${ICONS.brand}
            <span>Cutout</span>
          </a>
          <p class="footer-tagline">
            Precision background removal that runs privately right in your browser — no sign-up required, no watermarks, and no server uploads.
          </p>
          <div class="footer-badge">
            ${ICONS.shield}
            <span>Zero uploads · Processed on your device</span>
          </div>
        </div>

        <div>
          <h3 class="footer-col-title">Capabilities</h3>
          <ul class="footer-list">
            <li>Input: PNG, JPG, WebP</li>
            <li>Export: PNG, WebP, JPG</li>
            <li>Custom backdrops &amp; studio shadows</li>
            <li>Paste anywhere with Ctrl / ⌘ + V</li>
          </ul>
        </div>

        <div>
          <h3 class="footer-col-title">Information</h3>
          <ul class="footer-list">
            <li>
              <button type="button" class="footer-link" id="footer-link-how" data-open-modal="how-it-works">
                How It Works
              </button>
            </li>
            <li>
              <button type="button" class="footer-link" id="footer-link-devices" data-open-modal="devices">
                Supported Devices &amp; Formats
              </button>
            </li>
            <li>
              <button type="button" class="footer-link" id="footer-link-privacy" data-open-modal="privacy">
                Privacy Policy
              </button>
            </li>
            <li>
              <button type="button" class="footer-link" id="footer-link-terms" data-open-modal="terms">
                Terms of Use
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        <span>© ${year} Cutout. All rights reserved.</span>
        <span>Your photos remain on your device and are never uploaded or stored.</span>
      </div>
    </footer>
  `;
}

function renderModalMarkup() {
  if (state.pendingDeleteId) {
    const target = state.items.find((entry) => entry.id === state.pendingDeleteId);
    if (!target) return '';
    return `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title" id="confirm-modal-title">Remove image?</h2>
            <button type="button" class="modal-close" id="modal-close-btn" aria-label="Cancel">
              ${ICONS.close}
            </button>
          </div>
          <div class="modal-body">
            <div class="confirm-preview">
              <img class="confirm-thumb" src="${target.originalUrl}" alt="${target.name}" />
              <span class="confirm-name">${target.name}</span>
            </div>
            <p>Are you sure you want to remove this image from your recent edits?</p>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="confirm-cancel-btn">Cancel</button>
            <button type="button" class="btn btn-danger btn-sm" id="confirm-delete-btn">Remove</button>
          </div>
        </div>
      </div>
    `;
  }

  if (state.activeModal && INFO_MODALS[state.activeModal]) {
    const modal = INFO_MODALS[state.activeModal];
    return `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="info-modal-title">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title" id="info-modal-title">${modal.title}</h2>
            <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close dialog">
              ${ICONS.close}
            </button>
          </div>
          <div class="modal-body">
            ${modal.paragraphs.map((p) => `<p>${p}</p>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  return '';
}

function syncModalRoot() {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;
  modalRoot.innerHTML = renderModalMarkup();

  const closeModal = () => {
    state.activeModal = null;
    state.pendingDeleteId = null;
    syncModalRoot();
  };

  document.getElementById('modal-close-btn')?.addEventListener('click', closeModal);
  document.getElementById('confirm-cancel-btn')?.addEventListener('click', closeModal);
  document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  document.getElementById('confirm-delete-btn')?.addEventListener('click', () => {
    if (state.pendingDeleteId) {
      confirmDeleteItem(state.pendingDeleteId);
    }
  });
}

function render() {
  const activeItem = getActiveItem();

  appRoot.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <div class="topbar-inner">
          <a href="#" class="brand" id="brand-home" aria-label="Cutout Home">
            ${ICONS.brand}
            <span>Cutout</span>
          </a>

          <div class="topbar-right">
            <div class="privacy-tag" title="All background removal runs privately in your browser">
              ${ICONS.shield}
              <span>100% Private</span>
            </div>
            ${
              activeItem
                ? `<button type="button" class="btn btn-primary btn-sm" id="btn-topbar-new">
                    ${ICONS.plus}
                    <span>New photo</span>
                  </button>`
                : ''
            }
          </div>
        </div>
      </header>

      <main class="main-content">
        ${activeItem ? renderStudio(activeItem) : renderLanding()}
      </main>

      ${renderFooter()}

      <div id="modal-root"></div>

      <div class="global-drop-overlay" id="global-drop-overlay" aria-hidden="true">
        <div class="global-drop-box">
          <div class="dropzone-icon">${ICONS.upload}</div>
          <strong>Drop image to remove background</strong>
          <span>Processed privately in your browser</span>
        </div>
      </div>

      <input
        type="file"
        id="file-input-main"
        class="sr-only-input"
        accept="image/*"
      />
      <input
        type="file"
        id="file-input-backdrop"
        class="sr-only-input"
        accept="image/*"
      />
    </div>
  `;

  bindEvents();
  syncModalRoot();

  if (activeItem) {
    fitStageFrame();
    observeStageViewport();
    attachSplitSliderEvents();
    paintStageCanvas();
    updateSplitVisuals();
  } else if (stageResizeObserver) {
    stageResizeObserver.disconnect();
    stageResizeObserver = null;
  }
}

function bindEvents() {
  const mainFileInput = document.getElementById('file-input-main');
  const backdropFileInput = document.getElementById('file-input-backdrop');

  const openMainPicker = () => mainFileInput?.click();

  const goHome = (e) => {
    e.preventDefault();
    if (state.activeId && !state.processing) {
      state.activeId = null;
      state.error = null;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  document.getElementById('brand-home')?.addEventListener('click', goHome);
  document.getElementById('footer-brand-home')?.addEventListener('click', goHome);

  document.getElementById('btn-topbar-new')?.addEventListener('click', openMainPicker);
  document.getElementById('btn-choose-file')?.addEventListener('click', openMainPicker);
  document.getElementById('btn-history-add')?.addEventListener('click', openMainPicker);

  document.getElementById('dropzone-area')?.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    openMainPicker();
  });

  document.getElementById('btn-paste-image')?.addEventListener('click', handlePasteButton);

  mainFileInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) processSource(file, file.name);
    e.target.value = '';
  });

  backdropFileInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleBackdropFile(file);
    e.target.value = '';
  });

  // Starter image buttons
  document.querySelectorAll('[data-starter-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const photo = STARTER_IMAGES.find((s) => s.id === btn.dataset.starterId);
      if (photo) processSource(photo.src, photo.filename);
    });
  });

  // View modes — update in-place without blinking!
  document.querySelectorAll('[data-view-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.viewMode = btn.dataset.viewMode;
      syncStudioInPlace();
    });
  });

  // History items & top-right delete icons
  document.querySelectorAll('[data-history-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.processing) return;
      state.activeId = btn.dataset.historyId;
      state.error = null;
      render();
    });
  });

  document.querySelectorAll('[data-delete-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.activeModal = null;
      state.pendingDeleteId = btn.dataset.deleteId;
      syncModalRoot();
    });
  });

  // Backdrop controls — all update in-place without blinking!
  document.querySelector('[data-bg-transparent]')?.addEventListener('click', () => {
    state.bgType = 'transparent';
    syncStudioInPlace();
  });

  document.querySelectorAll('[data-bg-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.bgType = 'solid';
      state.bgColor = btn.dataset.bgColor;
      syncStudioInPlace();
    });
  });

  document.getElementById('input-custom-color')?.addEventListener('input', (e) => {
    state.bgType = 'solid';
    state.bgColor = e.target.value;
    state.customColor = e.target.value;
    syncStudioInPlace();
  });

  document.querySelectorAll('[data-bg-gradient]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.bgType = 'gradient';
      state.bgGradientId = btn.dataset.bgGradient;
      syncStudioInPlace();
    });
  });

  document.getElementById('btn-upload-backdrop')?.addEventListener('click', () => {
    backdropFileInput?.click();
  });

  // Polish controls — update in-place without blinking!
  document.getElementById('toggle-shadow')?.addEventListener('click', () => {
    state.shadow = !state.shadow;
    syncStudioInPlace();
  });

  document.getElementById('range-padding')?.addEventListener('input', (e) => {
    state.paddingPct = Number(e.target.value);
    syncStudioInPlace();
  });

  // Quality selector — update in-place without blinking!
  document.querySelectorAll('[data-quality]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.quality = btn.dataset.quality;
      syncStudioInPlace();
    });
  });

  document.getElementById('btn-reprocess')?.addEventListener('click', reprocessActiveItem);
  document.getElementById('btn-retry-error')?.addEventListener('click', reprocessActiveItem);

  // Export controls — update in-place without blinking!
  document.querySelectorAll('[data-export-format]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.exportFormat = btn.dataset.exportFormat;
      syncStudioInPlace();
    });
  });

  document.getElementById('btn-download')?.addEventListener('click', handleDownload);
  document.getElementById('btn-copy')?.addEventListener('click', handleCopyCutout);

  // Footer info modals — update modal root only, zero screen blink!
  document.querySelectorAll('[data-open-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.pendingDeleteId = null;
      state.activeModal = btn.dataset.openModal;
      syncModalRoot();
    });
  });
}

// Global Drag & Drop + Clipboard Paste + Escape Key
function initGlobalListeners() {
  window.addEventListener('dragenter', (e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    dragDepth += 1;
    document.getElementById('global-drop-overlay')?.classList.add('is-visible');
  });

  window.addEventListener('dragover', (e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
  });

  window.addEventListener('dragleave', (e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      document.getElementById('global-drop-overlay')?.classList.remove('is-visible');
    }
  });

  window.addEventListener('drop', (e) => {
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault();
    dragDepth = 0;
    document.getElementById('global-drop-overlay')?.classList.remove('is-visible');
    const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/'));
    if (file) {
      processSource(file, file.name);
    } else {
      showToast('Please drop an image file (PNG, JPG, WebP)');
    }
  });

  window.addEventListener('paste', (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const clip of items) {
      if (clip.type.startsWith('image/')) {
        const file = clip.getAsFile();
        if (file) {
          e.preventDefault();
          processSource(file, file.name || 'pasted-image.png');
          return;
        }
      }
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (state.activeModal || state.pendingDeleteId)) {
      state.activeModal = null;
      state.pendingDeleteId = null;
      syncModalRoot();
    }
  });
}

initGlobalListeners();
render();
