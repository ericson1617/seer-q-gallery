// 掃描 images/ 資料夾，產生 images.json（網站用它來顯示圖片清單）。
// 用法：node scripts/build-manifest.js
// 子資料夾名稱 = 分類；檔名（去掉副檔名）= 圖片標題。
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const IMG_DIR = path.join(ROOT, 'images');
const EXT = /\.(png|jpe?g|gif|webp|svg|avif)$/i;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    if (d.name.startsWith('.')) return [];
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : EXT.test(d.name) ? [p] : [];
  });
}

// 每張圖第一次加進 git 的時間（改名的話沿用改名前的時間）。
// 一次讀完整段 git 紀錄，不再每張圖各跑一次 git log --follow（圖多了以後那樣要好幾分鐘）。
function gitAddedTimes() {
  const times = new Map();
  try {
    const out = execSync('git -c core.quotepath=off log --reverse -M --format=%x01%ct --name-status -z -- images',
      { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 }).toString();
    const tok = out.split('\0');
    let t = 0;
    for (let i = 0; i < tok.length; i++) {
      let x = tok[i];
      if (x.startsWith('\x01')) { t = Number(x.slice(1)) * 1000; continue; }
      x = x.replace(/^\n/, '');
      if (!x) continue;
      const st = x[0];
      if (st === 'R' || st === 'C') { const from = tok[++i], to = tok[++i]; if (!times.has(to)) times.set(to, times.get(from) || t); }
      else { const f = tok[++i]; if (st === 'A' && !times.has(f)) times.set(f, t); }
    }
  } catch (e) { /* 沒有 git 就用檔案修改時間 */ }
  return times;
}
const ADDED = gitAddedTimes();
const addedTime = (file) => ADDED.get(path.relative(ROOT, file).split(path.sep).join('/')) || fs.statSync(file).mtimeMs;

const list = walk(IMG_DIR).map((file) => {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  const parts = path.relative(IMG_DIR, file).split(path.sep);
  const category = parts.length > 1 ? parts[0] : '其他';
  const title = path.basename(file).replace(EXT, '').replace(/^\d+[-_ .]+/, '');
  return {
    src: rel,
    title,
    category,
    bytes: fs.statSync(file).size,
    v: crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 8),
    added: Math.round(addedTime(file)),
  };
}).sort((a, b) => b.added - a.added || a.src.localeCompare(b.src, 'zh-Hant'));

fs.writeFileSync(path.join(ROOT, 'images.json'), JSON.stringify(list, null, 1) + '\n');
console.log(`images.json：共 ${list.length} 張圖片`);

// 順便產生 sitemap.xml（含每張圖片），讓 Google 搜尋和 Google 圖片找得到
const SITE = 'https://ericson1617.github.io/seer-q-gallery/';
const xml = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const newest = list.reduce((m, p) => Math.max(m, p.added), 0) || Date.now();
const lastmod = new Date(newest + 8 * 3600 * 1000).toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${SITE}</loc>
    <lastmod>${lastmod}</lastmod>
${list.map((p) => `    <image:image><image:loc>${xml(SITE + encodeURI(p.src))}</image:loc></image:image>`).join('\n')}
  </url>
</urlset>
`;
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemap);
console.log(`sitemap.xml：${list.length} 張圖片`);
