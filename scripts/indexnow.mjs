import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const publicDir = path.join(root, 'public');
const host = 'quantdeskterminal.com';
const keyFile = fs.readdirSync(publicDir).find(name => /^[a-f0-9]{32}\.txt$/.test(name));
if (!keyFile) {
  console.error('No IndexNow key file found in public/.');
  process.exit(1);
}
const key = keyFile.replace('.txt', '');
const sitemap = fs.readFileSync(path.join(publicDir, 'sitemap.xml'), 'utf8');
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
if (!urls.length) {
  console.error('No URLs in sitemap.');
  process.exit(1);
}

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host,
    key,
    keyLocation: `https://${host}/${keyFile}`,
    urlList: urls,
  }),
});
console.log(`IndexNow ${res.status} for ${urls.length} URLs`);
if (res.status >= 400) {
  console.error(await res.text());
  process.exit(1);
}
