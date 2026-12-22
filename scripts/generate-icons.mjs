#!/usr/bin/env node
// Renders the PWA icon set from the approved logo concept: Pulse barbell (owner decision D-17, 2026-12-21).
import { mkdirSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

const BG = '#101310';
const ACCENT = '#C4F36B';
const mark = (size, { padding = 0, radius = 0.21 } = {}) => {
  const inner = size - padding * 2;
  const s = inner / 48;
  const W = '#F1F4ED';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${radius * size}" fill="${BG}"/>
  <g transform="translate(${padding} ${padding}) scale(${s})">
    <rect x="5" y="14" width="5" height="20" rx="1.5" fill="${W}"/>
    <rect x="38" y="14" width="5" height="20" rx="1.5" fill="${W}"/>
    <path d="M10 24h7l3-8 5 16 3-8h10" fill="none" stroke="${ACCENT}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/>
  </g>
</svg>`;
};

mkdirSync('public/icons', { recursive: true });
const png = (svg) => new Resvg(svg).render().asPng();
writeFileSync('public/favicon.svg', mark(48));
writeFileSync('public/icons/icon-192.png', png(mark(192)));
writeFileSync('public/icons/icon-512.png', png(mark(512)));
writeFileSync('public/icons/icon-maskable-512.png', png(mark(512, { padding: 80, radius: 0 })));
writeFileSync('public/icons/apple-touch-icon.png', png(mark(180, { radius: 0 })));
console.log('generate-icons: Pulse barbell icon set written to public/.');
