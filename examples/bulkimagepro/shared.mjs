// Shared by the BulkImagePro flows: the look of the takes, and the photos they use.
import { readdirSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';

// A vertical clip: the site at phone width (450 px), enlarged 2.4x to fill 1080 px. The clip is
// 1670 tall, so captions.mjs has a 250 px strip above it for the caption in a 1080x1920 video.
export const options = {
  width: 1080,
  height: 1670,
  pageWidth: 450,
  scale: 1, // 450 px drawn at 2.4x is already 1080 real pixels
  cursor: 'dot',
  cursorSize: 30,
  cursorColor: '#d9f85a',
  rippleColor: 'rgba(217,248,90,.9)',
  typingDelay: 110,
  startBeat: 700,
  endBeat: 1200,
  // No ads, no analytics: a take is not a visit.
  block: ['googletagmanager.com', 'google-analytics.com', 'doubleclick.net', 'googlesyndication.com', 'mediavine.com', 'journeymv.com', 'plausible.io', 'analytics.ahrefs.com', 'sentry.io', '/api/track'],
};

export const PHOTOS_DIR = path.resolve(process.env.PHOTOS_DIR || 'assets/photos');

/** The first `n` photos in PHOTOS_DIR, by name. */
export function photos(n, ext = /\.(jpe?g|png|webp)$/i, dir = PHOTOS_DIR) {
  const all = existsSync(dir) ? readdirSync(dir).filter((f) => ext.test(f)).sort() : [];
  if (all.length < n) throw new Error(`Need ${n} photos in ${dir} (found ${all.length}). Put some there, or set PHOTOS_DIR.`);
  return all.slice(0, n).map((f) => path.join(dir, f));
}

export const totalBytes = (files) => files.reduce((sum, f) => sum + statSync(f).size, 0);
