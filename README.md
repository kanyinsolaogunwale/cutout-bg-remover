# Cutout — Private Browser Background Remover

A fast, cross-device web app for removing image backgrounds directly in the browser using on-device AI (`@imgly/background-removal`). Zero backend servers, zero image uploads, and ready for one-click static hosting on Vercel.

## Features

- **100% Client-Side AI**: Runs ONNX WebAssembly directly in your browser (desktop & mobile) — photos never leave your device.
- **Interactive Compare Slider**: Drag (mouse, touch, or arrow keys) to compare the original photo against the transparent cutout.
- **Studio Backdrops & Polish**: Export transparent PNGs, or place cutouts onto solid studio swatches, custom colors, subtle gradients, or your own backdrop photo, with optional soft drop shadow and canvas padding.
- **Adaptive AI Quality**: Switch between **Fast** (`isnet_quint8`, ~40 MB, ideal for phones), **Balanced** (`isnet_fp16`, ~80 MB), and **High** (`isnet`, ~160 MB).
- **Zero-Config Vercel Hosting**: Includes `vercel.json` with `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy: credentialless` headers to enable multi-threaded WebAssembly on supported browsers.

## Deploy to Vercel

### Option 1: Via GitHub (Recommended)
1. Push this repository to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Click **Deploy** — Vercel automatically detects Vite and applies `vercel.json`.

### Option 2: Via Vercel CLI
```bash
npm install
npx vercel --prod
```

## Run Locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://localhost:5173`).
