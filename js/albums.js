// Cats: kedi albümleri ve tam ekran fotoğraf görüntüleyici
(() => {
  const STORE = 'petpuzzle.progress.v1';
  const $ = id => document.getElementById(id);

  // Fotoğraf -> bölüm numarası (fotoğraf o bölüm bitince açılır)
  const photoLevel = {};
  LEVELS.forEach((L, i) => {
    photoLevel['puzzles/' + L.img] = i + 1;
    (L.bonus || []).forEach(b => { photoLevel['bonus/' + b] = i + 1; });
  });

  const solvedLevels = () => {
    try { return (JSON.parse(localStorage.getItem(STORE)) || {}).best || {}; } catch (_) { return {}; }
  };
  const isOpen = (p, best) => !!best[photoLevel[p]];
  const full = p => 'assets/' + p;
  const thumb = p => p.startsWith('puzzles/')
    ? 'assets/thumbs/' + p.slice(8)
    : 'assets/bonus/t_' + p.slice(6);

  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  }

  // ---------- Kedi listesi ----------
  function buildCats() {
    const best = solvedLevels();
    const grid = $('catGrid');
    grid.innerHTML = '';
    CAT_ALBUMS.forEach((a, idx) => {
      const open = a.photos.filter(p => isOpen(p, best)).length;
      const coverOpen = isOpen(a.cover, best);
      const card = document.createElement('button');
      card.className = 'cat-card';
      card.innerHTML = `
        <div class="cat-cover${coverOpen ? '' : ' locked'}"><img src="${thumb(a.cover)}" alt="" draggable="false"></div>
        <div class="cat-name">${a.name}</div>
        <div class="cat-count">${open} / ${a.photos.length} fotoğraf</div>`;
      card.addEventListener('click', () => openAlbum(idx));
      grid.appendChild(card);
    });
  }

  // ---------- Albüm ----------
  let album = null;
  function openAlbum(idx) {
    album = CAT_ALBUMS[idx];
    const best = solvedLevels();
    $('albumTitle').textContent = album.name;
    const open = album.photos.filter(p => isOpen(p, best));
    $('albumInfo').textContent = open.length === album.photos.length
      ? `${album.photos.length} fotoğraf`
      : `${open.length} / ${album.photos.length} fotoğraf açık · kilitli fotoğraflar bölümleri bitirince açılır`;
    const grid = $('albumGrid');
    grid.innerHTML = '';
    album.photos.forEach(p => {
      const ok = isOpen(p, best);
      const t = document.createElement('button');
      t.className = 'album-tile' + (ok ? '' : ' locked');
      t.innerHTML = `<img src="${thumb(p)}" alt="" loading="lazy" draggable="false">` +
        (ok ? '' : `<span class="lvl">Bölüm ${photoLevel[p]}</span>`);
      if (ok) t.addEventListener('click', () => openViewer(open, open.indexOf(p)));
      grid.appendChild(t);
    });
    show('album');
  }

  $('btnCats').addEventListener('click', () => { buildCats(); show('cats'); });
  $('btnAlbumBack').addEventListener('click', () => { buildCats(); show('cats'); });

  // ---------- Görüntüleyici: kaydırarak geçiş, iki parmakla / çift dokunarak yakınlaştırma ----------
  const viewer = $('viewer'), stage = $('viewerStage'), img = $('viewerImg');
  let list = [], pos = 0;
  let v = { s: 1, x: 0, y: 0 };
  const ptrs = new Map();
  let gesture = null, lastTap = 0;

  function openViewer(photos, i) {
    list = photos; pos = i;
    viewer.classList.remove('hidden');
    load();
  }
  function closeViewer() { viewer.classList.add('hidden'); ptrs.clear(); gesture = null; }
  function load() {
    reset();
    img.src = full(list[pos]);
    $('viewerCount').textContent = `${pos + 1} / ${list.length}`;
    $('viewerPrev').classList.toggle('hidden', pos === 0);
    $('viewerNext').classList.toggle('hidden', pos === list.length - 1);
  }
  function go(d) {
    const n = pos + d;
    if (n < 0 || n >= list.length) { reset(); return; }
    pos = n; load();
  }
  function reset() { v = { s: 1, x: 0, y: 0 }; apply(true); }
  function apply(anim) {
    img.style.transition = anim ? 'transform .2s' : 'none';
    img.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.s})`;
  }
  function clamp() {
    const r = stage.getBoundingClientRect();
    const w = img.offsetWidth * v.s, h = img.offsetHeight * v.s;
    const mx = Math.max(0, (w - r.width) / 2), my = Math.max(0, (h - r.height) / 2);
    v.x = Math.min(mx, Math.max(-mx, v.x));
    v.y = Math.min(my, Math.max(-my, v.y));
  }
  // (cx, cy) ekran noktası etrafında yakınlaştır
  function zoomTo(s, cx, cy) {
    const r = stage.getBoundingClientRect();
    const ox = cx - (r.left + r.width / 2), oy = cy - (r.top + r.height / 2);
    s = Math.min(4, Math.max(1, s));
    v.x = ox - (ox - v.x) * (s / v.s);
    v.y = oy - (oy - v.y) * (s / v.s);
    v.s = s;
    if (s === 1) { v.x = 0; v.y = 0; }
    clamp();
  }

  stage.addEventListener('pointerdown', e => {
    try { stage.setPointerCapture(e.pointerId); } catch (_) {}
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) {
      gesture = { type: 'one', sx: e.clientX, sy: e.clientY, vx: v.x, vy: v.y, t: performance.now() };
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      gesture = { type: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s: v.s,
                  mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    }
  });
  stage.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId) || !gesture) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture.type === 'pinch' && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      zoomTo(gesture.s * d / gesture.d, gesture.mx, gesture.my);
      apply(false);
    } else if (gesture.type === 'one') {
      const dx = e.clientX - gesture.sx, dy = e.clientY - gesture.sy;
      if (v.s > 1) { v.x = gesture.vx + dx; v.y = gesture.vy + dy; clamp(); }
      else { v.x = dx; v.y = 0; } // büyütülmemişken yana kaydırma = sonraki/önceki
      apply(false);
    }
  });
  function end(e) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (!gesture) return;
    if (gesture.type === 'one' && ptrs.size === 0) {
      const dx = e.clientX - gesture.sx, dy = e.clientY - gesture.sy;
      const moved = Math.hypot(dx, dy) > 10;
      if (v.s === 1 && moved && Math.abs(dx) > 60) { go(dx < 0 ? 1 : -1); gesture = null; return; }
      if (v.s === 1) { v.x = 0; apply(true); }
      if (!moved) {
        const now = performance.now();
        if (now - lastTap < 300) { // çift dokunma: yakınlaştır / geri al
          if (v.s > 1) reset(); else { zoomTo(2.5, e.clientX, e.clientY); apply(true); }
          lastTap = 0;
        } else lastTap = now;
      }
      gesture = null;
    } else if (gesture.type === 'pinch') {
      if (ptrs.size === 1) {
        const [p] = [...ptrs.values()];
        gesture = { type: 'one', sx: p.x, sy: p.y, vx: v.x, vy: v.y };
      } else if (ptrs.size === 0) gesture = null;
      if (v.s < 1.05) reset();
    }
  }
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    zoomTo(v.s * Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY);
    apply(false);
  }, { passive: false });

  $('viewerClose').addEventListener('click', closeViewer);
  $('viewerPrev').addEventListener('click', () => go(-1));
  $('viewerNext').addEventListener('click', () => go(1));
  document.addEventListener('keydown', e => {
    if (viewer.classList.contains('hidden')) return;
    if (e.key === 'Escape') closeViewer();
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'ArrowLeft') go(-1);
  });
})();
