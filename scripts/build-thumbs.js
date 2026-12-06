// 為每張圖產生縮圖（圖片牆用）和中尺寸圖（放大預覽用），原圖保留給下載。
// 需要 sharp：npm install --no-save sharp
// 用法：node scripts/build-manifest.js && node scripts/build-thumbs.js
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'thumbs');
const SIZES = { xs: 360, s: 600, m: 1400 }; // xs/s = 圖片牆（依螢幕挑），m = 放大預覽

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const listPath = path.join(ROOT, 'images.json');
  const list = JSON.parse(fs.readFileSync(listPath, 'utf8'));
  for (const p of list) {
    const src = path.join(ROOT, p.src);
    const meta = await sharp(src).metadata();
    p.w = meta.width; p.h = meta.height;
    if (/\.svg$/i.test(p.src)) continue;
    for (const [k, width] of Object.entries(SIZES)) {
      const file = `${p.v}-${k}.webp`;
      const dest = path.join(OUT, file);
      if (!fs.existsSync(dest)) {
        await sharp(src).resize({ width, withoutEnlargement: true }).webp({ quality: k === 'm' ? 86 : k === 's' ? 80 : 76 }).toFile(dest);
      }
      p[k] = `thumbs/${file}`;
    }
  }
  fs.writeFileSync(listPath, JSON.stringify(list, null, 1) + '\n');
  const total = fs.readdirSync(OUT).reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0);
  console.log(`縮圖完成：${list.length} 張，thumbs/ 共 ${(total / 1048576).toFixed(1)} MB`);
})().catch((e) => { console.error(e); process.exit(1); });
