// Oyun alanı: parçalar, sürükleme, yakınlaştırma/kaydırma, yerine oturtma
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Görsel yüklenemedi: ' + src));
    img.src = src;
  });
}

class PuzzleGame {
  constructor(o) {
    this.viewport = o.viewport;
    this.world = o.world;
    this.board = o.board;
    this.ghost = o.ghost;
    this.topbar = o.topbar;
    this.bottombar = o.bottombar;
    this.onProgress = o.onProgress || (() => {});
    this.onWin = o.onWin || (() => {});

    this.pieces = [];
    this.view = { s: 1, tx: 0, ty: 0 };
    this.pointers = new Map();
    this.mode = null;
    this.hitCtx = document.createElement('canvas').getContext('2d');
    this.token = 0;
    this.raf = 0;
    this.bind();
  }

  // ---------- Kurulum ----------
  async start(def, grid) {
    const token = ++this.token;
    this.clear();
    const img = await loadImage(IMG_DIR + def.img);
    if (token !== this.token) return;

    const W = img.naturalWidth, H = img.naturalHeight;
    const { cols, rows } = grid;
    const cw = W / cols, ch = H / rows, S = Math.min(cw, ch);
    const m = Math.ceil(S * 0.36);
    Object.assign(this, { img, W, H, cols, rows, cw, ch, S, m });

    this.board.style.width = W + 'px';
    this.board.style.height = H + 'px';
    this.board.style.setProperty('--bw', Math.max(3, W * 0.004) + 'px');
    this.ghost.src = img.src;

    const edges = Jigsaw.buildEdges(cols, rows, cw, ch, S);
    let z = 10;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ox = c * cw - m, oy = r * ch - m;
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(cw + 2 * m);
        canvas.height = Math.ceil(ch + 2 * m);
        canvas.className = 'piece';
        canvas.style.width = canvas.width + 'px';
        canvas.style.height = canvas.height + 'px';
        const path = Jigsaw.piecePath(edges, r, c, ox, oy);
        Jigsaw.renderPiece(canvas, img, path, ox, oy, S, true);
        const p = { r, c, el: canvas, path, x: 0, y: 0, tx: ox, ty: oy, w: canvas.width, h: canvas.height, locked: false, z: z++ };
        canvas.style.zIndex = p.z;
        this.world.appendChild(canvas);
        this.pieces.push(p);
      }
    }
    this.zTop = z;
    this.lockedCount = 0;
    this.scatter();
    this.fit();
    this.startTime = performance.now();
    this.finished = false;
    this.onProgress(0, this.pieces.length);
  }

  clear() {
    for (const p of this.pieces) p.el.remove();
    this.pieces = [];
    this.pointers.clear();
    this.mode = null;
    this.board.classList.remove('done', 'ghost');
  }

  elapsed() {
    return this.startTime ? (performance.now() - this.startTime) / 1000 : 0;
  }

  // Parçaları tahtanın etrafına, ekranın yönüne göre yerleştir (üst üste binmeden)
  scatter() {
    const { W, H, cw, ch, S } = this;
    const n = this.pieces.length;
    const vw = this.viewport.clientWidth;
    const vh = this.viewport.clientHeight - this.insets().top - this.insets().bottom;
    const A = vw / Math.max(1, vh);
    const sw = cw * 1.42, sh = ch * 1.42, gap = S * 0.3;

    const slotsFor = (padX, padY) => {
      const x0 = -padX, y0 = -padY, rw = W + 2 * padX, rh = H + 2 * padY;
      const nc = Math.floor(rw / sw), nr = Math.floor(rh / sh);
      const offX = x0 + (rw - nc * sw) / 2, offY = y0 + (rh - nr * sh) / 2;
      const out = [];
      for (let i = 0; i < nr; i++) {
        for (let j = 0; j < nc; j++) {
          const sx = offX + j * sw, sy = offY + i * sh;
          const hit = sx < W + gap && sx + sw > -gap && sy < H + gap && sy + sh > -gap;
          if (!hit) out.push({ x: sx + sw / 2, y: sy + sh / 2 });
        }
      }
      return out;
    };

    let padX = sw, padY = sh, slots = slotsFor(padX, padY);
    for (let i = 0; i < 400 && slots.length < n; i++) {
      const aspect = (W + 2 * padX) / (H + 2 * padY);
      if (aspect < A) padX += sw * 0.5; else padY += sh * 0.5;
      slots = slotsFor(padX, padY);
    }

    // Tahtaya en yakın yuvaları kullan, parçaları karıştır
    const bcx = W / 2, bcy = H / 2;
    slots.sort((a, b) => Math.hypot((a.x - bcx) / W, (a.y - bcy) / H) - Math.hypot((b.x - bcx) / W, (b.y - bcy) / H));
    slots = slots.slice(0, n);
    const order = this.pieces.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const k = Math.floor(Math.random() * (i + 1));
      [order[i], order[k]] = [order[k], order[i]];
    }

    let x0 = 0, y0 = 0, x1 = W, y1 = H;
    order.forEach((p, i) => {
      const s = slots[i];
      const jx = (Math.random() - 0.5) * cw * 0.15, jy = (Math.random() - 0.5) * ch * 0.15;
      p.x = s.x - p.w / 2 + jx;
      p.y = s.y - p.h / 2 + jy;
      this.setPos(p);
      x0 = Math.min(x0, s.x - sw / 2); y0 = Math.min(y0, s.y - sh / 2);
      x1 = Math.max(x1, s.x + sw / 2); y1 = Math.max(y1, s.y + sh / 2);
    });
    this.bounds = { x0, y0, x1, y1 };
  }

  setPos(p) {
    p.el.style.transform = `translate3d(${p.x}px,${p.y}px,0)`;
  }

  // ---------- Görünüm (yakınlaştırma / kaydırma) ----------
  insets() {
    return {
      top: this.topbar ? this.topbar.offsetHeight : 0,
      bottom: this.bottombar ? this.bottombar.offsetHeight : 0,
    };
  }

  fit() {
    if (!this.bounds) return;
    const { x0, y0, x1, y1 } = this.bounds;
    const vw = this.viewport.clientWidth, vh = this.viewport.clientHeight;
    const ins = this.insets();
    const ah = vh - ins.top - ins.bottom;
    const s = Math.min((vw * 0.97) / (x1 - x0), (ah * 0.97) / (y1 - y0));
    this.fitS = s;
    this.minS = s * 0.6;
    this.maxS = Math.max(s * 3, 1.6);
    this.view.s = s;
    this.view.tx = (vw - (x1 - x0) * s) / 2 - x0 * s;
    this.view.ty = ins.top + (ah - (y1 - y0) * s) / 2 - y0 * s;
    this.applyView();
  }

  applyView() {
    const { s, tx, ty } = this.view;
    this.world.style.transform = `translate3d(${tx}px,${ty}px,0) scale(${s})`;
  }

  clampView() {
    if (!this.bounds) return;
    const { x0, y0, x1, y1 } = this.bounds;
    const v = this.view;
    const vw = this.viewport.clientWidth, vh = this.viewport.clientHeight;
    // ekranın ortası oyun alanının içinde kalsın
    v.tx = Math.min(vw / 2 - x0 * v.s, Math.max(vw / 2 - x1 * v.s, v.tx));
    v.ty = Math.min(vh / 2 - y0 * v.s, Math.max(vh / 2 - y1 * v.s, v.ty));
  }

  zoomAt(sx, sy, newS) {
    const v = this.view;
    newS = Math.min(this.maxS, Math.max(this.minS, newS));
    const wx = (sx - v.tx) / v.s, wy = (sy - v.ty) / v.s;
    v.s = newS;
    v.tx = sx - wx * newS;
    v.ty = sy - wy * newS;
    this.clampView();
    this.applyView();
  }

  toWorld(sx, sy) {
    const v = this.view;
    return { x: (sx - v.tx) / v.s, y: (sy - v.ty) / v.s };
  }

  // ---------- Parça seçme ----------
  hitPiece(wx, wy) {
    const loose = this.pieces.filter(p => !p.locked).sort((a, b) => b.z - a.z);
    for (const p of loose) {
      const lx = wx - p.x, ly = wy - p.y;
      if (lx >= 0 && ly >= 0 && lx <= p.w && ly <= p.h && this.hitCtx.isPointInPath(p.path, lx, ly)) return p;
    }
    // Parmakla dokunurken biraz tolerans: en yakın parçanın merkezi yeterince yakınsa onu al
    const tol = this.S * 0.45 + 14 / this.view.s;
    let best = null, bd = Infinity;
    for (const p of loose) {
      const d = Math.hypot(wx - (p.x + p.w / 2), wy - (p.y + p.h / 2));
      if (d < tol && d < bd) { bd = d; best = p; }
    }
    // Doğru yerine oturmuş parçalar kilitli: seçilemez, taşınamaz
    return best;
  }

  bringToFront(p) {
    p.z = ++this.zTop;
    p.el.style.zIndex = p.z;
  }

  // ---------- Dokunma / fare ----------
  bind() {
    const vp = this.viewport;
    vp.addEventListener('pointerdown', e => this.onDown(e));
    vp.addEventListener('pointermove', e => this.onMove(e));
    vp.addEventListener('pointerup', e => this.onUp(e));
    vp.addEventListener('pointercancel', e => this.onUp(e));
    vp.addEventListener('wheel', e => {
      e.preventDefault();
      this.zoomAt(e.clientX, e.clientY, this.view.s * Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
    vp.addEventListener('contextmenu', e => e.preventDefault());
    vp.addEventListener('dragstart', e => e.preventDefault()); // tarayıcının resim sürüklemesi parçayı iptal etmesin
    // Pencere boyutu ciddi değişirse (ör. telefon döndürülürse) yeniden sığdır,
    // küçük değişimlerde (adres çubuğu gizlenmesi vb.) görünümü bozma
    this.lastSize = { w: window.innerWidth, h: window.innerHeight };
    window.addEventListener('resize', () => {
      if (!this.pieces.length) return;
      const w = window.innerWidth, h = window.innerHeight, ls = this.lastSize;
      if (Math.abs(w - ls.w) / ls.w > 0.2 || Math.abs(h - ls.h) / ls.h > 0.2) {
        this.lastSize = { w, h };
        this.fit();
      } else {
        this.clampView();
        this.applyView();
      }
    });
  }

  onDown(e) {
    if (this.finished) return;
    vpCapture(this.viewport, e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.pointers.size === 1) {
      const w = this.toWorld(e.clientX, e.clientY);
      const p = this.hitPiece(w.x, w.y);
      if (p) {
        this.mode = 'drag';
        this.edgeSince = 0;
        this.dragPiece = p;
        this.dragOff = { x: w.x - p.x, y: w.y - p.y };
        this.dragId = e.pointerId;
        this.lastPt = { x: e.clientX, y: e.clientY };
        this.bringToFront(p);
        p.el.classList.add('dragging');
        if (!this.raf) this.raf = requestAnimationFrame(this.tick);
      } else {
        this.startPan(e.pointerId);
      }
    } else if (this.pointers.size === 2) {
      if (this.mode === 'drag') this.endDrag();
      this.startPinch();
    }
  }

  startPan(id) {
    const pt = this.pointers.get(id);
    this.mode = 'pan';
    this.panId = id;
    this.panStart = { x: pt.x, y: pt.y, tx: this.view.tx, ty: this.view.ty };
    this.viewport.classList.add('panning');
  }

  startPinch() {
    const [a, b] = [...this.pointers.values()];
    this.mode = 'pinch';
    this.pinch = {
      d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2,
      s: this.view.s, tx: this.view.tx, ty: this.view.ty,
    };
  }

  onMove(e) {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.mode === 'drag' && e.pointerId === this.dragId) {
      this.lastPt = { x: e.clientX, y: e.clientY };
      this.moveDrag();
    } else if (this.mode === 'pan' && e.pointerId === this.panId) {
      const ps = this.panStart;
      this.view.tx = ps.tx + (e.clientX - ps.x);
      this.view.ty = ps.ty + (e.clientY - ps.y);
      this.clampView();
      this.applyView();
    } else if (this.mode === 'pinch' && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const pi = this.pinch;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const s = Math.min(this.maxS, Math.max(this.minS, pi.s * d / pi.d));
      const wx = (pi.mx - pi.tx) / pi.s, wy = (pi.my - pi.ty) / pi.s;
      this.view.s = s;
      this.view.tx = mx - wx * s;
      this.view.ty = my - wy * s;
      this.clampView();
      this.applyView();
    }
  }

  moveDrag() {
    const p = this.dragPiece;
    if (!p) return;
    const w = this.toWorld(this.lastPt.x, this.lastPt.y);
    p.x = w.x - this.dragOff.x;
    p.y = w.y - this.dragOff.y;
    this.setPos(p);
  }

  // Parçayı ekran kenarına sürükleyince görünüm kendiliğinden kaysın
  tick = () => {
    if (this.mode !== 'drag') { this.raf = 0; return; }
    // Sadece ekranın en kenarında ve parmak orada yarım saniye bekleyince, yavaşça kaydır
    const pt = this.lastPt, E = 28, SP = 6;
    const vw = this.viewport.clientWidth, vh = this.viewport.clientHeight;
    let dx = 0, dy = 0;
    if (pt.x < E) dx = SP;
    else if (pt.x > vw - E) dx = -SP;
    if (pt.y < E) dy = SP;
    else if (pt.y > vh - E) dy = -SP;
    const now = performance.now();
    if (!dx && !dy) this.edgeSince = 0;
    else if (!this.edgeSince) this.edgeSince = now;
    if ((dx || dy) && now - this.edgeSince > 500) {
      this.view.tx += dx;
      this.view.ty += dy;
      this.clampView();
      this.applyView();
      this.moveDrag();
    }
    this.raf = requestAnimationFrame(this.tick);
  };

  onUp(e) {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.delete(e.pointerId);

    if (this.mode === 'drag' && e.pointerId === this.dragId) {
      this.endDrag();
      this.mode = null;
    } else if (this.mode === 'pinch') {
      if (this.pointers.size === 1) this.startPan([...this.pointers.keys()][0]);
      else if (this.pointers.size === 0) this.mode = null;
    } else if (this.mode === 'pan' && this.pointers.size === 0) {
      this.mode = null;
    }
    if (this.pointers.size === 0) this.viewport.classList.remove('panning');
  }

  endDrag() {
    const p = this.dragPiece;
    this.dragPiece = null;
    if (!p) return;
    p.el.classList.remove('dragging');
    const tol = Math.min(this.S * 0.45, Math.max(this.S * 0.28, 18 / this.view.s));
    if (Math.hypot(p.x - p.tx, p.y - p.ty) < tol) this.lock(p);
  }

  lock(p) {
    p.locked = true;
    p.x = p.tx;
    p.y = p.ty;
    this.setPos(p);
    p.z = 1;
    p.el.style.zIndex = 1;
    Jigsaw.renderPiece(p.el, this.img, p.path, p.tx, p.ty, this.S, false);
    p.el.classList.add('locked', 'snap');
    setTimeout(() => p.el.classList.remove('snap'), 400);
    if (this.vibrate !== false && navigator.vibrate) navigator.vibrate(12);
    this.lockedCount++;
    this.onProgress(this.lockedCount, this.pieces.length);
    if (this.lockedCount === this.pieces.length) this.finish();
  }

  finish() {
    this.finished = true;
    const secs = this.elapsed();
    this.board.classList.add('done');
    setTimeout(() => this.pieces.forEach(p => p.el.classList.add('fade')), 300);
    this.fit();
    setTimeout(() => this.onWin(secs), 1100);
  }

  toggleGhost() {
    return this.board.classList.toggle('ghost');
  }
}

function vpCapture(el, id) {
  try { el.setPointerCapture(id); } catch (_) { /* yoksay */ }
}
