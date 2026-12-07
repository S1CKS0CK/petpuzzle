// Yapboz parçası şekilleri ve çizimi
const Jigsaw = (() => {
  // Kanonik çıkıntı şekli: (t: kenar boyunca 0..1, h: dışa doğru). Kübik bezier segmentleri.
  const TAB = [
    [[0.30, 0], [0.40, 0], [0.39, 0.07]],
    [[0.38, 0.13], [0.31, 0.25], [0.50, 0.25]],
    [[0.69, 0.25], [0.62, 0.13], [0.61, 0.07]],
    [[0.60, 0], [0.70, 0], [1, 0]],
  ];

  // Bir kenarın nokta listesi: [P0, C1, C2, P1, C1, C2, P2, ...] (dünya koordinatları)
  function edgePoints(ax, ay, ux, uy, L, S, dir) {
    const nx = uy, ny = ux; // yatay kenar için aşağı (+y), dikey kenar için sağa (+x)
    if (dir === 0) {
      const bx = ax + ux * L, by = ay + uy * L;
      return [[ax, ay], [ax, ay], [bx, by], [bx, by]];
    }
    const j = (Math.random() - 0.5) * 0.08; // çıkıntının konumu biraz kaysın
    const k = 0.9 + Math.random() * 0.15;    // boyutu biraz değişsin
    const pts = [[ax, ay]];
    TAB.forEach((seg, si) => {
      seg.forEach(([t, h], pi) => {
        const isEnd = si === TAB.length - 1 && pi === 2;
        const tt = isEnd ? t : (0.5 + j) + (t - 0.5) * k;
        const hh = h * k * dir * S;
        pts.push([ax + ux * tt * L + nx * hh, ay + uy * tt * L + ny * hh]);
      });
    });
    return pts;
  }

  function buildEdges(cols, rows, cw, ch, S) {
    const rnd = () => (Math.random() < 0.5 ? 1 : -1);
    const h = []; // h[r][c]: y = r*ch çizgisi, soldan sağa
    for (let r = 0; r <= rows; r++) {
      h.push([]);
      for (let c = 0; c < cols; c++) {
        const dir = r === 0 || r === rows ? 0 : rnd();
        h[r].push(edgePoints(c * cw, r * ch, 1, 0, cw, S, dir));
      }
    }
    const v = []; // v[r][c]: x = c*cw çizgisi, yukarıdan aşağı
    for (let r = 0; r < rows; r++) {
      v.push([]);
      for (let c = 0; c <= cols; c++) {
        const dir = c === 0 || c === cols ? 0 : rnd();
        v[r].push(edgePoints(c * cw, r * ch, 0, 1, ch, S, dir));
      }
    }
    return { h, v };
  }

  // Parçanın yolu (saat yönünde), tuvalin sol-üst köşesine (ox, oy) göre
  function piecePath(edges, r, c, ox, oy) {
    const sides = [
      edges.h[r][c],
      edges.v[r][c + 1],
      edges.h[r + 1][c].slice().reverse(),
      edges.v[r][c].slice().reverse(),
    ];
    const p = new Path2D();
    p.moveTo(sides[0][0][0] - ox, sides[0][0][1] - oy);
    for (const pts of sides) {
      for (let i = 1; i < pts.length; i += 3) {
        p.bezierCurveTo(
          pts[i][0] - ox, pts[i][1] - oy,
          pts[i + 1][0] - ox, pts[i + 1][1] - oy,
          pts[i + 2][0] - ox, pts[i + 2][1] - oy
        );
      }
    }
    p.closePath();
    return p;
  }

  // loose=true: gölge + açık renkli kenar (koyu parçalar da seçilebilsin)
  function renderPiece(canvas, img, path, ox, oy, S, loose) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';

    if (loose) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = S * 0.07;
      ctx.shadowOffsetY = S * 0.025;
      ctx.fillStyle = '#000';
      ctx.fill(path);
      ctx.restore();
    }

    ctx.save();
    ctx.clip(path);
    const W = img.naturalWidth, H = img.naturalHeight;
    const sx0 = Math.max(0, ox), sy0 = Math.max(0, oy);
    const sx1 = Math.min(W, ox + w), sy1 = Math.min(H, oy + h);
    if (sx1 > sx0 && sy1 > sy0) {
      ctx.drawImage(img, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - ox, sy0 - oy, sx1 - sx0, sy1 - sy0);
    }
    if (loose) {
      ctx.lineWidth = Math.max(2, S * 0.03);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.stroke(path); // klip içinde kaldığı için sadece iç yarısı görünür
    }
    ctx.restore();
  }

  return { buildEdges, piecePath, renderPiece };
})();
