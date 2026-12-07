// Menü, ilerleme kaydı ve ekranlar
(() => {
  const STORE = 'petpuzzle.progress.v1';
  const unlockAll = new URLSearchParams(location.search).has('all'); // test için: index.html?all

  const PROMO_UNLOCK_ALL = 'n00bmusunAMK';

  const $ = id => document.getElementById(id);
  const home = $('home'), menu = $('menu'), settings = $('settings'), gameScreen = $('game');

  function loadProgress() {
    let p = null;
    try { p = JSON.parse(localStorage.getItem(STORE)); } catch (_) { /* yoksay */ }
    if (!p || !p.unlocked) p = { unlocked: 1, best: {} };
    p.best = p.best || {};
    p.settings = Object.assign({ vibrate: true }, p.settings);
    return p;
  }
  function saveProgress(p) {
    try { localStorage.setItem(STORE, JSON.stringify(p)); } catch (_) { /* yoksay */ }
  }
  let progress = loadProgress();

  const fmt = secs => {
    secs = Math.round(secs);
    const m = Math.floor(secs / 60), s = secs % 60;
    return m + ':' + String(s).padStart(2, '0');
  };

  // ---------- Menü ----------
  function buildMenu() {
    const grid = $('levelGrid');
    grid.innerHTML = '';
    LEVELS.forEach((L, i) => {
      const n = i + 1;
      const { cols, rows } = levelGrid(i);
      const open = unlockAll || progress.allUnlocked || n <= progress.unlocked;
      const best = progress.best[n];
      const card = document.createElement('button');
      card.className = 'level-card' + (open ? '' : ' locked') + (best ? ' done' : '');
      card.disabled = !open;
      card.innerHTML = `
        <img src="${THUMB_DIR + L.img}" alt="" loading="lazy">
        ${open ? '' : '<div class="lock">🔒</div>'}
        ${best ? `<div class="badge">★ ${fmt(best)}</div>` : ''}
        ${L.bonus ? `<div class="bonus-badge">📷 +${L.bonus.length}</div>` : ''}
        <div class="meta"><span class="num">Bölüm ${n}</span><span class="pcs">${cols * rows} parça</span></div>`;
      if (open) card.addEventListener('click', () => openLevel(i));
      grid.appendChild(card);
    });
  }

  function showScreen(el) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s === el));
  }

  // ---------- Ana menü ----------
  $('btnPlay').addEventListener('click', () => { buildMenu(); showScreen(menu); });
  $('btnSettings').addEventListener('click', openSettings);
  document.querySelectorAll('.back-home').forEach(b => b.addEventListener('click', () => showScreen(home)));

  // ---------- Ayarlar ----------
  function openSettings() {
    $('optVibrate').checked = progress.settings.vibrate;
    $('promoInput').value = '';
    setPromoMsg('', '');
    showScreen(settings);
  }

  function setPromoMsg(text, kind) {
    const m = $('promoMsg');
    m.textContent = text;
    m.className = 'promo-msg' + (kind ? ' ' + kind : '');
  }

  $('optVibrate').addEventListener('change', e => {
    progress.settings.vibrate = e.target.checked;
    game.vibrate = e.target.checked;
    saveProgress(progress);
  });

  function usePromo() {
    const code = $('promoInput').value.trim();
    if (!code) return;
    if (code === PROMO_UNLOCK_ALL) {
      progress.allUnlocked = true;
      saveProgress(progress);
      setPromoMsg('🎉 Tüm bölümlerin kilidi açıldı!', 'ok');
    } else {
      setPromoMsg('Geçersiz kod', 'bad');
    }
  }
  $('btnPromo').addEventListener('click', usePromo);
  $('promoInput').addEventListener('keydown', e => { if (e.key === 'Enter') usePromo(); });

  $('btnReset').addEventListener('click', () => {
    if (!confirm('Tüm ilerleme, süreler ve açılan bölümler silinsin mi?')) return;
    const keep = progress.settings;
    progress = { unlocked: 1, best: {}, settings: keep };
    saveProgress(progress);
    setPromoMsg('İlerleme sıfırlandı', 'ok');
  });

  // ---------- Oyun ----------
  let current = -1, timerId = 0;

  const game = new PuzzleGame({
    viewport: $('viewport'),
    world: $('world'),
    board: $('board'),
    ghost: $('ghost'),
    topbar: document.querySelector('.topbar'),
    bottombar: document.querySelector('.bottombar'),
    onProgress: (done, total) => { $('progress').textContent = `${done} / ${total}`; },
    onWin: secs => win(secs),
  });

  game.vibrate = progress.settings.vibrate;
  window.__game = game; // test/hata ayıklama için

  async function openLevel(i) {
    current = i;
    showScreen(gameScreen);
    hide('winPop'); hide('previewPop');
    $('btnGhost').classList.remove('on');
    $('lvlLabel').textContent = `Bölüm ${i + 1}`;
    $('progress').textContent = '';
    $('timer').textContent = '0:00';
    $('previewImg').src = IMG_DIR + LEVELS[i].img;
    $('loading').classList.remove('hidden');
    clearInterval(timerId);
    try {
      await game.start(LEVELS[i], levelGrid(i));
    } catch (err) {
      alert(err.message);
      backToMenu();
      return;
    } finally {
      $('loading').classList.add('hidden');
    }
    timerId = setInterval(() => { $('timer').textContent = fmt(game.elapsed()); }, 500);
  }

  function win(secs) {
    clearInterval(timerId);
    const n = current + 1;
    if (!progress.best[n] || secs < progress.best[n]) progress.best[n] = Math.round(secs);
    progress.unlocked = Math.max(progress.unlocked, n + 1);
    saveProgress(progress);

    const bonus = LEVELS[current].bonus || [];
    $('winBonusBox').classList.toggle('hidden', !bonus.length);
    fillStrip($('winBonus'), current, null, src => openPreview(current, src));

    $('winTime').textContent = `Süre: ${fmt(secs)}`;
    const hasNext = current + 1 < LEVELS.length;
    $('btnNext').classList.toggle('hidden', !hasNext);
    $('winMore').classList.toggle('hidden', hasNext);
    show('winPop');
  }

  function backToMenu() {
    clearInterval(timerId);
    game.clear();
    buildMenu();
    showScreen(menu);
  }

  const show = id => $(id).classList.remove('hidden');
  const hide = id => $(id).classList.add('hidden');

  $('btnBack').addEventListener('click', backToMenu);
  $('btnFit').addEventListener('click', () => game.fit());
  $('btnGhost').addEventListener('click', e => e.currentTarget.classList.toggle('on', game.toggleGhost()));
  // ---------- Resim önizleme + bonus kareler ----------
  // Bonus kareler bölüm bitene kadar karanlık ve "?" işaretli görünür.
  function fillStrip(el, i, activeSrc, onPick) {
    const L = LEVELS[i];
    const solved = !!progress.best[i + 1];
    const items = [{ src: IMG_DIR + L.img, thumb: THUMB_DIR + L.img, locked: false }];
    (L.bonus || []).forEach(b => items.push({ src: BONUS_DIR + b, thumb: BONUS_DIR + 't_' + b, locked: !solved }));
    el.innerHTML = '';
    if (items.length < 2 && el.id === 'previewStrip') return;
    items.forEach(it => {
      if (el.id === 'winBonus' && it.src === IMG_DIR + L.img) return; // kazanınca sadece bonuslar
      const b = document.createElement('button');
      b.className = 'bonus-tile' + (it.locked ? ' locked' : '') + (it.src === activeSrc ? ' active' : '');
      b.innerHTML = `<img src="${it.thumb}" alt="" draggable="false">`;
      b.addEventListener('click', e => {
        e.stopPropagation();
        if (!it.locked) onPick(it.src);
      });
      el.appendChild(b);
    });
  }

  function openPreview(i, src) {
    src = src || IMG_DIR + LEVELS[i].img;
    $('previewImg').src = src;
    fillStrip($('previewStrip'), i, src, s => openPreview(i, s));
    const hasLocked = (LEVELS[i].bonus || []).length && !progress.best[i + 1];
    $('previewHint').textContent = hasLocked
      ? 'Bonus kareler bölümü bitirince açılır · Kapatmak için dokun'
      : 'Kapatmak için dokun';
    show('previewPop');
  }

  $('btnPreview').addEventListener('click', () => openPreview(current));
  $('previewPop').addEventListener('click', () => hide('previewPop'));
  $('btnNext').addEventListener('click', () => openLevel(current + 1));
  $('btnMenu').addEventListener('click', backToMenu);
  $('btnReplay').addEventListener('click', () => openLevel(current));

  buildMenu();
  if (unlockAll) showScreen(menu); // test adresi: doğrudan bölümler
})();
