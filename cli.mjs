#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const MAX_BYTES = 50 * 1024 * 1024;
const MAX_PIXEL_BUDGET = 16_000_000;

export function parseMediaBoxes(rawText) {
  const boxes = [];
  const re = /\/MediaBox\s*\[\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*\]/g;
  let m;
  while ((m = re.exec(rawText)) !== null && boxes.length < 500) {
    const x0 = Number(m[1]), y0 = Number(m[2]), x1 = Number(m[3]), y1 = Number(m[4]);
    const wPt = Math.abs(x1 - x0);
    const hPt = Math.abs(y1 - y0);
    if (Number.isFinite(wPt) && Number.isFinite(hPt) && wPt > 0 && hPt > 0) {
      boxes.push({ widthPt: wPt, heightPt: hPt });
    }
  }
  return boxes;
}

export function estimateBmpPage(widthPt, heightPt, dpi = 150, bpp = 24) {
  if (!Number.isFinite(dpi) || dpi <= 0) throw new Error('Invalid DPI');
  if (bpp !== 24 && bpp !== 32) throw new Error('Supported bpp: 24 or 32');
  const scale = dpi / 72;
  let widthPx = Math.max(1, Math.floor(widthPt * scale));
  let heightPx = Math.max(1, Math.floor(heightPt * scale));
  let clamped = false;
  if (widthPx * heightPx > MAX_PIXEL_BUDGET) {
    const k = Math.sqrt(MAX_PIXEL_BUDGET / (widthPx * heightPx));
    widthPx = Math.max(1, Math.floor(widthPx * k));
    heightPx = Math.max(1, Math.floor(heightPx * k));
    clamped = true;
  }
  const bytesPerPixel = bpp / 8;
  const rowStride = Math.ceil((widthPx * bytesPerPixel) / 4) * 4;
  const headerBytes = bpp === 32 ? 122 : 54;
  const pixelBytes = rowStride * heightPx;
  return { widthPx, heightPx, rowStride, bpp, totalBytes: headerBytes + pixelBytes, clamped };
}

export function auditPdfForBmp(buf, dpi = 150, bpp = 24) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) throw new Error('Empty buffer');
  if (buf.length > MAX_BYTES) throw new Error('PDF exceeds 50 MB limit');
  const head = buf.subarray(0, 1024).toString('latin1');
  if (!head.includes('%PDF-')) throw new Error('Missing %PDF- header');
  const text = buf.toString('latin1');
  const boxes = parseMediaBoxes(text);
  const effectiveBoxes = boxes.length > 0 ? boxes : [{ widthPt: 612, heightPt: 792 }];
  const pages = effectiveBoxes.map((b, i) => ({
    page: i + 1,
    widthPt: Number(b.widthPt.toFixed(2)),
    heightPt: Number(b.heightPt.toFixed(2)),
    ...estimateBmpPage(b.widthPt, b.heightPt, dpi, bpp)
  }));
  const totalBmpBytes = pages.reduce((acc, p) => acc + p.totalBytes, 0);
  return {
    inputBytes: buf.length,
    dpi,
    bpp,
    pageCount: pages.length,
    totalBmpBytes,
    anyClamped: pages.some((p) => p.clamped),
    pages
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const file = process.argv[2];
  const dpi = Number(process.argv[3] || 150);
  const bpp = Number(process.argv[4] || 24);
  if (!file || file === '--help' || file === '-h') {
    console.log('Usage: node pdf-bmp-audit/cli.mjs <file.pdf> [dpi=150] [bpp=24|32]');
    process.exit(0);
  }
  const buf = fs.readFileSync(file);
  console.log(JSON.stringify(auditPdfForBmp(buf, dpi, bpp), null, 2));
}
