import fs from 'node:fs';
import sharp from 'sharp';

fs.mkdirSync('resources', { recursive: true });

const icon = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3b82f6"/>
      <stop offset="0.55" stop-color="#6366f1"/>
      <stop offset="1" stop-color="#a855f7"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.35" cy="0.2" r="0.8">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.28"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1024" height="1024" rx="224" fill="#050505"/>
  <rect x="48" y="48" width="928" height="928" rx="196" fill="url(#g)"/>
  <rect x="48" y="48" width="928" height="928" rx="196" fill="url(#glow)"/>
  <g opacity="0.22" stroke="#ffffff" stroke-width="10" stroke-linecap="round">
    <path d="M210 700 L350 560 L470 620 L620 420 L800 500"/>
    <path d="M210 790 L350 650 L470 710 L620 510 L800 590"/>
  </g>
  <g fill="#ffffff">
    <rect x="300" y="575" width="26" height="140" rx="13" opacity="0.7"/>
    <rect x="440" y="500" width="26" height="190" rx="13" opacity="0.8"/>
    <rect x="580" y="405" width="26" height="180" rx="13" opacity="0.9"/>
  </g>
  <text x="512" y="540" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="250" font-weight="900" fill="#ffffff" letter-spacing="-10">QD</text>
  <text x="512" y="690" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="54" font-weight="700" fill="#ffffff" opacity="0.86" letter-spacing="14">AI DESK</text>
</svg>`;

const splash = `
<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732">
  <defs>
    <radialGradient id="bg" cx="0.5" cy="0.3" r="0.75">
      <stop offset="0" stop-color="#18181b"/>
      <stop offset="0.6" stop-color="#09090b"/>
      <stop offset="1" stop-color="#050505"/>
    </radialGradient>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3b82f6"/>
      <stop offset="1" stop-color="#a855f7"/>
    </linearGradient>
  </defs>
  <rect width="2732" height="2732" fill="url(#bg)"/>
  <rect x="1066" y="1036" width="600" height="600" rx="150" fill="url(#g)" opacity="0.95"/>
  <text x="1366" y="1420" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="190" font-weight="900" fill="#ffffff" letter-spacing="-6">QD</text>
  <text x="1366" y="1725" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="54" font-weight="800" fill="#ffffff" letter-spacing="18">QUANT DESK AI</text>
  <text x="1366" y="1800" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="30" fill="#71717a" letter-spacing="4">LIVE MARKET · AI ASSISTANT</text>
</svg>`;

await sharp(Buffer.from(icon)).png().toFile('resources/icon.png');
await sharp(Buffer.from(splash)).png().toFile('resources/splash.png');
await sharp(Buffer.from(icon)).resize(1024, 500, { fit: 'cover' }).png().toFile('resources/feature-graphic.png');

const feature = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">
  <defs>
    <radialGradient id="bg" cx="0.2" cy="0.2" r="0.9">
      <stop offset="0" stop-color="#18181b"/>
      <stop offset="0.6" stop-color="#09090b"/>
      <stop offset="1" stop-color="#050505"/>
    </radialGradient>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3b82f6"/>
      <stop offset="1" stop-color="#a855f7"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="500" fill="url(#bg)"/>
  <circle cx="860" cy="-80" r="280" fill="#3b82f6" opacity="0.12"/>
  <circle cx="960" cy="430" r="220" fill="#a855f7" opacity="0.1"/>
  <rect x="64" y="150" width="180" height="180" rx="44" fill="url(#g)"/>
  <text x="154" y="268" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="76" font-weight="900" fill="#ffffff">QD</text>
  <text x="286" y="228" font-family="Arial, Helvetica, sans-serif" font-size="54" font-weight="900" fill="#ffffff" letter-spacing="-1">Quant Desk AI</text>
  <text x="288" y="278" font-family="Arial, Helvetica, sans-serif" font-size="24" fill="#a1a1aa">Live market. Real answers. One desk.</text>
  <g font-family="Arial, Helvetica, sans-serif" font-size="15" fill="#d4d4d8">
    <rect x="288" y="316" width="174" height="36" rx="18" fill="#ffffff" opacity="0.06"/>
    <text x="375" y="340" text-anchor="middle" fill="#a1a1aa">Cross-venue prices</text>
    <rect x="474" y="316" width="120" height="36" rx="18" fill="#ffffff" opacity="0.06"/>
    <text x="534" y="340" text-anchor="middle" fill="#a1a1aa">CVD &amp; flow</text>
    <rect x="606" y="316" width="130" height="36" rx="18" fill="#ffffff" opacity="0.06"/>
    <text x="671" y="340" text-anchor="middle" fill="#a1a1aa">Macro trends</text>
  </g>
</svg>`;

fs.mkdirSync('playstore', { recursive: true });
await sharp(Buffer.from(icon)).resize(512, 512).png().toFile('playstore/icon-512.png');
await sharp(Buffer.from(feature)).png().toFile('playstore/feature-graphic.png');
console.log('assets written');

