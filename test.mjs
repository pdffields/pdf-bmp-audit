import test from 'node:test';
import assert from 'node:assert/strict';
import { auditPdfForBmp, estimateBmpPage } from './cli.mjs';

test('calculates exact 4-byte aligned 24-bit DIB BMP row stride', () => {
  const est = estimateBmpPage(72, 72, 73, 24); // 73px * 3 = 219 -> padded to 220
  assert.equal(est.widthPx, 73);
  assert.equal(est.rowStride, 220);
  assert.equal(est.totalBytes, 54 + 220 * 73);
});

test('audits multi-page PDF MediaBoxes at 150 DPI 24-bit and 32-bit', () => {
  const sample = Buffer.from('%PDF-1.7\n1 0 obj << /Type /Page /MediaBox [0 0 612 792] >> endobj\n2 0 obj << /Type /Page /MediaBox [0 0 792 612] >> endobj\n%%EOF');
  const r24 = auditPdfForBmp(sample, 150, 24);
  assert.equal(r24.pageCount, 2);
  assert.equal(r24.anyClamped, false);
  assert.ok(r24.totalBmpBytes > 10_000_000);
  const r32 = auditPdfForBmp(sample, 150, 32);
  assert.ok(r32.totalBmpBytes > r24.totalBmpBytes);
});

test('clamps extreme page dimensions within 16 MP pixel safety cap', () => {
  const est = estimateBmpPage(10000, 10000, 300, 24);
  assert.equal(est.clamped, true);
  assert.ok(est.widthPx * est.heightPx <= 16_000_000);
});
