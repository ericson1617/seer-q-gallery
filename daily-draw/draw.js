/* ===== 每日一抽（共用模組）=====
 * 賽爾號Q版圖庫與其他網站（例如個人網站）共用這一份程式。改這裡，所有網站的每日一抽都會一起變。
 * 用法：
 *   <link rel="stylesheet" href="/seer-q-gallery/daily-draw/draw.css">
 *   <script src="/seer-q-gallery/daily-draw/draw.js"></script>
 *   DailyDraw.init({ ...選項 }); DailyDraw.open();
 *   選項 list：可傳入已經下載好的圖片清單（或它的 Promise），就不會再下載一次 images.json。
 * 角色池＝賽爾號Q版圖庫 images.json 的全部圖片；抽到的結果存在瀏覽器（同一個網域共用，所以兩個網站當天抽到的是同一隻）。
 */
(() => {
  const BASE = new URL('../', document.currentScript.src).href; // 賽爾號Q版圖庫的網址
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const abs = (p) => new URL(p, BASE).href;
  const url = (src) => src.split('/').map(encodeURIComponent).join('/');
  const vurl = (p) => abs(url(p.src)) + (p.v ? '?v=' + p.v : '');
  const small = (p) => (p.s ? abs(p.s) : vurl(p));
  const fileName = (src) => decodeURIComponent(src.split('/').pop());
  const idOf = (src) => { let h = 0; for (const c of src) h = (h * 31 + c.codePointAt(0)) >>> 0; return 'p-' + h.toString(36); };
  const ROBOT = { stand: abs('assets/seer/stand.webp'), happy: abs('assets/seer/happy.webp') };

  const QUOTES = [
    '今天也辛苦了！你的努力，我都有看見喔。', '慢慢來也沒關係，每一步都算數。', '別怕失敗，每一次挑戰都在幫你升級！',
    '把今天的煩惱交給我，你只要負責開心就好。', '你比自己想像中還要厲害很多。', '累了就休息一下，能量補滿再出發！',
    '今天的你，閃閃發光。', '記得喝水、記得吃飯、記得對自己好一點。', '再難的關卡，也一定有破關的方法。',
    '你的笑容，是今天最強的技能。', '不用跟別人比，跟昨天的自己比就好。', '小小的進步，也值得大大的掌聲！',
    '今天的好運已經幫你充好電了，衝吧！', '就算是最強的精靈，也是從一級開始練的。', '遇到困難的時候，深呼吸，再試一次。',
    '你不是一個人在戰鬥，我們都在。', '今天也要勇敢做自己喔！', '還沒做到不代表做不到，未來的你一定可以。',
    '好好睡一覺，明天又是滿血的你。', '世界很大，你的可能性更大。', '謝謝你今天來看我，我好開心！',
    '有夢想的人，眼睛裡都有星星。', '先完成，再完美。你已經在路上了！', '跌倒了就當作在蓄力，下一招會更強。',
    '今天適合做一件讓自己開心的小事。', '你的堅持，總有一天會發光。', '不管今天怎麼樣，你都值得被溫柔對待。',
    '準備好了嗎？今天的冒險要開始囉！', '再撐一下下，好事正在路上。', '你認真的樣子，超級閃亮！',
    '每一顆星星都有自己的光，你也是。', '今天的目標：比昨天多愛自己一點。', '別忘了，你也是別人心中的英雄。',
    '只要不放棄，奇蹟就會站在你這邊。', '遇到瓶頸不要急，我們一起想辦法！', '今天的你，已經比昨天更強了一點點。',
  ];

  const HTML = `
<div class="draw" id="draw" role="dialog" aria-modal="true" aria-labelledby="draw-title" hidden>
  <div class="draw-card">
    <button class="icon-btn" id="draw-close" aria-label="關閉"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    <div class="draw-kicker"><span id="draw-date"></span></div>
    <h2 id="draw-title">每日<span>一抽</span></h2>
    <p class="draw-hint" id="draw-hint" role="status" aria-live="polite">準備好了嗎？我來幫你召喚今天的守護精靈！</p>
    <button class="flip" id="flip" aria-label="翻開籤">
      <span class="flip-inner">
        <span class="face back"><span class="draw-orbit" aria-hidden="true"></span><img class="draw-robot" id="draw-robot" src="${ROBOT.stand}" alt="黑金機器人小賽爾，等待為你抽籤" width="201" height="300"><b id="draw-cta">點我，召喚今日精靈</b><small id="draw-sub">把一點點幸運，交到你手上</small></span>
        <span class="face front"><img id="draw-img" alt=""><b id="draw-name"></b></span>
      </span>
    </button>
    <div class="draw-result" id="draw-result" hidden>
      <div class="say"><span id="draw-quote"></span><small id="draw-who"></small></div>
      <p class="luck">今日幸運度 <b id="draw-luck"></b></p>
      <div class="draw-actions">
        <button class="btn primary" id="draw-view">看大圖</button>
        <a class="btn ghost" id="draw-dl" download>下載</a>
        <button class="btn ghost" id="draw-share">複製分享</button>
      </div>
    </div>
    <p class="draw-note" id="draw-note">每天一份小驚喜・台灣時間 00:00 更新</p>
  </div>
</div>
<div class="dd-toast" id="dd-toast" role="status" aria-live="polite" hidden></div>`;

  let opts = {}, all = [], el = null, pick = null, drawing = false, revealTimer = 0, summonTimer = 0, drawRun = 0, sessionDraw = null;
  const $ = (id) => document.getElementById(id);
  const SAVE = 'seer-daily-draw';
  const drawDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date()).replace(/-/g, '');
  const load = () => { try { const d = sessionDraw && sessionDraw.day === drawDay() ? sessionDraw : JSON.parse(localStorage.getItem(SAVE)); return d && d.day === drawDay() && typeof d.src === 'string' && typeof d.quote === 'string' && Number.isInteger(d.luck) && d.luck >= 1 && d.luck <= 5 ? d : null; } catch (e) { return sessionDraw && sessionDraw.day === drawDay() ? sessionDraw : null; } };
  const store = (d) => { try { localStorage.setItem(SAVE, JSON.stringify(d)); } catch (e) { /* 沒有儲存空間也能抽 */ } };
  const changed = () => { if (opts.onChange) opts.onChange({ drawn: !!load(), ready: all.length > 0 }); };
  function toast(msg) {
    if (opts.toast) return opts.toast(msg);
    const t = $('dd-toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 1800);
  }

  function fill(d) {
    const p = all.find((x) => x.src === d.src); if (!p) return false;
    pick = { d, p };
    $('draw-img').src = small(p); $('draw-img').alt = p.title;
    $('draw-name').textContent = p.title;
    $('draw-quote').textContent = '「' + d.quote + '」';
    $('draw-who').textContent = '—— ' + p.title;
    $('draw-luck').textContent = '★'.repeat(d.luck) + '☆'.repeat(5 - d.luck);
    $('draw-dl').href = vurl(p); $('draw-dl').setAttribute('download', fileName(p.src));
    return true;
  }
  function showResult(instant) {
    const f = $('flip');
    f.classList.toggle('instant', !!instant); f.classList.add('on'); f.disabled = true;
    f.setAttribute('aria-label', '今天抽到：' + pick.p.title);
    el.querySelector('.draw-card').classList.remove('summoning');
    $('draw-hint').textContent = instant ? '今天的夥伴還在這裡，隨時都能回來看看。' : '召喚成功！今天幫你加油的是……';
    $('draw-note').textContent = '今日已領取・台灣時間 00:00 更新';
    const r = $('draw-result');
    clearTimeout(revealTimer);
    revealTimer = setTimeout(() => { if (!el.hidden) { r.hidden = false; r.classList.toggle('pop', !instant); } }, instant || reduce ? 0 : 750);
    changed();
  }
  function flipNow() {
    if (drawing || $('flip').classList.contains('on') || !all.length) return;
    const saved = load();
    if (saved && fill(saved)) { showResult(true); return; }
    drawing = true;
    const run = ++drawRun;
    $('flip').disabled = true;
    $('flip').setAttribute('aria-label', '正在召喚今日守護精靈');
    el.querySelector('.draw-card').classList.add('summoning');
    $('draw-hint').textContent = '收到！正在為你接收今天的幸運訊號……';
    $('draw-cta').textContent = '幸運訊號接收中';
    $('draw-sub').textContent = '你的今日夥伴，即將登場';
    $('draw-robot').src = ROBOT.happy;
    const p = all[Math.floor(Math.random() * all.length)];
    const d = { day: drawDay(), src: p.src, quote: QUOTES[Math.floor(Math.random() * QUOTES.length)], luck: 3 + Math.floor(Math.random() * 3) };
    sessionDraw = d; store(d); fill(d);
    clearTimeout(summonTimer);
    summonTimer = setTimeout(() => { if (run !== drawRun || el.hidden) return; drawing = false; showResult(false); }, reduce ? 0 : 1100);
  }
  function refreshAvailability() {
    if (el.hidden || drawing || $('flip').classList.contains('on')) return;
    $('flip').disabled = !all.length;
    if (all.length) {
      $('draw-hint').textContent = '準備好了嗎？我來幫你召喚今天的守護精靈！';
      $('draw-cta').textContent = '點我，召喚今日精靈';
    }
  }
  function open() {
    if (!el || !el.hidden) return;
    const f = $('flip'); f.classList.remove('on', 'instant'); f.disabled = !all.length; f.setAttribute('aria-label', '點小賽爾，召喚今日守護精靈');
    el.querySelector('.draw-card').classList.remove('summoning');
    $('draw-result').hidden = true; $('draw-hint').textContent = '準備好了嗎？我來幫你召喚今天的守護精靈！';
    $('draw-robot').src = ROBOT.stand;
    $('draw-cta').textContent = '點我，召喚今日精靈';
    $('draw-sub').textContent = '把一點點幸運，交到你手上';
    $('draw-date').textContent = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', month: 'long', day: 'numeric', weekday: 'short' }).format(new Date());
    $('draw-note').textContent = '每天一份小驚喜・台灣時間 00:00 更新';
    if (!all.length) { $('draw-hint').textContent = '新圖準備中，過幾天再來抽吧！'; $('draw-cta').textContent = '等待精靈抵達'; }
    el.hidden = false; document.body.style.overflow = 'hidden';
    const saved = load();
    if (saved && fill(saved)) showResult(true);
    (saved ? $('draw-close') : f).focus({ preventScroll: true });
  }
  function close() {
    if (!el || el.hidden) return;
    clearTimeout(revealTimer); clearTimeout(summonTimer); ++drawRun; drawing = false;
    el.hidden = true;
    if (!opts.keepScrollLocked || !opts.keepScrollLocked()) document.body.style.overflow = '';
    if (opts.onClose) opts.onClose();
    if (location.hash === '#draw') history.replaceState(null, '', location.pathname + location.search);
  }

  function init(o = {}) {
    if (el) return;
    opts = o;
    document.body.insertAdjacentHTML('beforeend', HTML);
    el = $('draw');
    $('flip').onclick = flipNow;
    $('draw-close').onclick = close;
    el.addEventListener('click', (e) => { if (e.target === el) close(); });
    document.addEventListener('keydown', (e) => {
      if (el.hidden) return;
      if (e.key === 'Escape') { close(); return; }
      if (e.key === 'Tab') {
        const controls = [...el.querySelectorAll('button:not(:disabled), a[href]')].filter((x) => x.getClientRects().length);
        const first = controls[0], last = controls[controls.length - 1];
        if (e.shiftKey && (document.activeElement === first || !el.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (document.activeElement === last || !el.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
      }
    });
    // 看大圖：在賽爾號圖庫裡直接開大圖；其他網站則開圖庫的那張圖
    $('draw-view').onclick = () => {
      if (!pick) return; const p = pick.p; close();
      if (opts.onView) opts.onView(p);
      else window.open(BASE + '#' + idOf(p.src), '_blank', 'noopener');
    };
    $('draw-share').onclick = () => {
      if (!pick) return;
      const text = `我今天在「${opts.siteName || '賽爾號Q版圖庫'}」抽到了「${pick.p.title}」，它對我說：「${pick.d.quote}」 ${location.origin + location.pathname}#draw`;
      try { navigator.clipboard.writeText(text).then(() => toast('已複製，快分享給朋友吧！'), () => toast(text)); } catch (e) { toast(text); }
    };
    // 頁面已經下載過 images.json 的話（傳 list 進來），就直接用，不重複下載
    (o.list ? Promise.resolve(o.list).catch(() => []) : fetch(abs('images.json'), { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => []))
      .then((list) => { all = Array.isArray(list) ? list : []; changed(); if (location.hash === '#draw') open(); refreshAvailability(); });
  }

  window.DailyDraw = {
    init, open, close,
    isOpen: () => !!el && !el.hidden,
    hasDrawn: () => !!load(),
    ready: () => all.length > 0,
  };
})();
