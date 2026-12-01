import fs from 'node:fs';
import sharp from 'sharp';

const src = 'resources/source-logo.png';
fs.mkdirSync('resources', { recursive: true });
fs.mkdirSync('mobile/assets', { recursive: true });
fs.mkdirSync('playstore', { recursive: true });

await sharp(src).resize(1024, 1024, { fit: 'contain', background: '#050505' }).png().toFile('resources/icon.png');

const splashSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732">
  <defs>
    <radialGradient id="bg" cx="0.5" cy="0.3" r="0.8">
      <stop offset="0" stop-color="#111827"/>
      <stop offset="0.55" stop-color="#09090b"/>
      <stop offset="1" stop-color="#050505"/>
    </radialGradient>
  </defs>
  <rect width="2732" height="2732" fill="url(#bg)"/>
</svg>`;
const logo = await sharp(src).resize(980, 980, { fit: 'contain', background: '#050505' }).png().toBuffer();
await sharp(Buffer.from(splashSvg)).composite([{ input: logo, gravity: 'center' }]).png().toFile('resources/splash.png');

await sharp(src).resize(512, 512, { fit: 'contain', background: '#050505' }).png().toFile('playstore/icon-512.png');

const featureSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500">
  <defs>
    <radialGradient id="bg" cx="0.15" cy="0.2" r="0.95">
      <stop offset="0" stop-color="#111827"/>
      <stop offset="0.6" stop-color="#09090b"/>
      <stop offset="1" stop-color="#050505"/>
    </radialGradient>
  </defs>
  <rect width="1024" height="500" fill="url(#bg)"/>
  <circle cx="900" cy="-40" r="260" fill="#06b6d4" opacity="0.13"/>
  <circle cx="980" cy="470" r="230" fill="#7c3aed" opacity="0.12"/>
</svg>`;
const featureLogo = await sharp(src).resize(330, 330, { fit: 'contain', background: '#050505' }).png().toBuffer();
const featureText = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500">
  <text x="400" y="215" font-family="Arial, Helvetica, sans-serif" font-size="58" font-weight="900" fill="#ffffff">Quant Desk AI</text>
  <text x="402" y="265" font-family="Arial, Helvetica, sans-serif" font-size="24" fill="#a1a1aa">Live market. Real answers. One desk.</text>
  <g font-family="Arial, Helvetica, sans-serif" font-size="15" fill="#a1a1aa">
    <rect x="402" y="305" width="176" height="36" rx="18" fill="#ffffff" opacity="0.06"/>
    <text x="490" y="329" text-anchor="middle">Cross-venue flow</text>
    <rect x="590" y="305" width="120" height="36" rx="18" fill="#ffffff" opacity="0.06"/>
    <text x="650" y="329" text-anchor="middle">CVD &amp; charts</text>
    <rect x="722" y="305" width="150" height="36" rx="18" fill="#ffffff" opacity="0.06"/>
    <text x="797" y="329" text-anchor="middle">AI + alerts</text>
  </g>
</svg>`);
await sharp(Buffer.from(featureSvg))
  .composite([{ input: featureLogo, left: 40, top: 85 }, { input: featureText, left: 0, top: 0 }])
  .png()
  .toFile('playstore/feature-graphic.png');

const mark = await sharp(src)
  .extract({ left: 90, top: 90, width: 1080, height: 620 })
  .resize(512, 294, { fit: 'contain', background: '#050505' })
  .png()
  .toFile('mobile/assets/logo-mark.png');

console.log('brand assets generated');
