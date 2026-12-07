// ===== Bölüm ayarları =====
// 1-10. bölümler: parçalar büyükten küçüğe. Koyu alanı çok olan (zor) görseller,
// parçaları büyük olan ilk bölümlere konuldu.
// 11. bölüm ve sonrası: HARD_PIECES civarında sabit, zor boyut.

const IMG_DIR = 'assets/puzzles/';
const THUMB_DIR = 'assets/thumbs/';

// 11+ bölümler için hedef parça sayısı (4:3 görselde 12x9 = 108 parça)
const HARD_PIECES = 108;

const LEVELS = [
  { img: 'pet_07.jpg', w: 1536, h: 2048, cols: 2,  rows: 3  }, //  1 -   6 parça (en koyu görsel)
  { img: 'pet_02.jpg', w: 2048, h: 1536, cols: 4,  rows: 3  }, //  2 -  12 parça
  { img: 'pet_03.jpg', w: 2048, h: 1536, cols: 5,  rows: 4  }, //  3 -  20 parça
  { img: 'pet_06.jpg', w: 2048, h: 1536, cols: 6,  rows: 5  }, //  4 -  30 parça
  { img: 'pet_08.jpg', w: 1536, h: 2048, cols: 5,  rows: 7  }, //  5 -  35 parça
  { img: 'pet_04.jpg', w: 2048, h: 1536, cols: 8,  rows: 6  }, //  6 -  48 parça
  { img: 'pet_10.jpg', w: 1920, h: 1080, cols: 9,  rows: 6  }, //  7 -  54 parça
  { img: 'pet_01.jpg', w: 1536, h: 2048, cols: 7,  rows: 9  }, //  8 -  63 parça
  { img: 'pet_09.jpg', w: 2048, h: 1536, cols: 10, rows: 7  }, //  9 -  70 parça
  { img: 'pet_05.jpg', w: 1536, h: 2048, cols: 8,  rows: 11 }, // 10 -  88 parça (en aydınlık görsel)
  // 11+ : sabit zor boyut (cols/rows yok, HARD_PIECES'e göre hesaplanır).
  // bonus: aynı anın benzer kareleri; bölüm bitince açılır.
  { img: 'pet_11.jpg', w: 1536, h: 2048 },
  { img: 'pet_12.jpg', w: 2048, h: 1307 },
  { img: 'pet_13.jpg', w: 2048, h: 1536 },
  { img: 'pet_14.jpg', w: 2048, h: 1536 },
  { img: 'pet_15.jpg', w: 1536, h: 2048 },
  { img: 'pet_16.jpg', w: 2048, h: 1536 },
  { img: 'pet_17.jpg', w: 2048, h: 1536, bonus: ['bonus_17_1.jpg'] },
  { img: 'pet_18.jpg', w: 2048, h: 1536 },
  { img: 'pet_19.jpg', w: 1536, h: 2048 },
  { img: 'pet_20.jpg', w: 2048, h: 1536, bonus: ['bonus_20_1.jpg', 'bonus_20_2.jpg', 'bonus_20_3.jpg'] },
  { img: 'pet_21.jpg', w: 2048, h: 1536, bonus: ['bonus_21_1.jpg', 'bonus_21_2.jpg', 'bonus_21_3.jpg'] },
  { img: 'pet_22.jpg', w: 1536, h: 2048, bonus: ['bonus_22_1.jpg'] },
  { img: 'pet_23.jpg', w: 2048, h: 1536 },
  { img: 'pet_24.jpg', w: 1536, h: 2048 },
  { img: 'pet_25.jpg', w: 1536, h: 2048 },
  { img: 'pet_26.jpg', w: 1536, h: 2048 },
  { img: 'pet_27.jpg', w: 1536, h: 2048 },
  { img: 'pet_28.jpg', w: 2048, h: 1536 },
  { img: 'pet_29.jpg', w: 1536, h: 2048 },
  { img: 'pet_30.jpg', w: 1536, h: 2048 },
  { img: 'pet_31.jpg', w: 2048, h: 1536 },
  { img: 'pet_32.jpg', w: 2048, h: 1536 },
  { img: 'pet_33.jpg', w: 2048, h: 1536 },
  { img: 'pet_34.jpg', w: 2048, h: 1536, bonus: ['bonus_34_1.jpg'] },
];
const BONUS_DIR = 'assets/bonus/';

// Görselin oranına göre parçaları kareye en yakın tutan ızgarayı bulur.
function hardGrid(w, h) {
  const ar = w / h;
  let best = null;
  for (let r = 2; r <= 24; r++) {
    const c = Math.max(2, Math.round(r * ar));
    const d = Math.abs(r * c - HARD_PIECES);
    if (!best || d < best.d) best = { cols: c, rows: r, d };
  }
  return { cols: best.cols, rows: best.rows };
}

function levelGrid(index) {
  const L = LEVELS[index];
  return L.cols ? { cols: L.cols, rows: L.rows } : hardGrid(L.w, L.h);
}
