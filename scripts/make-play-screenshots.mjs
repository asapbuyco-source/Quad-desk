import fs from 'node:fs';
import sharp from 'sharp';

fs.mkdirSync('playstore/screenshots', { recursive: true });

const items = [
  ['playstore/screenshot-ai.png', 'playstore/screenshots/01-ai-assistant.png'],
  ['playstore/screenshot-chart.png', 'playstore/screenshots/02-chart.png'],
  ['playstore/screenshot-market.png', 'playstore/screenshots/03-live-market.png'],
  ['playstore/screenshot-plans.png', 'playstore/screenshots/04-plans.png'],
];

for (const [src, out] of items) {
  await sharp(src)
    .resize(864, 1920, { fit: 'contain', background: '#050505' })
    .extend({ left: 108, right: 108, background: '#050505' })
    .png()
    .toFile(out);
}

console.log('screenshots written');
