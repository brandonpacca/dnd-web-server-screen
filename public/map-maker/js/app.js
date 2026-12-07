/* Atlante — creatore di mappe fantasy per GDR.
 * Tutto lato client: terreno a griglia di biomi, icone, percorsi, testi,
 * generatore procedurale, import/export del progetto (.atlas.json) e dell'immagine. */
'use strict';

(() => {
  const { mulberry32, hashString, createPerlin } = window.AtlasNoise;
  const Icons = window.AtlasIcons;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  /* ================================================================ costanti */
  const CELL = 2; // pixel mondo per cella di terreno
  const FORMAT = 'atlante-map';
  const VERSION = 1;
  const AUTOSAVE_KEY = 'atlante:autosave';

  const SIZES = {
    small: [1600, 1100], medium: [2400, 1600], large: [3200, 2200],
    square: [2000, 2000], portrait: [1600, 2200],
  };

  const BIOMES = [
    { key: 'water', name: 'Acqua' },
    { key: 'grass', name: 'Pianura' },
    { key: 'forest', name: 'Bosco' },
    { key: 'desert', name: 'Deserto' },
    { key: 'snow', name: 'Neve' },
    { key: 'rock', name: 'Altopiano' },
    { key: 'swamp', name: 'Palude' },
    { key: 'beach', name: 'Spiaggia' },
    { key: 'ash', name: 'Terre bruciate' },
    { key: 'farm', name: 'Campi' },
  ];
  const B = Object.fromEntries(BIOMES.map((b, i) => [b.key, i]));

  const FONTS = ['Cinzel', 'IM Fell English', 'MedievalSharp', 'Uncial Antiqua', 'Georgia', 'Palatino Linotype'];

  const PATH_STYLES = {
    river: { name: 'Fiume', width: 5 },
    road: { name: 'Strada', width: 3 },
    trail: { name: 'Sentiero', width: 3 },
    border: { name: 'Confine', width: 4 },
    wall: { name: 'Mura', width: 6 },
  };

  const THEMES = {
    parchment: {
      name: 'Pergamena antica',
      ocean: '#b7cdc6', shallow: '#d6e2d4', coast: '#3b2a1a', ring: '#5f7f7c', ringAlpha: 0.55, variation: 1,
      biomes: { grass: '#e6d7a6', forest: '#cbc893', desert: '#eed79c', snow: '#f5f0e2', rock: '#d6c4a0', swamp: '#bcbd8c', beach: '#f0e0b0', ash: '#a99c8b', farm: '#ddd093' },
      label: '#3b2a1a', halo: 'rgba(242,230,198,0.85)', grid: '#3b2a1a',
      paper: 0.6, vignette: 'rgba(90,55,20,0.42)', frame: '#3b2a1a',
      path: { river: '#5d8697', road: '#6b4a2e', trail: '#6b4a2e', border: '#8c2f2f', wall: '#4a3826' },
      icon: { ink: '#3b2a1a', light: '#f1e5c4', shade: '#c9b38a', dark: '#3b2a1a', snow: '#fbf8f0', green: '#a6b37a', greenDark: '#748453', trunk: '#7a5636', wall: '#f0e5c9', wallShade: '#d5c49e', roof: '#b4653f', accent: '#a83b2b', water: '#5d8697', smoke: '#cfc6b4', sand: '#ecd59c', bone: '#efe6cc' },
    },
    atlas: {
      name: 'Atlante a colori',
      ocean: '#3d78a8', shallow: '#78b2d4', coast: '#1d2730', ring: '#cfe6f3', ringAlpha: 0.5, variation: 1,
      biomes: { grass: '#9fc46c', forest: '#5f9548', desert: '#e5ca85', snow: '#f4f6f8', rock: '#ab9d85', swamp: '#7d8c57', beach: '#efdea2', ash: '#6d5d57', farm: '#cbcf70' },
      label: '#1e2226', halo: 'rgba(255,255,255,0.8)', grid: '#1e2226',
      paper: 0.28, vignette: 'rgba(0,0,0,0.28)', frame: '#2a2420',
      path: { river: '#3d78a8', road: '#7a5230', trail: '#6e5238', border: '#c0392b', wall: '#4a4038' },
      icon: { ink: '#23272b', light: '#d9d0bf', shade: '#9e917b', dark: '#2b2b2b', snow: '#ffffff', green: '#62a24a', greenDark: '#3d7433', trunk: '#6d4a2c', wall: '#f2e8d4', wallShade: '#cfc1a5', roof: '#c4533b', accent: '#d23b2b', water: '#3d78a8', smoke: '#b9b9b9', sand: '#e5ca85', bone: '#f2ecdc' },
    },
    night: {
      name: 'Notte stellata',
      ocean: '#0f1c2c', shallow: '#1d3854', coast: '#d8c48e', ring: '#5c7fa3', ringAlpha: 0.6, variation: 0.8,
      biomes: { grass: '#33433a', forest: '#24362d', desert: '#4d4533', snow: '#8f9aab', rock: '#424249', swamp: '#2e3529', beach: '#544c3b', ash: '#2b2326', farm: '#424532' },
      label: '#f1e3b6', halo: 'rgba(8,14,24,0.85)', grid: '#d8c48e',
      paper: 0.18, vignette: 'rgba(0,0,0,0.6)', frame: '#d8c48e',
      path: { river: '#5884b0', road: '#bfa06a', trail: '#bfa06a', border: '#d9665a', wall: '#d8c48e' },
      icon: { ink: '#e6d6a8', light: '#3a4252', shade: '#262b36', dark: '#0b0e14', snow: '#cfd8e6', green: '#35574a', greenDark: '#223a31', trunk: '#5a4636', wall: '#4a4f5e', wallShade: '#363a46', roof: '#7a3f3f', accent: '#e0a040', water: '#5884b0', smoke: '#5a6070', sand: '#5d5340', bone: '#cfc6ae' },
    },
    ink: {
      name: 'Inchiostro',
      ocean: '#f3f0e7', shallow: '#e9e5da', coast: '#111111', ring: '#444444', ringAlpha: 0.55, variation: 0.35,
      biomes: { grass: '#fdfbf5', forest: '#efede4', desert: '#f8f3e5', snow: '#ffffff', rock: '#e8e5dc', swamp: '#e4e3da', beach: '#faf6ea', ash: '#d3cfc7', farm: '#f5f1e3' },
      label: '#111111', halo: 'rgba(255,255,255,0.9)', grid: '#111111',
      paper: 0.35, vignette: 'rgba(0,0,0,0.12)', frame: '#111111',
      path: { river: '#222222', road: '#222222', trail: '#222222', border: '#222222', wall: '#111111' },
      icon: { ink: '#111111', light: '#ffffff', shade: '#cfcfcf', dark: '#111111', snow: '#ffffff', green: '#ffffff', greenDark: '#d5d5d5', trunk: '#888888', wall: '#ffffff', wallShade: '#d8d8d8', roof: '#9a9a9a', accent: '#333333', water: '#333333', smoke: '#e5e5e5', sand: '#f2f2f2', bone: '#ffffff' },
    },
  };

  const DEFAULT_SETTINGS = {
    coastLines: true, paper: true, vignette: true, frame: true,
    grid: 'none', gridSize: 80, gridOpacity: 0.3,
    scaleBar: true, scaleValue: 100, scaleUnit: 'leghe',
    layers: { stamps: true, paths: true, labels: true, images: true },
  };

  /* ================================================================== stato */
  const state = {
    name: 'Nuova mappa',
    width: 2400, height: 1600,
    theme: 'parchment',
    settings: structuredClone(DEFAULT_SETTINGS),
    objects: [],
    assets: {}, // id -> dataURL (immagini di riferimento)
    nextId: 1,
  };
  let gw = 0, gh = 0, cells = null, varTex = null;
  const assetImages = new Map(); // id -> HTMLImageElement

  const view = { x: 0, y: 0, zoom: 1 };
  let tool = 'brush';
  let selectedId = null;

  const opts = {
    brush: { biome: B.grass, size: 90, rough: 0.55, mode: 'all' },
    fill: { biome: B.forest },
    stamp: { icon: 'mountain', size: 56, jitter: 0.2, scatter: false, radius: 90, density: 0.55, landOnly: true },
    path: { style: 'river', width: 5 },
    label: { font: 'Cinzel', size: 32 },
  };

  const theme = () => THEMES[state.theme] || THEMES.parchment;

  /* ================================================================ canvas */
  function makeCanvas(w, h) {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
    return cv;
  }
  const tmpPool = new Map();
  function tmp(key, w, h) {
    let t = tmpPool.get(key);
    if (!t || t.cv.width !== w || t.cv.height !== h) {
      const cv = makeCanvas(w, h);
      t = { cv, ctx: cv.getContext('2d') };
      tmpPool.set(key, t);
    }
    return t;
  }

  const viewCv = $('#view');
  const vctx = viewCv.getContext('2d');
  let colorCv, colorCtx, colorImg, maskCv, maskCtx, maskImg, baseCv, baseCtx, ringsCv = null;
  let palRGB = [];
  let ringsDirty = true;

  const P0 = createPerlin(1234), P1 = createPerlin(777);

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function initTerrain(w, h, fill = 0, data = null) {
    state.width = w; state.height = h;
    gw = Math.ceil(w / CELL); gh = Math.ceil(h / CELL);
    cells = data || new Uint8Array(gw * gh).fill(fill);
    // variazione cromatica statica (texture del terreno)
    varTex = new Int8Array(gw * gh);
    const rnd = mulberry32(99);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const v = P0.fbm(x / 50, y / 50, 3) * 18 + P0.noise(x / 5, y / 5) * 5 + (rnd() - 0.5) * 6;
        varTex[y * gw + x] = clamp(Math.round(v), -60, 60);
      }
    }
    colorCv = makeCanvas(gw, gh); colorCtx = colorCv.getContext('2d');
    colorImg = colorCtx.createImageData(gw, gh);
    maskCv = makeCanvas(gw, gh); maskCtx = maskCv.getContext('2d');
    maskImg = maskCtx.createImageData(gw, gh);
    baseCv = makeCanvas(w, h); baseCtx = baseCv.getContext('2d');
    updatePalette();
    recolor(0, 0, gw, gh);
    ringsDirty = true;
    composite();
  }

  function updatePalette() {
    const th = theme();
    palRGB = BIOMES.map(b => (b.key === 'water' ? [0, 0, 0] : hexToRgb(th.biomes[b.key])));
  }

  function recolor(x0, y0, x1, y1) {
    x0 = clamp(Math.floor(x0), 0, gw); y0 = clamp(Math.floor(y0), 0, gh);
    x1 = clamp(Math.ceil(x1), 0, gw); y1 = clamp(Math.ceil(y1), 0, gh);
    if (x1 <= x0 || y1 <= y0) return;
    const cd = colorImg.data, md = maskImg.data, k = theme().variation;
    for (let y = y0; y < y1; y++) {
      let i = y * gw + x0;
      for (let x = x0; x < x1; x++, i++) {
        const b = cells[i], p = i * 4;
        if (b === 0) { cd[p + 3] = 0; md[p + 3] = 0; continue; }
        const c = palRGB[b] || palRGB[1], v = varTex[i] * k;
        cd[p] = c[0] + v; cd[p + 1] = c[1] + v; cd[p + 2] = c[2] + v * 0.8; cd[p + 3] = 255;
        md[p + 3] = 255;
      }
    }
    colorCtx.putImageData(colorImg, 0, 0, x0, y0, x1 - x0, y1 - y0);
    maskCtx.putImageData(maskImg, 0, 0, x0, y0, x1 - x0, y1 - y0);
    ringsDirty = true;
  }

  function tint(src, color, key) {
    const t = tmp(key, src.width, src.height);
    t.ctx.globalCompositeOperation = 'source-over';
    t.ctx.clearRect(0, 0, src.width, src.height);
    t.ctx.drawImage(src, 0, 0);
    t.ctx.globalCompositeOperation = 'source-in';
    t.ctx.fillStyle = color;
    t.ctx.fillRect(0, 0, src.width, src.height);
    t.ctx.globalCompositeOperation = 'source-over';
    return t.cv;
  }

  function blur(src, factor, key) {
    let cur = src, w = src.width, h = src.height, i = 0;
    const target = Math.max(1, src.width / factor);
    while (w / 2 >= target) {
      w = Math.max(1, Math.round(w / 2)); h = Math.max(1, Math.round(h / 2));
      const t = tmp(key + (i++), w, h);
      t.ctx.clearRect(0, 0, w, h);
      t.ctx.imageSmoothingEnabled = true; t.ctx.imageSmoothingQuality = 'high';
      t.ctx.drawImage(cur, 0, 0, w, h);
      cur = t.cv;
    }
    return cur;
  }

  const DIR4 = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
  const DIR8 = [...DIR4, [1, 1], [-1, 1], [1, -1], [-1, -1]];

  function buildRings() {
    const A = tmp('dilA', gw, gh), Bc = tmp('dilB', gw, gh), R = tmp('rings', gw, gh), T = tmp('ringT', gw, gh);
    R.ctx.clearRect(0, 0, gw, gh);
    A.ctx.clearRect(0, 0, gw, gh);
    A.ctx.drawImage(maskCv, 0, 0);
    let prev = A, cur = Bc;
    const rings = { 3: 0.95, 7: 0.7, 12: 0.45, 18: 0.25 };
    for (let k = 1; k <= 18; k++) {
      cur.ctx.clearRect(0, 0, gw, gh);
      for (const [dx, dy] of (k % 2 ? DIR4 : DIR8)) cur.ctx.drawImage(prev.cv, dx, dy);
      if (rings[k]) {
        T.ctx.globalCompositeOperation = 'source-over';
        T.ctx.clearRect(0, 0, gw, gh);
        T.ctx.drawImage(cur.cv, 0, 0);
        T.ctx.globalCompositeOperation = 'destination-out';
        T.ctx.drawImage(prev.cv, 0, 0);
        T.ctx.globalCompositeOperation = 'source-over';
        R.ctx.globalAlpha = rings[k];
        R.ctx.drawImage(T.cv, 0, 0);
        R.ctx.globalAlpha = 1;
      }
      [prev, cur] = [cur, prev];
    }
    ringsCv = R.cv;
    ringsDirty = false;
  }

  let compositePending = false, lastComposite = 0, painting = false;

  /** Ricostruisce la base (mare + costa + terreno) in coordinate mondo. */
  function composite(rect = null) {
    const th = theme(), W = state.width, H = state.height, b = baseCtx;
    if (state.settings.coastLines && ringsDirty && !painting) buildRings();
    b.save();
    if (rect) {
      // aggiorna solo l'area modificata (+ margine per aloni e linee costiere)
      const m = 60;
      b.beginPath();
      b.rect(rect.x0 - m, rect.y0 - m, rect.x1 - rect.x0 + 2 * m, rect.y1 - rect.y0 + 2 * m);
      b.clip();
    }
    b.globalCompositeOperation = 'source-over'; b.globalAlpha = 1;
    b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high';
    b.fillStyle = th.ocean; b.fillRect(0, 0, W, H);
    // acque basse: due aloni sfocati
    b.globalAlpha = 0.55; b.drawImage(tint(blur(maskCv, 24, 'blurW'), th.shallow, 'tintW'), 0, 0, W, H);
    b.globalAlpha = 0.9; b.drawImage(tint(blur(maskCv, 6, 'blurN'), th.shallow, 'tintN'), 0, 0, W, H);
    b.globalAlpha = 1;
    // linee costiere
    if (state.settings.coastLines && ringsCv) {
      b.globalAlpha = th.ringAlpha;
      b.drawImage(tint(ringsCv, th.ring, 'tintR'), 0, 0, W, H);
      b.globalAlpha = 1;
    }
    // contorno della costa
    const ink = tint(maskCv, th.coast, 'tintC');
    const o = 1.7;
    for (const [dx, dy] of DIR8) if (dx || dy) b.drawImage(ink, dx * o, dy * o, W, H);
    b.drawImage(colorCv, 0, 0, W, H);
    b.restore();
    lastComposite = performance.now();
    compositePending = false;
    requestRender();
  }

  let dirtyRect = null;
  function scheduleComposite(x0, y0, x1, y1) {
    if (!dirtyRect) dirtyRect = { x0, y0, x1, y1 };
    else {
      dirtyRect.x0 = Math.min(dirtyRect.x0, x0); dirtyRect.y0 = Math.min(dirtyRect.y0, y0);
      dirtyRect.x1 = Math.max(dirtyRect.x1, x1); dirtyRect.y1 = Math.max(dirtyRect.y1, y1);
    }
    if (compositePending) return;
    compositePending = true;
    const wait = Math.max(0, 40 - (performance.now() - lastComposite));
    setTimeout(() => { const r = dirtyRect; dirtyRect = null; composite(r); }, wait);
  }

  /* ========================================================= texture carta */
  function buildPaper() {
    const S = 512, cv = makeCanvas(S, S), c = cv.getContext('2d');
    const img = c.createImageData(S, S), d = img.data;
    const N = createPerlin(4242), rnd = mulberry32(17);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        // rumore periodico (tile) mescolando i quattro angoli
        const fx = x / S, fy = y / S;
        const sample = (sx, sy, s, o) => N.fbm(sx / s, sy / s, o);
        const tile = (s, o) => (
          sample(x, y, s, o) * (1 - fx) * (1 - fy) + sample(x - S, y, s, o) * fx * (1 - fy) +
          sample(x, y - S, s, o) * (1 - fx) * fy + sample(x - S, y - S, s, o) * fx * fy
        );
        const blotch = tile(90, 3), fiber = tile(12, 2);
        let v = 236 + blotch * 50 + fiber * 16 + (rnd() - 0.5) * 14;
        if (rnd() < 0.002) v -= 50;
        const p = (y * S + x) * 4;
        d[p] = clamp(v + 6, 0, 255); d[p + 1] = clamp(v, 0, 255); d[p + 2] = clamp(v - 14, 0, 255); d[p + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
    paperCanvas = cv;
  }
  let paperCanvas = null;
  const patternCache = new WeakMap();

  /* ========================================================= disegno mappa */
  function splinePoints(pts, seg = 6) {
    if (pts.length < 3) return pts.slice();
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      for (let s = 0; s < seg; s++) {
        const t = s / seg, t2 = t * t, t3 = t2 * t;
        out.push([
          0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        ]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  function strokePoly(c, pts, from = 0, to = pts.length - 1) {
    c.beginPath();
    c.moveTo(pts[from][0], pts[from][1]);
    for (let i = from + 1; i <= to; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.stroke();
  }

  function drawPath(c, p, th) {
    if (!p.pts || p.pts.length < 2) return;
    const sp = splinePoints(p.pts);
    const col = p.color || th.path[p.style] || th.label, w = p.width;
    c.save();
    c.lineJoin = 'round'; c.lineCap = 'round';
    switch (p.style) {
      case 'river': {
        const n = sp.length, chunks = Math.min(12, Math.max(1, Math.floor(n / 4)));
        for (const pass of [0, 1]) {
          c.strokeStyle = pass ? col : th.coast;
          for (let k = 0; k < chunks; k++) {
            const from = Math.floor(k * (n - 1) / chunks), to = Math.floor((k + 1) * (n - 1) / chunks);
            const lw = w * (0.3 + 0.7 * ((k + 0.5) / chunks));
            c.lineWidth = pass ? lw : lw + 1.6;
            if (!pass) c.globalAlpha = 0.7;
            strokePoly(c, sp, from, to);
            c.globalAlpha = 1;
          }
        }
        break;
      }
      case 'road':
        c.strokeStyle = col; c.lineWidth = w;
        c.setLineDash([w * 2.6, w * 1.6]);
        strokePoly(c, sp);
        break;
      case 'trail':
        c.strokeStyle = col; c.lineWidth = w;
        c.setLineDash([0.01, w * 2.4]);
        strokePoly(c, sp);
        break;
      case 'border':
        c.strokeStyle = col; c.globalAlpha = 0.22; c.lineWidth = w * 3.5;
        strokePoly(c, sp);
        c.globalAlpha = 0.9; c.lineWidth = w * 0.7;
        c.setLineDash([w * 3, w * 1.4, w * 0.6, w * 1.4]);
        strokePoly(c, sp);
        break;
      case 'wall':
        c.strokeStyle = th.icon.ink; c.lineWidth = w + 2;
        strokePoly(c, sp);
        c.strokeStyle = col === th.path.wall ? th.icon.wall : col; c.lineWidth = w;
        strokePoly(c, sp);
        c.strokeStyle = th.icon.ink; c.lineWidth = w * 0.35; c.lineCap = 'butt';
        c.setLineDash([w * 0.9, w * 0.9]);
        strokePoly(c, sp);
        break;
      default:
        c.strokeStyle = col; c.lineWidth = w; strokePoly(c, sp);
    }
    c.restore();
  }

  function drawStamp(c, s, scale, th) {
    const d = s.size * 1.2;
    let res = 32;
    const px = d * scale;
    while (res < px && res < 512) res *= 2;
    const sp = Icons.sprite(s.icon, s.variant || 0, res, th.icon, state.theme);
    c.save();
    c.translate(s.x, s.y);
    if (s.rot) c.rotate(s.rot * Math.PI / 180);
    if (s.flip) c.scale(-1, 1);
    c.drawImage(sp, -d / 2, -d / 2, d, d);
    c.restore();
  }

  const measureCtx = makeCanvas(4, 4).getContext('2d');
  function labelFont(l) {
    return `${l.italic ? 'italic ' : ''}${l.bold ? '700' : '400'} ${l.size}px "${l.font}", Georgia, serif`;
  }
  function labelLayout(l, c = measureCtx) {
    c.font = labelFont(l);
    const text = l.upper ? l.text.toUpperCase() : l.text;
    const spacing = (l.spacing || 0) * l.size;
    const lines = text.split('\n').map((line) => {
      const chars = [...line];
      const widths = chars.map(ch => c.measureText(ch).width);
      const total = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1);
      return { line, chars, widths, total, full: c.measureText(line).width };
    });
    const lineH = l.size * 1.15;
    const width = Math.max(1, ...lines.map(L => (spacing || l.curve ? L.total : L.full)));
    const theta = Math.abs(l.curve || 0) * Math.PI / 180;
    const sag = theta > 0.01 ? (width / theta) * (1 - Math.cos(theta / 2)) : 0;
    return { lines, lineH, spacing, width, height: lines.length * lineH + sag };
  }

  function drawLabel(c, l, th) {
    if (!l.text) return;
    const L = labelLayout(l, c);
    c.save();
    c.translate(l.x, l.y);
    if (l.rot) c.rotate(l.rot * Math.PI / 180);
    c.font = labelFont(l);
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    const color = l.color || th.label;
    const theta = (l.curve || 0) * Math.PI / 180;
    const passes = l.halo !== false ? ['halo', 'fill'] : ['fill'];
    for (const pass of passes) {
      if (pass === 'halo') { c.strokeStyle = th.halo; c.lineWidth = Math.max(2, l.size * 0.2); }
      else c.fillStyle = color;
      const paint = (txt, x, y) => (pass === 'halo' ? c.strokeText(txt, x, y) : c.fillText(txt, x, y));
      L.lines.forEach((ln, li) => {
        const y0 = (li - (L.lines.length - 1) / 2) * L.lineH;
        if (Math.abs(theta) < 0.01 && !L.spacing) {
          c.textAlign = 'center';
          paint(ln.line, 0, y0);
          return;
        }
        c.textAlign = 'center';
        let s = -ln.total / 2;
        const R = Math.abs(theta) > 0.01 ? ln.total / Math.abs(theta) : 0;
        ln.chars.forEach((ch, i) => {
          const cw = ln.widths[i], mid = s + cw / 2;
          if (R) {
            const a = mid / R;
            const sign = theta > 0 ? 1 : -1;
            const x = R * Math.sin(a), y = y0 + sign * R * (1 - Math.cos(a));
            c.save(); c.translate(x, y); c.rotate(sign * a); paint(ch, 0, 0); c.restore();
          } else {
            paint(ch, mid, y0);
          }
          s += cw + L.spacing;
        });
      });
    }
    c.restore();
  }

  function drawImageObj(c, o) {
    const img = assetImages.get(o.asset);
    if (!img || !img.complete) return;
    c.save();
    c.globalAlpha = o.opacity ?? 0.5;
    c.drawImage(img, o.x, o.y, o.w, o.h);
    c.restore();
  }

  function drawGrid(c, scale, th) {
    const s = state.settings, W = state.width, H = state.height;
    if (s.grid === 'none') return;
    c.save();
    c.globalAlpha = s.gridOpacity;
    c.strokeStyle = th.grid;
    c.lineWidth = Math.max(1 / scale, 1);
    c.beginPath();
    if (s.grid === 'square') {
      for (let x = 0; x <= W; x += s.gridSize) { c.moveTo(x, 0); c.lineTo(x, H); }
      for (let y = 0; y <= H; y += s.gridSize) { c.moveTo(0, y); c.lineTo(W, y); }
    } else {
      const r = s.gridSize / 2, hh = Math.sqrt(3) * r;
      for (let col = 0, x = 0; x <= W + r; col++, x += 1.5 * r) {
        for (let y = (col % 2 ? hh / 2 : 0); y <= H + hh; y += hh) {
          for (let k = 0; k <= 6; k++) {
            const a = (Math.PI / 3) * k, px = x + r * Math.cos(a), py = y + r * Math.sin(a);
            if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
          }
        }
      }
    }
    c.stroke();
    c.restore();
  }

  function drawScaleBar(c, th) {
    const s = state.settings, H = state.height;
    const k = Math.sqrt(state.width * state.height / (2400 * 1600));
    const L = 220 * k, seg = 4, x0 = 60 * k, y0 = H - 60 * k, bh = 9 * k;
    c.save();
    c.lineWidth = 1.5 * k;
    for (let i = 0; i < seg; i++) {
      c.fillStyle = i % 2 ? th.icon.light : th.icon.ink;
      c.fillRect(x0 + (L / seg) * i, y0, L / seg, bh);
    }
    c.strokeStyle = th.icon.ink; c.strokeRect(x0, y0, L, bh);
    c.fillStyle = th.label; c.font = `${Math.round(19 * k)}px Cinzel, Georgia, serif`;
    c.textAlign = 'center'; c.textBaseline = 'bottom';
    c.strokeStyle = th.halo; c.lineWidth = 4 * k; c.lineJoin = 'round';
    const lbl = (t, x) => { c.strokeText(t, x, y0 - 4 * k); c.fillText(t, x, y0 - 4 * k); };
    lbl('0', x0); lbl(`${s.scaleValue} ${s.scaleUnit}`, x0 + L);
    lbl(String(Math.round(s.scaleValue / 2)), x0 + L / 2);
    c.restore();
  }

  function drawFrame(c, th) {
    const W = state.width, H = state.height;
    const k = Math.sqrt(W * H / (2400 * 1600));
    const m = 14 * k, m2 = 26 * k, cs = 24 * k;
    c.save();
    c.strokeStyle = th.frame;
    c.lineWidth = 6 * k; c.strokeRect(m, m, W - 2 * m, H - 2 * m);
    c.lineWidth = 1.6 * k; c.strokeRect(m2, m2, W - 2 * m2, H - 2 * m2);
    // fascia esterna
    c.fillStyle = th.frame; c.globalAlpha = 0.9;
    c.fillRect(0, 0, W, m - 3 * k); c.fillRect(0, H - m + 3 * k, W, m); c.fillRect(0, 0, m - 3 * k, H); c.fillRect(W - m + 3 * k, 0, m, H);
    c.globalAlpha = 1;
    [[m, m], [W - m, m], [m, H - m], [W - m, H - m]].forEach(([x, y]) => {
      c.fillStyle = th.frame;
      c.fillRect(x - cs / 2, y - cs / 2, cs, cs);
      c.fillStyle = th.halo;
      c.beginPath(); c.moveTo(x, y - cs * 0.32); c.lineTo(x + cs * 0.32, y); c.lineTo(x, y + cs * 0.32); c.lineTo(x - cs * 0.32, y); c.closePath(); c.fill();
    });
    c.restore();
  }

  /**
   * Disegna la mappa completa nel contesto `c` (già trasformato in coordinate mondo).
   * scale = pixel del dispositivo per pixel mondo; rect = area visibile per il culling.
   */
  function drawMap(c, scale, rect) {
    const th = theme(), W = state.width, H = state.height, s = state.settings, L = s.layers;
    c.save();
    c.beginPath(); c.rect(0, 0, W, H); c.clip();
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(baseCv, 0, 0);

    const visible = (o, pad) => !rect || (o.x + pad > rect.x && o.x - pad < rect.x + rect.w && o.y + pad > rect.y && o.y - pad < rect.y + rect.h);

    if (L.images) for (const o of state.objects) if (o.type === 'image') drawImageObj(c, o);
    if (L.paths) for (const o of state.objects) if (o.type === 'path') drawPath(c, o, th);
    if (L.stamps) {
      const st = state.objects.filter(o => o.type === 'stamp' && visible(o, o.size)).sort((a, b) => a.y - b.y);
      for (const o of st) drawStamp(c, o, scale, th);
    }
    drawGrid(c, scale, th);
    if (L.labels) for (const o of state.objects) if (o.type === 'label' && visible(o, o.size * Math.max(4, o.text.length) * 0.7)) drawLabel(c, o, th);
    if (s.scaleBar) drawScaleBar(c, th);

    if (s.paper && paperCanvas) {
      let pat = patternCache.get(c);
      if (!pat) { pat = c.createPattern(paperCanvas, 'repeat'); patternCache.set(c, pat); }
      c.globalCompositeOperation = 'multiply';
      c.globalAlpha = th.paper;
      c.fillStyle = pat;
      c.fillRect(0, 0, W, H);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
    if (s.vignette) {
      const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) / 2);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, th.vignette);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    if (s.frame) drawFrame(c, th);
    c.restore();
  }

  /* ================================================================ render */
  let renderQueued = false;
  function requestRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(render);
  }

  function resizeView() {
    const dpr = window.devicePixelRatio || 1;
    const r = viewCv.getBoundingClientRect();
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (viewCv.width !== w || viewCv.height !== h) { viewCv.width = w; viewCv.height = h; }
  }

  function render() {
    renderQueued = false;
    resizeView();
    const dpr = window.devicePixelRatio || 1, c = vctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#111114';
    c.fillRect(0, 0, viewCv.width, viewCv.height);
    const z = view.zoom * dpr;
    c.setTransform(z, 0, 0, z, -view.x * z, -view.y * z);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 40 * dpr;
    c.fillStyle = '#000'; c.fillRect(0, 0, state.width, state.height);
    c.restore();
    const rect = { x: view.x, y: view.y, w: viewCv.width / z, h: viewCv.height / z };
    drawMap(c, z, rect);
    drawOverlay(c, z);
    updateStatus();
  }

  function drawOverlay(c, z) {
    const th = theme();
    const sel = getSelected();
    c.save();
    if (sel) {
      const b = objBounds(sel);
      c.lineWidth = 1.5 / z * (window.devicePixelRatio || 1);
      c.setLineDash([6 / z, 4 / z]);
      c.strokeStyle = '#f0c873';
      if (sel.type === 'label' && sel.rot) {
        c.save(); c.translate(sel.x, sel.y); c.rotate(sel.rot * Math.PI / 180);
        c.strokeRect(-b.w / 2 - 4, -b.h / 2 - 4, b.w + 8, b.h + 8); c.restore();
      } else {
        c.strokeRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
      }
      c.setLineDash([]);
    }
    if (hover && !pointer.panning) {
      c.lineWidth = 1.5 / z * (window.devicePixelRatio || 1);
      if (tool === 'brush') {
        circle(c, hover.x, hover.y, opts.brush.size / 2, z);
      } else if (tool === 'stamp') {
        if (opts.stamp.scatter) circle(c, hover.x, hover.y, opts.stamp.radius, z);
        else if (!pointer.down) {
          c.globalAlpha = 0.55;
          drawStamp(c, { icon: opts.stamp.icon, x: hover.x, y: hover.y, size: opts.stamp.size, variant: 0 }, z, th);
          c.globalAlpha = 1;
        }
      }
    }
    if (pointer.mode === 'path' && pointer.pathPts && pointer.pathPts.length > 1) {
      drawPath(c, { style: opts.path.style, width: opts.path.width, pts: pointer.pathPts }, th);
    }
    c.restore();
  }

  function circle(c, x, y, r, z) {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 3 / z; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 1.2 / z; c.stroke();
  }

  /* ============================================================ oggetti */
  const newId = () => 'o' + (state.nextId++).toString(36);
  const getSelected = () => state.objects.find(o => o.id === selectedId) || null;

  function objBounds(o) {
    switch (o.type) {
      case 'stamp': return { x: o.x - o.size / 2, y: o.y - o.size / 2, w: o.size, h: o.size };
      case 'label': {
        const L = labelLayout(o);
        return { x: o.x - L.width / 2, y: o.y - L.height / 2, w: L.width, h: L.height };
      }
      case 'path': {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [x, y] of o.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
        const p = o.width * 2;
        return { x: x0 - p, y: y0 - p, w: x1 - x0 + 2 * p, h: y1 - y0 + 2 * p };
      }
      case 'image': return { x: o.x, y: o.y, w: o.w, h: o.h };
    }
    return { x: o.x, y: o.y, w: 1, h: 1 };
  }

  function distToSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = clamp(t, 0, 1);
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function hitTest(x, y) {
    const tol = 6 / view.zoom, L = state.settings.layers, objs = state.objects;
    if (L.labels) {
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i];
        if (o.type !== 'label') continue;
        const b = labelLayout(o), a = -(o.rot || 0) * Math.PI / 180;
        const dx = x - o.x, dy = y - o.y;
        const rx = dx * Math.cos(a) - dy * Math.sin(a), ry = dx * Math.sin(a) + dy * Math.cos(a);
        if (Math.abs(rx) <= b.width / 2 + tol && Math.abs(ry) <= b.height / 2 + tol) return o;
      }
    }
    if (L.stamps) {
      const st = objs.filter(o => o.type === 'stamp').sort((a, b) => b.y - a.y);
      for (const o of st) if (Math.abs(x - o.x) <= o.size * 0.42 + tol && Math.abs(y - o.y) <= o.size * 0.45 + tol) return o;
    }
    if (L.paths) {
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i];
        if (o.type !== 'path') continue;
        const w = (o.style === 'border' ? o.width * 1.75 : o.width / 2) + tol;
        for (let k = 0; k < o.pts.length - 1; k++) {
          if (distToSeg(x, y, o.pts[k][0], o.pts[k][1], o.pts[k + 1][0], o.pts[k + 1][1]) <= w) return o;
        }
      }
    }
    if (L.images) {
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i];
        if (o.type === 'image' && x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h) return o;
      }
    }
    return null;
  }

  function moveObj(o, dx, dy) {
    if (o.type === 'path') o.pts.forEach(p => { p[0] += dx; p[1] += dy; });
    else { o.x += dx; o.y += dy; }
  }

  function select(id) {
    selectedId = id;
    renderProps();
    requestRender();
  }

  function deleteSelected() {
    if (!selectedId) return;
    state.objects = state.objects.filter(o => o.id !== selectedId);
    selectedId = null;
    commitObjects();
    renderProps();
    requestRender();
  }

  function duplicateSelected() {
    const o = getSelected();
    if (!o) return;
    const c = structuredClone(o);
    c.id = newId();
    moveObj(c, 20, 20);
    state.objects.push(c);
    commitObjects();
    select(c.id);
  }

  /* ============================================================ annulla */
  const undoStack = [], redoStack = [];
  let committedObjects = '[]';

  function pushUndo(a) {
    if (!a) return;
    undoStack.push(a);
    if (undoStack.length > 80) undoStack.shift();
    redoStack.length = 0;
    markChanged();
  }
  function objectsAction() {
    const now = JSON.stringify(state.objects);
    if (now === committedObjects) return null;
    const a = { type: 'objects', before: committedObjects, after: now };
    committedObjects = now;
    return a;
  }
  function commitObjects() { pushUndo(objectsAction()); }

  function terrainDiff(before) {
    let x0 = gw, y0 = gh, x1 = -1, y1 = -1;
    for (let y = 0; y < gh; y++) {
      const row = y * gw;
      for (let x = 0; x < gw; x++) {
        if (before[row + x] !== cells[row + x]) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const pb = new Uint8Array(w * h), pa = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const src = (y0 + y) * gw + x0;
      pb.set(before.subarray(src, src + w), y * w);
      pa.set(cells.subarray(src, src + w), y * w);
    }
    return { type: 'terrain', x: x0, y: y0, w, h, before: pb, after: pa };
  }

  function applyAction(a, dir) {
    if (a.type === 'terrain') {
      const data = dir === 'undo' ? a.before : a.after;
      for (let y = 0; y < a.h; y++) cells.set(data.subarray(y * a.w, (y + 1) * a.w), (a.y + y) * gw + a.x);
      recolor(a.x, a.y, a.x + a.w, a.y + a.h);
      composite();
    } else if (a.type === 'objects') {
      const s = dir === 'undo' ? a.before : a.after;
      state.objects = JSON.parse(s);
      committedObjects = s;
      if (!getSelected()) selectedId = null;
      renderProps();
    } else if (a.type === 'multi') {
      const list = dir === 'undo' ? [...a.actions].reverse() : a.actions;
      list.forEach(x => applyAction(x, dir));
    }
    requestRender();
  }
  function undo() { const a = undoStack.pop(); if (!a) return; applyAction(a, 'undo'); redoStack.push(a); markChanged(); }
  function redo() { const a = redoStack.pop(); if (!a) return; applyAction(a, 'redo'); undoStack.push(a); markChanged(); }

  /* ============================================================ terreno */
  let strokeBefore = null;
  function beginTerrain() { strokeBefore = cells.slice(); painting = true; }
  function endTerrain() {
    painting = false;
    if (!strokeBefore) return;
    const a = terrainDiff(strokeBefore);
    strokeBefore = null;
    pushUndo(a);
    composite();
  }

  function paintCircle(wx, wy) {
    const o = opts.brush, r = o.size / 2 / CELL, cx = wx / CELL, cy = wy / CELL;
    const rr = r * (1 + o.rough * 0.5);
    const x0 = Math.max(0, Math.floor(cx - rr)), x1 = Math.min(gw - 1, Math.ceil(cx + rr));
    const y0 = Math.max(0, Math.floor(cy - rr)), y1 = Math.min(gh - 1, Math.ceil(cy + rr));
    const b = o.biome;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > rr) continue;
        let lim = r;
        if (o.rough > 0) lim = r * (1 + o.rough * 0.45 * (P1.noise(x * 0.06, y * 0.06) + 0.5 * P1.noise(x * 0.2 + 7, y * 0.2 + 3)));
        if (d > lim) continue;
        const i = y * gw + x;
        if (o.mode === 'land' && cells[i] === 0) continue;
        if (o.mode === 'water' && cells[i] !== 0) continue;
        cells[i] = b;
      }
    }
    recolor(x0, y0, x1 + 1, y1 + 1);
    scheduleComposite(x0 * CELL, y0 * CELL, (x1 + 1) * CELL, (y1 + 1) * CELL);
  }

  function paintLine(a, b) {
    const step = Math.max(2, opts.brush.size * 0.18);
    const d = dist(a.x, a.y, b.x, b.y), n = Math.max(1, Math.ceil(d / step));
    for (let i = 1; i <= n; i++) paintCircle(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n);
  }

  function floodFill(wx, wy, biome) {
    const sx = Math.floor(wx / CELL), sy = Math.floor(wy / CELL);
    if (sx < 0 || sy < 0 || sx >= gw || sy >= gh) return;
    const target = cells[sy * gw + sx];
    if (target === biome) return;
    beginTerrain();
    let x0 = sx, x1 = sx, y0 = sy, y1 = sy;
    const stack = [sx, sy];
    while (stack.length) {
      const y = stack.pop(), x = stack.pop();
      let l = x, r = x;
      const row = y * gw;
      if (cells[row + x] !== target) continue;
      while (l > 0 && cells[row + l - 1] === target) l--;
      while (r < gw - 1 && cells[row + r + 1] === target) r++;
      for (let i = l; i <= r; i++) cells[row + i] = biome;
      x0 = Math.min(x0, l); x1 = Math.max(x1, r); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const ny of [y - 1, y + 1]) {
        if (ny < 0 || ny >= gh) continue;
        const nrow = ny * gw;
        let inRun = false;
        for (let i = l; i <= r; i++) {
          if (cells[nrow + i] === target) {
            if (!inRun) { stack.push(i, ny); inRun = true; }
          } else inRun = false;
        }
      }
    }
    recolor(x0, y0, x1 + 1, y1 + 1);
    endTerrain();
  }

  const biomeAt = (wx, wy) => {
    const x = Math.floor(wx / CELL), y = Math.floor(wy / CELL);
    if (x < 0 || y < 0 || x >= gw || y >= gh) return 0;
    return cells[y * gw + x];
  };

  /* ============================================================== icone */
  let scatterRnd = mulberry32(Date.now() & 0xffffffff);
  function makeStamp(icon, x, y, size) {
    const j = opts.stamp.jitter;
    return {
      id: newId(), type: 'stamp', icon, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10,
      size: Math.round(size * (1 + (scatterRnd() - 0.5) * 2 * j)),
      rot: 0, flip: scatterRnd() < 0.3 && !['compass', 'banner', 'anchor', 'dungeon'].includes(icon), variant: Math.floor(scatterRnd() * 6),
    };
  }

  function canPlace(icon, x, y) {
    if (x < 0 || y < 0 || x > state.width || y > state.height) return false;
    if (opts.stamp.landOnly && !Icons.seaIcons.has(icon) && biomeAt(x, y) === 0) return false;
    return true;
  }

  function scatterAt(p) {
    const o = opts.stamp, minD = o.size * (1.15 - o.density * 0.7);
    const tries = Math.round(2 + o.density * 8);
    const near = state.objects.filter(s => s.type === 'stamp' && Math.abs(s.x - p.x) < o.radius + o.size && Math.abs(s.y - p.y) < o.radius + o.size);
    for (let t = 0; t < tries; t++) {
      const a = scatterRnd() * Math.PI * 2, r = Math.sqrt(scatterRnd()) * o.radius;
      const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r * 0.85;
      if (!canPlace(o.icon, x, y)) continue;
      if (near.some(s => dist(s.x, s.y, x, y) < Math.min(minD, (s.size + o.size) * 0.5 * (1.15 - o.density * 0.7)))) continue;
      const s = makeStamp(o.icon, x, y, o.size);
      state.objects.push(s); near.push(s);
    }
    requestRender();
  }

  /* ========================================================== interazione */
  const pointer = { down: false, mode: null, last: null, pathPts: null, panning: false, moved: false };
  const touches = new Map();
  let hover = null, spaceDown = false;

  function screenToWorld(cx, cy) {
    const r = viewCv.getBoundingClientRect();
    return { x: (cx - r.left) / view.zoom + view.x, y: (cy - r.top) / view.zoom + view.y };
  }

  function zoomAt(cx, cy, z) {
    z = clamp(z, 0.05, 8);
    const r = viewCv.getBoundingClientRect();
    const sx = cx - r.left, sy = cy - r.top;
    const wx = sx / view.zoom + view.x, wy = sy / view.zoom + view.y;
    view.zoom = z;
    view.x = wx - sx / z; view.y = wy - sy / z;
    requestRender();
  }

  function fitView() {
    const r = viewCv.getBoundingClientRect();
    const z = Math.min((r.width - 40) / state.width, (r.height - 40) / state.height);
    view.zoom = clamp(z, 0.05, 8);
    view.x = -(r.width / view.zoom - state.width) / 2;
    view.y = -(r.height / view.zoom - state.height) / 2;
    requestRender();
  }

  function startPan(e) {
    pointer.mode = 'pan'; pointer.panning = true;
    pointer.panStart = { cx: e.clientX, cy: e.clientY, vx: view.x, vy: view.y };
    viewCv.style.cursor = 'grabbing';
  }

  viewCv.addEventListener('contextmenu', e => e.preventDefault());

  viewCv.addEventListener('pointerdown', (e) => {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) {
      // pinch: annulla l'azione in corso e passa allo zoom
      finishPointer(true);
      const [a, b] = [...touches.values()];
      pointer.mode = 'pinch';
      pointer.pinch = { d: dist(a.x, a.y, b.x, b.y), zoom: view.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, vx: view.x, vy: view.y };
      return;
    }
    if (e.button === 2) return;
    viewCv.setPointerCapture(e.pointerId);
    document.activeElement?.blur?.();
    const w = screenToWorld(e.clientX, e.clientY);
    pointer.down = true; pointer.moved = false; pointer.last = w; pointer.start = w;
    if (e.button === 1 || spaceDown || tool === 'pan') { startPan(e); return; }

    switch (tool) {
      case 'brush':
        pointer.mode = 'paint';
        beginTerrain();
        paintCircle(w.x, w.y);
        break;
      case 'fill':
        floodFill(w.x, w.y, opts.fill.biome);
        pointer.mode = null;
        break;
      case 'stamp':
        if (opts.stamp.scatter) {
          pointer.mode = 'scatter';
          scatterAt(w);
        } else {
          const inside = w.x >= 0 && w.y >= 0 && w.x <= state.width && w.y <= state.height;
          if (canPlace(opts.stamp.icon, w.x, w.y)) {
            state.objects.push(makeStamp(opts.stamp.icon, w.x, w.y, opts.stamp.size));
            commitObjects();
          } else if (inside) toast('Questa icona va posizionata sulla terraferma (opzione "Solo sulla terraferma").');
          pointer.mode = null;
        }
        break;
      case 'path':
        pointer.mode = 'path';
        pointer.pathPts = [[w.x, w.y]];
        break;
      case 'label': {
        const hit = hitTest(w.x, w.y);
        if (hit && hit.type === 'label') {
          select(hit.id);
          pointer.mode = 'drag';
        } else {
          const l = {
            id: newId(), type: 'label', text: 'Nuovo luogo', x: w.x, y: w.y,
            size: opts.label.size, font: opts.label.font, color: null, rot: 0, spacing: 0.05, curve: 0,
            bold: false, italic: false, upper: false, halo: true,
          };
          state.objects.push(l);
          commitObjects();
          select(l.id);
          setTimeout(() => { const ta = $('#props textarea'); if (ta) { ta.focus(); ta.select(); } }, 60);
          pointer.mode = null;
        }
        break;
      }
      case 'select': {
        const hit = hitTest(w.x, w.y);
        if (hit) { if (hit.id !== selectedId) select(hit.id); pointer.mode = 'drag'; }
        else { if (selectedId) select(null); startPan(e); }
        break;
      }
    }
    requestRender();
  });

  viewCv.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointer.mode === 'pinch' && touches.size === 2) {
      const [a, b] = [...touches.values()], p = pointer.pinch;
      const d = dist(a.x, a.y, b.x, b.y);
      view.zoom = p.zoom; view.x = p.vx; view.y = p.vy;
      zoomAt(p.mx, p.my, p.zoom * d / p.d);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      view.x -= (mx - p.mx) / view.zoom; view.y -= (my - p.my) / view.zoom;
      requestRender();
      return;
    }
    const w = screenToWorld(e.clientX, e.clientY);
    hover = w;
    if (!pointer.down) { requestRender(); return; }
    const last = pointer.last;
    if (last && dist(last.x, last.y, w.x, w.y) > 0.5) pointer.moved = true;
    switch (pointer.mode) {
      case 'pan': {
        const p = pointer.panStart;
        view.x = p.vx - (e.clientX - p.cx) / view.zoom;
        view.y = p.vy - (e.clientY - p.cy) / view.zoom;
        break;
      }
      case 'paint': paintLine(last, w); pointer.last = w; break;
      case 'scatter':
        if (dist(last.x, last.y, w.x, w.y) > Math.max(8, opts.stamp.radius * 0.3)) { scatterAt(w); pointer.last = w; }
        break;
      case 'path': {
        const pts = pointer.pathPts, lp = pts[pts.length - 1];
        if (dist(lp[0], lp[1], w.x, w.y) > 4 / view.zoom) pts.push([w.x, w.y]);
        break;
      }
      case 'drag': {
        const o = getSelected();
        if (o) moveObj(o, w.x - last.x, w.y - last.y);
        pointer.last = w;
        break;
      }
    }
    requestRender();
  });

  function finishPointer(cancel = false) {
    switch (pointer.mode) {
      case 'paint': endTerrain(); break;
      case 'scatter': commitObjects(); break;
      case 'path': {
        if (!cancel) {
          const pts = simplify(pointer.pathPts, Math.max(0.8, 1.5 / view.zoom));
          let len = 0;
          for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
          if (pts.length >= 2 && len > 6) {
            state.objects.push({
              id: newId(), type: 'path', style: opts.path.style, width: opts.path.width, color: null,
              pts: pts.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]),
            });
            commitObjects();
          }
        }
        pointer.pathPts = null;
        break;
      }
      case 'drag': if (pointer.moved) commitObjects(); break;
    }
    pointer.mode = null; pointer.down = false; pointer.panning = false;
    viewCv.style.cursor = cursorFor(tool);
    requestRender();
  }

  const endPointer = (e) => {
    touches.delete(e.pointerId);
    if (pointer.mode === 'pinch') { if (touches.size < 2) { pointer.mode = null; pointer.down = false; } return; }
    if (!pointer.down) return;
    finishPointer(false);
  };
  viewCv.addEventListener('pointerup', endPointer);
  viewCv.addEventListener('pointercancel', endPointer);
  viewCv.addEventListener('pointerleave', () => { if (!pointer.down) { hover = null; requestRender(); } });

  viewCv.addEventListener('wheel', (e) => {
    e.preventDefault();
    const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
    zoomAt(e.clientX, e.clientY, view.zoom * f);
  }, { passive: false });

  function simplify(pts, eps) {
    if (pts.length < 3) return pts;
    const keep = new Uint8Array(pts.length);
    keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop();
      let md = 0, mi = -1;
      for (let i = a + 1; i < b; i++) {
        const d = distToSeg(pts[i][0], pts[i][1], pts[a][0], pts[a][1], pts[b][0], pts[b][1]);
        if (d > md) { md = d; mi = i; }
      }
      if (md > eps) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
    }
    return pts.filter((_, i) => keep[i]);
  }

  function cursorFor(t) {
    return { pan: 'grab', select: 'default', label: 'text' }[t] || 'crosshair';
  }

  /* ============================================================ tastiera */
  const isTyping = () => {
    const el = document.activeElement;
    return el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['range', 'checkbox', 'color'].includes(el.type)) || el.isContentEditable);
  };

  window.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); exportProject(); return; }
    if (mod && e.key.toLowerCase() === 'o') { e.preventDefault(); $('#file-input').click(); return; }
    if (isTyping() || document.querySelector('dialog[open]')) return;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSelected(); return; }
    if (e.key === ' ') { if (!spaceDown) { spaceDown = true; viewCv.style.cursor = 'grab'; } e.preventDefault(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { deleteSelected(); return; }
    if (e.key === 'Escape') { select(null); return; }
    if (mod) return;
    const map = { v: 'select', h: 'pan', b: 'brush', g: 'fill', s: 'stamp', p: 'path', t: 'label' };
    const k = e.key.toLowerCase();
    if (map[k]) { setTool(map[k]); return; }
    if (k === '0') { fitView(); return; }
    if (k === '+' || k === '=') { zoomCenter(1.25); return; }
    if (k === '-') { zoomCenter(0.8); return; }
    if (k === '[' || k === ']') {
      const f = k === ']' ? 1.15 : 1 / 1.15;
      if (tool === 'brush') setRange('brush-size', opts.brush.size * f);
      if (tool === 'stamp') setRange(opts.stamp.scatter ? 'stamp-radius' : 'stamp-size', (opts.stamp.scatter ? opts.stamp.radius : opts.stamp.size) * f);
      return;
    }
    const sel = getSelected();
    if (sel && e.key.startsWith('Arrow')) {
      const d = e.shiftKey ? 10 : 1;
      moveObj(sel, e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0, e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0);
      commitObjects(); requestRender(); e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => { if (e.key === ' ') { spaceDown = false; viewCv.style.cursor = cursorFor(tool); } });

  function zoomCenter(f) {
    const r = viewCv.getBoundingClientRect();
    zoomAt(r.left + r.width / 2, r.top + r.height / 2, view.zoom * f);
  }

  /* ====================================================== generatore */
  const SYL = ['al', 'ar', 'bel', 'bran', 'cal', 'cor', 'dar', 'del', 'dun', 'el', 'fal', 'fen', 'gal', 'gor', 'hal', 'is', 'kar', 'kel', 'lor', 'lun', 'mar', 'mor', 'nar', 'nor', 'or', 'ost', 'ral', 'ren', 'sal', 'sil', 'tal', 'thal', 'tor', 'ul', 'val', 'ver', 'vin', 'wyn', 'zan', 'zer', 'ash', 'bri', 'cael', 'dra', 'eld', 'gwen', 'ith', 'myr'];
  const MID = ['a', 'e', 'i', 'o', 'u', 'ae', 'ia', 'ei'];
  const END = ['dor', 'gard', 'heim', 'mere', 'wick', 'hold', 'ford', 'ia', 'or', 'as', 'ion', 'eth', 'mar', 'wyn', 'ton', 'burg', 'fell', 'vale', 'rin', 'oth', 'ara', 'ende', 'ys', 'ost', 'grad'];
  function makeName(rnd) {
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    let n = pick(SYL);
    if (rnd() < 0.35) n += pick(MID) + pick(SYL).slice(0, 2);
    n += pick(END);
    n = n.replace(/(.)\1\1/g, '$1$1');
    return n[0].toUpperCase() + n.slice(1);
  }

  function generateWorld(o) {
    const seedNum = hashString(String(o.seed));
    const rnd = mulberry32(seedNum ^ 0x9e3779b9);
    const NE = createPerlin(seedNum), NM = createPerlin(seedNum + 101), NT = createPerlin(seedNum + 202), NW = createPerlin(seedNum + 303);
    const N = gw * gh, aspect = gw / gh, freq = 2.1 * o.scale;
    const elev = new Float32Array(N);

    let centers = [];
    if (o.type === 'twin') {
      centers = [
        { x: 0.28 + rnd() * 0.06, y: 0.38 + rnd() * 0.2, r: 0.34 },
        { x: 0.72 - rnd() * 0.06, y: 0.42 + rnd() * 0.2, r: 0.32 },
      ];
    } else if (o.type === 'islands') {
      const n = 6 + Math.floor(rnd() * 6);
      for (let i = 0; i < n; i++) centers.push({ x: 0.12 + rnd() * 0.76, y: 0.14 + rnd() * 0.72, r: 0.07 + rnd() * 0.12 });
    }

    let min = Infinity, max = -Infinity;
    for (let y = 0; y < gh; y++) {
      const ny = y / gh;
      for (let x = 0; x < gw; x++) {
        const nx = x / gw;
        const wx = NW.fbm(nx * 1.6 * aspect, ny * 1.6, 3) * 0.2, wy = NW.fbm(nx * 1.6 * aspect + 5.2, ny * 1.6 + 1.3, 3) * 0.2;
        const qx = nx + wx, qy = ny + wy;
        let v = NE.fbm(qx * freq * aspect, qy * freq, 6, 2, o.rough);
        const dx = (qx - 0.5) * 2, dy = (qy - 0.5) * 2;
        switch (o.type) {
          case 'continent': {
            const d2 = dx * dx * 0.85 + dy * dy * 1.15;
            v = v * 1.1 + 0.35 - d2 * 0.62;
            break;
          }
          case 'twin': case 'islands': {
            let best = -1;
            for (const c of centers) {
              const d = Math.hypot((qx - c.x) * aspect, qy - c.y) / c.r;
              best = Math.max(best, 1 - d);
            }
            v = o.type === 'twin' ? v * 1.0 + best * 0.6 : v * 0.75 + best * 0.75;
            break;
          }
          case 'archipelago':
            v = NE.fbm(qx * freq * 1.9 * aspect, qy * freq * 1.9, 6, 2, o.rough) * 1.2 - (dx * dx + dy * dy) * 0.18;
            break;
          case 'inland':
            v = v + 0.2;
            break;
        }
        if (o.type !== 'inland') {
          const e = Math.min(nx, 1 - nx, ny, 1 - ny);
          if (e < 0.07) v -= (0.07 - e) * 6;
        }
        elev[y * gw + x] = v;
        if (v < min) min = v; if (v > max) max = v;
      }
    }
    // soglia per percentile = quantità di terra desiderata
    const land = o.type === 'inland' ? Math.max(o.land, 0.82) : o.land;
    const bins = 4096, hist = new Uint32Array(bins), span = max - min || 1;
    for (let i = 0; i < N; i++) hist[Math.min(bins - 1, Math.floor((elev[i] - min) / span * bins))]++;
    let acc = 0, thrBin = 0;
    const target = (1 - land) * N;
    for (; thrBin < bins; thrBin++) { acc += hist[thrBin]; if (acc >= target) break; }
    const thr = min + (thrBin / bins) * span;

    const height = new Float32Array(N), temp = new Float32Array(N);
    for (let y = 0; y < gh; y++) {
      const ny = y / gh;
      for (let x = 0; x < gw; x++) {
        const i = y * gw + x, v = elev[i], nx = x / gw;
        if (v < thr) { cells[i] = 0; height[i] = -1; continue; }
        const h = Math.pow((v - thr) / (max - thr), 0.85);
        const m = NM.fbm(nx * 3 * aspect, ny * 3, 4) * 1.6;
        const t = 0.15 + ny * 0.7 + NT.fbm(nx * 2 * aspect, ny * 2, 3) * 0.6 + o.temp - h * 0.45;
        height[i] = h; temp[i] = t;
        let b;
        if (h > 0.84 || t < 0.1) b = B.snow;
        else if (h > 0.6) b = B.rock;
        else if (h < 0.03 && m < 0.4) b = B.beach;
        else if (t > 0.72 && m < 0.08) b = B.desert;
        else if (m > 0.3 && h < 0.16) b = B.swamp;
        else if (m > 0.02) b = B.forest;
        else b = B.grass;
        cells[i] = b;
      }
    }

    const objs = [];
    const W = state.width, H = state.height, k = Math.sqrt(W * H / (2400 * 1600));
    const ci = (x, y) => clamp(Math.floor(y / CELL), 0, gh - 1) * gw + clamp(Math.floor(x / CELL), 0, gw - 1);
    const hAt = (x, y) => height[ci(x, y)];
    const occ = new Uint8Array(Math.ceil(W / 10) * Math.ceil(H / 10)), ow = Math.ceil(W / 10);
    const mark = (x, y, r) => {
      for (let yy = Math.floor((y - r) / 10); yy <= Math.floor((y + r) / 10); yy++)
        for (let xx = Math.floor((x - r) / 10); xx <= Math.floor((x + r) / 10); xx++)
          if (xx >= 0 && yy >= 0 && xx < ow) occ[yy * ow + xx] = 1;
    };
    const free = (x, y) => !occ[Math.floor(y / 10) * ow + Math.floor(x / 10)];
    const variant = () => Math.floor(rnd() * 6);
    const stamp = (icon, x, y, size, extra = {}) => ({ id: newId(), type: 'stamp', icon, x: Math.round(x), y: Math.round(y), size: Math.round(size), rot: 0, flip: rnd() < 0.35, variant: variant(), ...extra });

    // ---- fiumi
    const riverObjs = [];
    if (o.rivers) {
      const want = Math.round((5 + rnd() * 5) * k * Math.sqrt(land / 0.4));
      const riverOcc = new Uint8Array(N);
      const step = 3;
      for (let attempt = 0; attempt < want * 25 && riverObjs.length < want; attempt++) {
        let cx = Math.floor(rnd() * gw), cy = Math.floor(rnd() * gh);
        const h0 = height[cy * gw + cx];
        if (h0 < 0.4 || h0 > 0.72) continue;
        const pts = [[cx, cy]];
        const visited = new Set([((cy / 6) | 0) * 10000 + ((cx / 6) | 0)]);
        let dirA = null, ok = false, joined = false;
        for (let s = 0; s < 600; s++) {
          const ch = height[cy * gw + cx];
          let best = null, bestScore = Infinity;
          for (let d = 0; d < 16; d++) {
            const a = d / 16 * Math.PI * 2;
            const nx = Math.round(cx + Math.cos(a) * step), ny = Math.round(cy + Math.sin(a) * step);
            if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
            if (visited.has(((ny / 6) | 0) * 10000 + ((nx / 6) | 0)) && !(nx === cx && ny === cy)) {
              if (((ny / 6) | 0) !== ((cy / 6) | 0) || ((nx / 6) | 0) !== ((cx / 6) | 0)) continue;
            }
            const nh = height[ny * gw + nx];
            let score = nh;
            if (dirA !== null) { let da = Math.abs(a - dirA); if (da > Math.PI) da = 2 * Math.PI - da; score += da * 0.012; }
            score += (rnd() - 0.5) * 0.01;
            if (score < bestScore) { bestScore = score; best = [nx, ny, a, nh]; }
          }
          if (!best) break;
          if (best[3] > ch + 0.025) break; // bloccato in una conca
          dirA = best[2]; cx = best[0]; cy = best[1];
          pts.push([cx, cy]);
          visited.add(((cy / 6) | 0) * 10000 + ((cx / 6) | 0));
          if (best[3] < 0) { ok = true; break; }
          if (riverOcc[cy * gw + cx]) { ok = true; joined = true; break; }
        }
        if (!ok || pts.length < (joined ? 10 : 18)) continue;
        pts.forEach(([x, y]) => {
          for (let yy = -2; yy <= 2; yy++) for (let xx = -2; xx <= 2; xx++) {
            const X = x + xx, Y = y + yy;
            if (X >= 0 && Y >= 0 && X < gw && Y < gh) riverOcc[Y * gw + X] = 1;
          }
        });
        const wpts = simplify(pts.map(([x, y]) => [x * CELL + CELL / 2, y * CELL + CELL / 2]), 1.2);
        riverObjs.push({ id: newId(), type: 'path', style: 'river', width: Math.round((3.5 + rnd() * 2.5) * Math.sqrt(k) * 10) / 10, color: null, pts: wpts });
        wpts.forEach(([x, y]) => mark(x, y, 8));
      }
    }

    // ---- insediamenti (prima della vegetazione, così liberano spazio)
    const towns = [];
    const placeLabel = (text, x, y, size, font, extra = {}) => objs.push({
      id: newId(), type: 'label', text, x: Math.round(x), y: Math.round(y), size: Math.round(size), font,
      color: null, rot: 0, spacing: 0.04, curve: 0, bold: false, italic: false, upper: false, halo: true, ...extra,
    });
    if (o.towns > 0) {
      const cand = [];
      for (let t = 0; t < 4000; t++) {
        const x = 80 * k + rnd() * (W - 160 * k), y = 80 * k + rnd() * (H - 160 * k);
        const i = ci(x, y), h = height[i], b = cells[i];
        if (h < 0 || h > 0.42 || b === B.snow || b === B.rock) continue;
        let score = rnd() * 0.6;
        if (b === B.grass) score += 0.4;
        if (b === B.desert || b === B.swamp) score -= 0.4;
        // vicino al mare o a un fiume
        for (let a = 0; a < 8; a++) {
          const xx = x + Math.cos(a * Math.PI / 4) * 50 * k, yy = y + Math.sin(a * Math.PI / 4) * 50 * k;
          if (hAt(xx, yy) < 0) { score += 0.35; break; }
        }
        if (!free(x, y)) score += 0.25; // fiume vicino
        cand.push({ x, y, score });
      }
      cand.sort((a, b) => b.score - a.score);
      const minD = Math.sqrt(W * H / Math.max(1, o.towns)) * 0.5;
      for (const c of cand) {
        if (towns.length >= o.towns) break;
        if (towns.some(t => dist(t.x, t.y, c.x, c.y) < minD)) continue;
        if (riverObjs.some(r => r.pts.some(p => dist(p[0], p[1], c.x, c.y) < 14 * k))) continue;
        towns.push(c);
      }
      towns.forEach((t, i) => {
        const kind = i === 0 ? 'castle' : rnd() < 0.4 ? 'city' : 'village';
        const size = (kind === 'castle' ? 52 : kind === 'city' ? 44 : 34) * Math.sqrt(k);
        // campi coltivati intorno ai villaggi
        if (kind !== 'castle') {
          const r = (kind === 'city' ? 34 : 26) * k / CELL;
          const gx = t.x / CELL, gy = t.y / CELL;
          for (let y = Math.floor(gy - r * 1.5); y <= gy + r * 1.5; y++) for (let x = Math.floor(gx - r * 1.5); x <= gx + r * 1.5; x++) {
            if (x < 0 || y < 0 || x >= gw || y >= gh) continue;
            const i2 = y * gw + x, b = cells[i2];
            const d = Math.hypot(x - gx, y - gy) / r * (1 + 0.35 * P1.noise(x * 0.15, y * 0.15));
            if (d < 1.1 && (b === B.grass || b === B.forest)) cells[i2] = B.farm;
          }
        }
        objs.push(stamp(kind, t.x, t.y, size, { flip: false }));
        mark(t.x, t.y, size * 0.8);
        const name = makeName(rnd);
        const ls = (kind === 'castle' ? 28 : kind === 'city' ? 22 : 18) * Math.sqrt(k);
        placeLabel(name, t.x, t.y + size * 0.62 + ls * 0.55, ls, kind === 'castle' ? 'Cinzel' : 'IM Fell English', { bold: kind === 'castle' });
        mark(t.x, t.y + size * 0.62 + ls * 0.55, ls * 1.2);
      });
      // luoghi misteriosi
      const extras = Math.round(o.towns / 3);
      const kinds = ['ruins', 'cave', 'dungeon', 'tower', 'temple', 'camp'];
      for (let n = 0, t = 0; n < extras && t < 500; t++) {
        const x = 80 * k + rnd() * (W - 160 * k), y = 80 * k + rnd() * (H - 160 * k);
        const h = hAt(x, y);
        if (h < 0.05 || h > 0.6 || !free(x, y)) continue;
        if (towns.some(tt => dist(tt.x, tt.y, x, y) < 140 * k)) continue;
        const kind = kinds[Math.floor(rnd() * kinds.length)];
        objs.push(stamp(kind, x, y, 32 * Math.sqrt(k)));
        mark(x, y, 22 * k);
        n++;
      }
    }

    // ---- rilievi e vegetazione
    if (o.decorate) {
      const ms = 40 * Math.sqrt(k);
      for (let row = 0, y = ms * 0.6; y < H; y += ms * 0.62, row++) {
        for (let x = (row % 2 ? ms / 2 : 0) + ms * 0.4; x < W; x += ms) {
          const px = x + (rnd() - 0.5) * ms * 0.5, py = y + (rnd() - 0.5) * ms * 0.3;
          const h = hAt(px, py);
          if (h > 0.6) {
            if (!free(px, py) || rnd() < 0.12) continue;
            const icon = h > 0.82 ? 'snowpeak' : (rnd() < 0.12 ? 'snowpeak' : 'mountain');
            const size = (40 + (h - 0.6) * 70 + rnd() * 12) * Math.sqrt(k);
            objs.push(stamp(icon, px, py, size));
            mark(px, py + size * 0.1, size * 0.3);
          } else if (h > 0.42 && rnd() < 0.45 && free(px, py)) {
            const size = (28 + rnd() * 8) * Math.sqrt(k);
            objs.push(stamp('hill', px, py, size));
            mark(px, py, size * 0.35);
          }
        }
      }
      // vulcano occasionale
      if (rnd() < 0.5) {
        for (let t = 0; t < 300; t++) {
          const x = rnd() * W, y = rnd() * H;
          if (hAt(x, y) > 0.6 && free(x, y)) {
            objs.push(stamp('volcano', x, y, 60 * Math.sqrt(k)));
            mark(x, y, 30 * k);
            for (let yy = -20; yy <= 20; yy++) for (let xx = -20; xx <= 20; xx++) {
              const X = Math.floor(x / CELL) + xx, Y = Math.floor(y / CELL) + yy;
              if (X >= 0 && Y >= 0 && X < gw && Y < gh && height[Y * gw + X] > 0 && xx * xx + yy * yy < 400 * (0.6 + 0.4 * P1.noise(X * 0.2, Y * 0.2) + 0.2)) cells[Y * gw + X] = B.ash;
            }
            break;
          }
        }
      }
      const ts = 17 * Math.sqrt(k);
      for (let row = 0, y = ts / 2; y < H; y += ts * 0.75, row++) {
        for (let x = (row % 2 ? ts / 2 : 0); x < W; x += ts) {
          const px = x + (rnd() - 0.5) * ts * 0.6, py = y + (rnd() - 0.5) * ts * 0.4;
          const i = ci(px, py), b = cells[i];
          if (!free(px, py)) continue;
          if (b === B.forest && rnd() < 0.82) {
            objs.push(stamp(temp[i] < 0.45 ? 'pine' : (rnd() < 0.8 ? 'oak' : 'pine'), px, py, (19 + rnd() * 7) * Math.sqrt(k)));
          } else if (b === B.grass && rnd() < 0.025) {
            objs.push(stamp(rnd() < 0.5 ? 'oak' : 'bush', px, py, (18 + rnd() * 5) * Math.sqrt(k)));
          } else if (b === B.swamp && rnd() < 0.14) {
            objs.push(stamp('reeds', px, py, 22 * Math.sqrt(k)));
          } else if (b === B.desert && rnd() < 0.05) {
            objs.push(stamp(rnd() < 0.6 ? 'dunes' : (temp[i] > 0.9 ? 'palm' : 'cactus'), px, py, (24 + rnd() * 10) * Math.sqrt(k)));
          } else if (b === B.beach && temp[i] > 0.8 && rnd() < 0.08) {
            objs.push(stamp('palm', px, py, 22 * Math.sqrt(k)));
          }
        }
      }
    }

    // ---- nomi di mari e terre (campo di distanza su griglia grossolana)
    if (o.towns > 0 || o.decorate) {
      const S = 8, cw = Math.ceil(gw / S), chh = Math.ceil(gh / S);
      const isLand = new Uint8Array(cw * chh);
      for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++) isLand[y * cw + x] = cells[Math.min(gh - 1, y * S + 4) * gw + Math.min(gw - 1, x * S + 4)] ? 1 : 0;
      const dfield = (wantLand) => {
        const d = new Int32Array(cw * chh).fill(-1), q = [];
        for (let i = 0; i < cw * chh; i++) if (isLand[i] !== wantLand) { d[i] = 0; q.push(i); }
        for (let h = 0; h < q.length; h++) {
          const i = q[h], x = i % cw, y = (i / cw) | 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const X = x + dx, Y = y + dy;
            if (X < 0 || Y < 0 || X >= cw || Y >= chh) continue;
            const j = Y * cw + X;
            if (d[j] < 0) { d[j] = d[i] + 1; q.push(j); }
          }
        }
        return d;
      };
      const peaks = (d, n, minSep) => {
        const idx = [...d.keys()].filter(i => d[i] > 2).sort((a, b) => d[b] - d[a]);
        const out = [];
        for (const i of idx) {
          const x = (i % cw) * S * CELL + S, y = ((i / cw) | 0) * S * CELL + S;
          if (x < W * 0.1 || x > W * 0.9 || y < H * 0.1 || y > H * 0.9) continue;
          if (out.some(p => dist(p.x, p.y, x, y) < minSep)) continue;
          out.push({ x, y, d: d[i] });
          if (out.length >= n) break;
        }
        return out;
      };
      const seaWords = ['Mare', 'Mare', 'Oceano', 'Baia di', 'Golfo di', 'Stretto di'];
      peaks(dfield(0), 2, W * 0.35).forEach((p, i) => {
        const w = seaWords[Math.floor(rnd() * (p.d > 14 ? 3 : seaWords.length))];
        const nm = makeName(rnd);
        placeLabel(w.endsWith('di') ? `${w} ${nm}` : `${w} di ${nm}`, p.x, p.y, (i ? 30 : 38) * Math.sqrt(k), 'IM Fell English', { italic: true, spacing: 0.18, curve: (rnd() - 0.5) * 30 });
      });
      peaks(dfield(1), o.type === 'islands' || o.type === 'archipelago' ? 1 : 2, W * 0.35).forEach((p, i) => {
        if (p.d < 4) return;
        placeLabel(makeName(rnd), p.x, p.y, (i ? 40 : 54) * Math.sqrt(k), 'Cinzel', { upper: true, spacing: 0.45, bold: true, color: null });
      });
      // rosa dei venti in un angolo di mare
      const corners = [[W * 0.88, H * 0.16], [W * 0.12, H * 0.16], [W * 0.88, H * 0.82], [W * 0.12, H * 0.8]];
      const free4 = corners.find(([x, y]) => [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60]].every(([dx, dy]) => hAt(x + dx * k, y + dy * k) < 0));
      if (free4) objs.push(stamp('compass', free4[0], free4[1], 150 * Math.sqrt(k), { flip: false, variant: 0 }));
    }

    return [...riverObjs, ...objs];
  }

  /* ============================================================ file I/O */
  function rleEncode(arr) {
    const out = [];
    for (let i = 0; i < arr.length;) {
      const v = arr[i];
      let n = 1;
      while (i + n < arr.length && arr[i + n] === v && n < 255) n++;
      out.push(v, n);
      i += n;
    }
    return bytesToB64(Uint8Array.from(out));
  }
  function rleDecode(b64, len) {
    const bytes = b64ToBytes(b64), out = new Uint8Array(len);
    let o = 0;
    for (let i = 0; i + 1 < bytes.length && o < len; i += 2) {
      const v = bytes[i] < BIOMES.length ? bytes[i] : 0;
      out.fill(v, o, Math.min(len, o + bytes[i + 1]));
      o += bytes[i + 1];
    }
    return out;
  }
  function bytesToB64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function b64ToBytes(b64) {
    const s = atob(b64), out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  function serialize() {
    const used = new Set(state.objects.filter(o => o.type === 'image').map(o => o.asset));
    const assets = {};
    used.forEach(id => { if (state.assets[id]) assets[id] = state.assets[id]; });
    return {
      format: FORMAT, version: VERSION, app: 'Atlante',
      name: state.name, width: state.width, height: state.height, cell: CELL,
      theme: state.theme, settings: state.settings,
      biomes: BIOMES.map(b => b.key),
      terrain: rleEncode(cells),
      objects: state.objects, assets,
      savedAt: new Date().toISOString(),
    };
  }

  function sanitizeObjects(list) {
    if (!Array.isArray(list)) return [];
    const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
    const out = [];
    for (const o of list) {
      if (!o || typeof o !== 'object') continue;
      const id = typeof o.id === 'string' ? o.id : newId();
      if (o.type === 'stamp' && Icons.icons[o.icon]) {
        out.push({ id, type: 'stamp', icon: o.icon, x: num(o.x), y: num(o.y), size: clamp(num(o.size, 40), 2, 2000), rot: num(o.rot), flip: !!o.flip, variant: num(o.variant) | 0 });
      } else if (o.type === 'label') {
        out.push({
          id, type: 'label', text: String(o.text ?? ''), x: num(o.x), y: num(o.y), size: clamp(num(o.size, 24), 2, 1000),
          font: typeof o.font === 'string' ? o.font : 'Cinzel', color: typeof o.color === 'string' && /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : null,
          rot: num(o.rot), spacing: num(o.spacing), curve: clamp(num(o.curve), -360, 360),
          bold: !!o.bold, italic: !!o.italic, upper: !!o.upper, halo: o.halo !== false,
        });
      } else if (o.type === 'path' && Array.isArray(o.pts)) {
        const pts = o.pts.filter(p => Array.isArray(p) && p.length >= 2).map(p => [num(p[0]), num(p[1])]);
        if (pts.length < 2) continue;
        out.push({ id, type: 'path', style: PATH_STYLES[o.style] ? o.style : 'road', width: clamp(num(o.width, 4), 0.5, 200), color: typeof o.color === 'string' && /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : null, pts });
      } else if (o.type === 'image' && typeof o.asset === 'string') {
        out.push({ id, type: 'image', asset: o.asset, x: num(o.x), y: num(o.y), w: num(o.w, 100), h: num(o.h, 100), opacity: clamp(num(o.opacity, 0.5), 0, 1) });
      }
    }
    return out;
  }

  function loadProject(data, { silent = false } = {}) {
    if (!data || typeof data !== 'object') throw new Error('File non valido.');
    if (data.format !== FORMAT) throw new Error('Questo file non è una mappa di Atlante (.atlas.json).');
    if (data.version > VERSION) throw new Error('Il file proviene da una versione più recente di Atlante.');
    const w = clamp(Math.round(+data.width || 0), 200, 8000), h = clamp(Math.round(+data.height || 0), 200, 8000);
    if ((data.cell || CELL) !== CELL) throw new Error('Risoluzione del terreno non supportata.');
    const len = Math.ceil(w / CELL) * Math.ceil(h / CELL);
    let terrain;
    // rimappa i biomi per nome, per compatibilità futura
    if (typeof data.terrain === 'string') {
      terrain = rleDecode(data.terrain, len);
      if (Array.isArray(data.biomes)) {
        const map = data.biomes.map(k => (k in B ? B[k] : 1));
        for (let i = 0; i < terrain.length; i++) terrain[i] = map[terrain[i]] ?? 0;
      }
    } else terrain = new Uint8Array(len);

    state.name = String(data.name || 'Mappa senza nome').slice(0, 120);
    state.theme = THEMES[data.theme] ? data.theme : 'parchment';
    const s = data.settings || {};
    state.settings = { ...structuredClone(DEFAULT_SETTINGS), ...s, layers: { ...DEFAULT_SETTINGS.layers, ...(s.layers || {}) } };
    state.assets = {};
    assetImages.clear();
    if (data.assets && typeof data.assets === 'object') {
      for (const [id, src] of Object.entries(data.assets)) {
        if (typeof src === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,/.test(src)) addAsset(id, src);
      }
    }
    state.objects = sanitizeObjects(data.objects);
    state.nextId = 1;
    const ids = new Set();
    state.objects.forEach(o => { if (ids.has(o.id)) o.id = 'o' + Math.random().toString(36).slice(2, 9); ids.add(o.id); });
    state.nextId = state.objects.length + 1;
    while (ids.has('o' + state.nextId.toString(36))) state.nextId++;
    selectedId = null;
    initTerrain(w, h, 0, terrain);
    resetHistory();
    syncUI();
    fitView();
    if (!silent) toast(`Mappa “${state.name}” importata.`);
  }

  function addAsset(id, src) {
    state.assets[id] = src;
    const img = new Image();
    img.onload = requestRender;
    img.src = src;
    assetImages.set(id, img);
  }

  function download(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  const slug = (s) => (s || 'mappa').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'mappa';

  function exportProject() {
    const json = JSON.stringify(serialize());
    download(new Blob([json], { type: 'application/json' }), `${slug(state.name)}.atlas.json`);
    toast('Progetto esportato: potrai reimportarlo con “Importa”.');
  }

  async function exportImage(format, scale) {
    await document.fonts.ready;
    const W = Math.round(state.width * scale), H = Math.round(state.height * scale);
    const cv = makeCanvas(W, H), c = cv.getContext('2d');
    c.setTransform(scale, 0, 0, scale, 0, 0);
    drawMap(c, scale, null);
    const type = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' }[format] || 'image/png';
    const blob = await new Promise(res => cv.toBlob(res, type, 0.92));
    if (!blob) throw new Error('Il browser non è riuscito a creare l\'immagine (troppo grande?).');
    download(blob, `${slug(state.name)}.${format === 'jpeg' ? 'jpg' : format}`);
    toast(`Immagine esportata (${W} × ${H}).`);
  }

  async function importFile(file) {
    if (!file) return;
    try {
      if (/\.json$/i.test(file.name) || file.type === 'application/json') {
        const text = await file.text();
        let data;
        try { data = JSON.parse(text); } catch { throw new Error('Il file JSON è danneggiato o non valido.'); }
        busy(true);
        await nextFrame();
        loadProject(data);
      } else if (file.type.startsWith('image/')) {
        if (file.size > 15 * 1024 * 1024) throw new Error('Immagine troppo grande (max 15 MB).');
        const src = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
        const id = 'a' + Date.now().toString(36);
        addAsset(id, src);
        const img = assetImages.get(id);
        await new Promise((res) => { if (img.complete) res(); else { img.onload = () => { res(); requestRender(); }; img.onerror = res; } });
        const s = Math.min(state.width * 0.9 / img.naturalWidth, state.height * 0.9 / img.naturalHeight, 1) || 1;
        const w = img.naturalWidth * s, h = img.naturalHeight * s;
        const o = { id: newId(), type: 'image', asset: id, x: (state.width - w) / 2, y: (state.height - h) / 2, w, h, opacity: 0.5 };
        state.objects.unshift(o);
        commitObjects();
        setTool('select');
        select(o.id);
        toast('Immagine di riferimento aggiunta: ricalcala con il pennello terreno.');
      } else {
        throw new Error('Formato non supportato. Usa un file .atlas.json o un\'immagine.');
      }
    } catch (err) {
      toast(err.message || String(err), true);
    } finally {
      busy(false);
    }
  }

  /* =========================================================== salvataggio */
  let saveTimer = null;
  function markChanged() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(autosave, 1500);
    updateInfo();
  }
  function autosave() {
    try {
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(serialize()));
    } catch {
      // quota superata (immagini di riferimento grandi): ignora
    }
  }
  function resetHistory() {
    undoStack.length = 0; redoStack.length = 0;
    committedObjects = JSON.stringify(state.objects);
  }

  /* =================================================================== UI */
  function toast(msg, error = false) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.toggle('error', error);
    t.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('show'), error ? 5000 : 2800);
  }
  const busy = (on) => $('#busy').classList.toggle('show', on);
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

  const HINTS = {
    select: 'Clicca per selezionare · trascina per spostare',
    pan: 'Trascina per spostare la vista',
    brush: 'Dipingi il terreno · [ ] dimensione',
    fill: 'Clicca per riempire una regione',
    stamp: 'Clicca per posizionare · [ ] dimensione',
    path: 'Trascina per disegnare',
    label: 'Clicca per aggiungere un testo',
  };

  function setTool(t) {
    tool = t;
    $$('#toolbar button').forEach(b => b.classList.toggle('active', b.dataset.tool === t));
    $$('.tool-opts').forEach(s => s.classList.toggle('active', s.dataset.for === t));
    viewCv.style.cursor = cursorFor(t);
    $('#status-hint').textContent = HINTS[t] || '';
    requestRender();
  }

  function updateStatus() {
    $('#status-zoom').textContent = Math.round(view.zoom * 100) + '%';
    $('#status-pos').textContent = hover ? `${Math.round(hover.x)}, ${Math.round(hover.y)}` : '';
  }
  function updateInfo() {
    const counts = { stamp: 0, label: 0, path: 0, image: 0 };
    state.objects.forEach(o => counts[o.type]++);
    $('#map-info').textContent = `${state.width} × ${state.height} px · ${counts.stamp} icone · ${counts.path} percorsi · ${counts.label} testi`;
  }

  function setRange(id, v) {
    const el = $('#' + id);
    el.value = v;
    el.dispatchEvent(new Event('input'));
  }

  function bindRange(id, get, set, fmt = (v) => v) {
    const el = $('#' + id), out = $('#o-' + id);
    el.value = get();
    const upd = () => { set(+el.value); if (out) out.textContent = fmt(+el.value); };
    el.addEventListener('input', () => { upd(); requestRender(); });
    upd();
  }

  function biomeButtons(container, getter, setter) {
    const el = $(container);
    el.innerHTML = '';
    const th = theme();
    BIOMES.forEach((b, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.innerHTML = `<i style="background:${i === 0 ? th.ocean : th.biomes[b.key]}"></i>${b.name}`;
      btn.classList.toggle('active', getter() === i);
      btn.addEventListener('click', () => { setter(i); $$('button', el).forEach((x, j) => x.classList.toggle('active', j === i)); });
      el.appendChild(btn);
    });
  }

  function buildIconPalette() {
    const el = $('#icon-palette');
    el.innerHTML = '';
    const th = theme();
    Icons.categories.forEach((cat) => {
      const h = document.createElement('div'); h.className = 'cat'; h.textContent = cat.name; el.appendChild(h);
      const grid = document.createElement('div'); grid.className = 'grid'; el.appendChild(grid);
      cat.items.forEach((id) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.title = Icons.icons[id].name;
        btn.dataset.icon = id;
        btn.style.background = th.biomes.grass;
        const cv = makeCanvas(96, 96);
        cv.getContext('2d').drawImage(Icons.sprite(id, 1, 128, th.icon, state.theme), 0, 0, 96, 96);
        btn.appendChild(cv);
        btn.classList.toggle('active', opts.stamp.icon === id);
        btn.addEventListener('click', () => {
          opts.stamp.icon = id;
          $$('button', el).forEach(b => b.classList.toggle('active', b === btn));
          requestRender();
        });
        grid.appendChild(btn);
      });
    });
  }

  function renderProps() {
    const el = $('#props');
    const o = getSelected();
    if (!o) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    el.classList.remove('hidden');
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const range = (k, label, min, max, step, v) => `<label>${label} <output>${+(+v).toFixed(2)}</output><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
    const check = (k, label, v) => `<label class="check"><input type="checkbox" data-k="${k}" ${v ? 'checked' : ''}> ${label}</label>`;
    const color = (k, v, def) => `<div class="color-row"><label>Colore<input type="color" data-k="${k}" value="${v || def}"></label><button type="button" data-reset="${k}" title="Usa il colore del tema">Tema</button></div>`;
    const th = theme();
    let html = '';
    switch (o.type) {
      case 'stamp': {
        const optsHtml = Icons.categories.map(c => `<optgroup label="${c.name}">${c.items.map(id => `<option value="${id}" ${id === o.icon ? 'selected' : ''}>${Icons.icons[id].name}</option>`).join('')}</optgroup>`).join('');
        html = `<h3>Icona</h3>
          <label>Tipo<select data-k="icon" data-t="str">${optsHtml}</select></label>
          ${range('size', 'Dimensione', 6, 400, 1, o.size)}
          ${range('rot', 'Rotazione', -180, 180, 1, o.rot || 0)}
          ${check('flip', 'Specchia', o.flip)}
          <div class="actions"><button type="button" data-act="variant">🎲 Variante</button><button type="button" data-act="dup">Duplica</button><button type="button" data-act="del" class="danger">Elimina</button></div>`;
        break;
      }
      case 'label':
        html = `<h3>Testo</h3>
          <label>Testo<textarea data-k="text" data-t="str" rows="2">${esc(o.text)}</textarea></label>
          <label>Carattere<select data-k="font" data-t="str">${FONTS.map(f => `<option ${f === o.font ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
          ${range('size', 'Dimensione', 6, 240, 1, o.size)}
          ${color('color', o.color, th.label)}
          ${range('spacing', 'Spaziatura lettere', 0, 1.5, 0.01, o.spacing || 0)}
          ${range('curve', 'Curvatura', -180, 180, 1, o.curve || 0)}
          ${range('rot', 'Rotazione', -180, 180, 1, o.rot || 0)}
          <div class="two">${check('bold', 'Grassetto', o.bold)}${check('italic', 'Corsivo', o.italic)}${check('upper', 'Maiuscolo', o.upper)}${check('halo', 'Alone', o.halo !== false)}</div>
          <div class="actions"><button type="button" data-act="dup">Duplica</button><button type="button" data-act="del" class="danger">Elimina</button></div>`;
        break;
      case 'path':
        html = `<h3>Percorso</h3>
          <label>Stile<select data-k="style" data-t="str">${Object.entries(PATH_STYLES).map(([k, v]) => `<option value="${k}" ${k === o.style ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>
          ${range('width', 'Spessore', 0.5, 40, 0.5, o.width)}
          ${color('color', o.color, th.path[o.style] || '#000000')}
          <div class="actions"><button type="button" data-act="reverse" title="Inverte la direzione (i fiumi si allargano verso la foce)">⇄ Inverti</button><button type="button" data-act="dup">Duplica</button><button type="button" data-act="del" class="danger">Elimina</button></div>`;
        break;
      case 'image':
        html = `<h3>Immagine di riferimento</h3>
          ${range('opacity', 'Opacità', 0.05, 1, 0.05, o.opacity)}
          ${range('scale', 'Scala', 0.1, 3, 0.01, 1)}
          <p class="hint">Trascina per spostarla. Viene salvata nel progetto ed esportata nell'immagine finché è visibile (livello “Riferimenti”).</p>
          <div class="actions"><button type="button" data-act="del" class="danger">Elimina</button></div>`;
        break;
    }
    el.innerHTML = html;
    const base = o.type === 'image' ? { w: o.w, h: o.h, cx: o.x + o.w / 2, cy: o.y + o.h / 2 } : null;
    $$('[data-k]', el).forEach((inp) => {
      const k = inp.dataset.k;
      const apply = () => {
        let v;
        if (inp.type === 'checkbox') v = inp.checked;
        else if (inp.type === 'range') v = +inp.value;
        else v = inp.value;
        if (k === 'scale' && base) {
          o.w = base.w * v; o.h = base.h * v; o.x = base.cx - o.w / 2; o.y = base.cy - o.h / 2;
        } else o[k] = v;
        const out = inp.parentElement.querySelector('output');
        if (out) out.textContent = +(+v).toFixed(2);
        requestRender();
      };
      inp.addEventListener('input', apply);
      inp.addEventListener('change', () => {
        apply();
        commitObjects();
        if (k === 'style') renderProps();
      });
    });
    $$('[data-reset]', el).forEach(btn => btn.addEventListener('click', () => {
      o[btn.dataset.reset] = null; commitObjects(); renderProps(); requestRender();
    }));
    $$('[data-act]', el).forEach(btn => btn.addEventListener('click', () => {
      switch (btn.dataset.act) {
        case 'del': deleteSelected(); break;
        case 'dup': duplicateSelected(); break;
        case 'variant': o.variant = ((o.variant || 0) + 1) % 6; commitObjects(); requestRender(); break;
        case 'reverse': o.pts.reverse(); commitObjects(); requestRender(); break;
      }
    }));
  }

  function syncUI() {
    $('#map-name').value = state.name;
    $('#set-theme').value = state.theme;
    const s = state.settings;
    $('#set-coast').checked = s.coastLines;
    $('#set-paper').checked = s.paper;
    $('#set-vignette').checked = s.vignette;
    $('#set-frame').checked = s.frame;
    $('#set-grid').value = s.grid;
    setRange('set-grid-size', s.gridSize);
    setRange('set-grid-opacity', s.gridOpacity);
    $('#grid-opts').classList.toggle('hidden', s.grid === 'none');
    $('#set-scale').checked = s.scaleBar;
    $('#set-scale-value').value = s.scaleValue;
    $('#set-scale-unit').value = s.scaleUnit;
    $('#scale-opts').classList.toggle('hidden', !s.scaleBar);
    for (const k of Object.keys(s.layers)) $('#layer-' + k).checked = s.layers[k];
    refreshThemeUI();
    renderProps();
    updateInfo();
  }

  function refreshThemeUI() {
    biomeButtons('#brush-biomes', () => opts.brush.biome, (v) => { opts.brush.biome = v; });
    biomeButtons('#fill-biomes', () => opts.fill.biome, (v) => { opts.fill.biome = v; });
    buildIconPalette();
  }

  function applyTheme(key) {
    state.theme = key;
    Icons.clear();
    updatePalette();
    recolor(0, 0, gw, gh);
    composite();
    refreshThemeUI();
    markChanged();
  }

  function setupUI() {
    // tema
    const ts = $('#set-theme');
    Object.entries(THEMES).forEach(([k, t]) => { const o = document.createElement('option'); o.value = k; o.textContent = t.name; ts.appendChild(o); });
    ts.addEventListener('change', () => applyTheme(ts.value));

    // font
    const lf = $('#label-font');
    FONTS.forEach(f => { const o = document.createElement('option'); o.textContent = f; lf.appendChild(o); });
    lf.value = opts.label.font;
    lf.addEventListener('change', () => { opts.label.font = lf.value; });

    // strumenti
    $$('#toolbar button').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));

    bindRange('brush-size', () => opts.brush.size, v => { opts.brush.size = v; });
    bindRange('brush-rough', () => opts.brush.rough, v => { opts.brush.rough = v; }, v => Math.round(v * 100) + '%');
    $('#brush-mode').addEventListener('change', e => { opts.brush.mode = e.target.value; });

    bindRange('stamp-size', () => opts.stamp.size, v => { opts.stamp.size = v; });
    bindRange('stamp-jitter', () => opts.stamp.jitter, v => { opts.stamp.jitter = v; }, v => Math.round(v * 100) + '%');
    bindRange('stamp-radius', () => opts.stamp.radius, v => { opts.stamp.radius = v; });
    bindRange('stamp-density', () => opts.stamp.density, v => { opts.stamp.density = v; }, v => Math.round(v * 100) + '%');
    const sc = $('#stamp-scatter');
    sc.checked = opts.stamp.scatter;
    const updScatter = () => { opts.stamp.scatter = sc.checked; $('#scatter-opts').classList.toggle('hidden', !sc.checked); requestRender(); };
    sc.addEventListener('change', updScatter); updScatter();
    const lo = $('#stamp-landonly');
    lo.checked = opts.stamp.landOnly;
    lo.addEventListener('change', () => { opts.stamp.landOnly = lo.checked; });

    $$('#path-styles button').forEach(b => {
      b.classList.toggle('active', b.dataset.style === opts.path.style);
      b.addEventListener('click', () => {
        opts.path.style = b.dataset.style;
        $$('#path-styles button').forEach(x => x.classList.toggle('active', x === b));
        setRange('path-width', PATH_STYLES[b.dataset.style].width);
      });
    });
    bindRange('path-width', () => opts.path.width, v => { opts.path.width = v; });
    bindRange('label-size', () => opts.label.size, v => { opts.label.size = v; });

    // impostazioni mappa
    const s = () => state.settings;
    const onSetting = (id, fn, recompose = false) => $('#' + id).addEventListener('change', (e) => {
      fn(e.target); if (recompose) composite(); requestRender(); markChanged();
    });
    onSetting('set-coast', el => { s().coastLines = el.checked; ringsDirty = true; }, true);
    onSetting('set-paper', el => { s().paper = el.checked; });
    onSetting('set-vignette', el => { s().vignette = el.checked; });
    onSetting('set-frame', el => { s().frame = el.checked; });
    onSetting('set-grid', el => { s().grid = el.value; $('#grid-opts').classList.toggle('hidden', el.value === 'none'); });
    bindRange('set-grid-size', () => s().gridSize, v => { s().gridSize = v; });
    bindRange('set-grid-opacity', () => s().gridOpacity, v => { s().gridOpacity = v; }, v => Math.round(v * 100) + '%');
    $('#set-grid-size').addEventListener('change', markChanged);
    $('#set-grid-opacity').addEventListener('change', markChanged);
    onSetting('set-scale', el => { s().scaleBar = el.checked; $('#scale-opts').classList.toggle('hidden', !el.checked); });
    $('#set-scale-value').addEventListener('input', e => { s().scaleValue = Math.max(1, +e.target.value || 1); requestRender(); markChanged(); });
    $('#set-scale-unit').addEventListener('input', e => { s().scaleUnit = e.target.value; requestRender(); markChanged(); });
    for (const k of Object.keys(DEFAULT_SETTINGS.layers)) {
      onSetting('layer-' + k, el => { s().layers[k] = el.checked; if (!el.checked && getSelected()?.type === ({ stamps: 'stamp', paths: 'path', labels: 'label', images: 'image' })[k]) select(null); });
    }
    $('#map-name').addEventListener('input', e => { state.name = e.target.value; document.title = `${state.name} — Atlante`; markChanged(); });

    // azioni barra superiore
    $$('[data-action]').forEach(b => b.addEventListener('click', () => actions[b.dataset.action]?.()));

    // file
    const fi = $('#file-input');
    fi.addEventListener('change', () => { importFile(fi.files[0]); fi.value = ''; });
    const vp = $('#viewport');
    let dragDepth = 0;
    vp.addEventListener('dragenter', e => { e.preventDefault(); dragDepth++; vp.classList.add('dragging'); });
    vp.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; vp.classList.remove('dragging'); } });
    vp.addEventListener('dragover', e => e.preventDefault());
    vp.addEventListener('drop', e => { e.preventDefault(); dragDepth = 0; vp.classList.remove('dragging'); importFile(e.dataTransfer.files[0]); });

    // dialoghi
    setupGenerateDialog();
    const dn = $('#dlg-new');
    dn.addEventListener('close', async () => {
      if (dn.returnValue !== 'ok') return;
      const f = new FormData(dn.querySelector('form'));
      const [w, h] = SIZES[f.get('size')] || SIZES.medium;
      newMap(w, h, f.get('start'));
    });
    const de = $('#dlg-export');
    const updSize = () => {
      const sc = +de.querySelector('[name=scale]').value;
      $('#export-size').textContent = `Dimensione finale: ${Math.round(state.width * sc)} × ${Math.round(state.height * sc)} px`;
    };
    de.querySelector('[name=scale]').addEventListener('change', updSize);
    de.addEventListener('close', async () => {
      if (de.returnValue !== 'ok') return;
      const f = new FormData(de.querySelector('form'));
      busy(true);
      await nextFrame();
      try { await exportImage(f.get('format'), +f.get('scale')); } catch (err) { toast(err.message, true); }
      busy(false);
    });
    de.updSize = updSize;

    new ResizeObserver(() => requestRender()).observe($('#viewport'));
    window.addEventListener('beforeunload', autosave);
  }

  function setupGenerateDialog() {
    const dg = $('#dlg-generate'), form = dg.querySelector('form');
    $$('input[type=range]', form).forEach((r) => {
      const out = r.parentElement.querySelector('output');
      const upd = () => { out.textContent = r.name === 'land' ? Math.round(r.value * 100) + '%' : r.value; };
      r.addEventListener('input', upd); upd();
    });
    $('#gen-reseed').addEventListener('click', () => { form.seed.value = randomSeed(); });
    dg.addEventListener('close', async () => {
      if (dg.returnValue !== 'ok') return;
      const f = new FormData(form);
      await runGenerate({
        seed: f.get('seed') || randomSeed(), type: f.get('type'), land: +f.get('land'), rough: +f.get('rough'),
        scale: +f.get('scale'), temp: +f.get('temp'), decorate: f.get('decorate') === 'on', rivers: f.get('rivers') === 'on',
        towns: +f.get('towns'), replace: f.get('replace') === 'on',
      });
    });
  }

  const randomSeed = () => makeName(mulberry32((Math.random() * 2 ** 32) >>> 0)).toLowerCase() + '-' + Math.floor(Math.random() * 1000);

  async function runGenerate(o) {
    busy(true);
    await nextFrame();
    try {
      const before = cells.slice();
      if (o.replace) state.objects = state.objects.filter(x => x.type === 'image');
      const objs = generateWorld(o);
      state.objects.push(...objs);
      recolor(0, 0, gw, gh);
      ringsDirty = true;
      composite();
      const actionsList = [terrainDiff(before), objectsAction()].filter(Boolean);
      if (actionsList.length) pushUndo({ type: 'multi', actions: actionsList });
      selectedId = null;
      renderProps();
      toast(`Mondo generato (seme: ${o.seed}). Ctrl+Z per annullare.`);
    } catch (err) {
      console.error(err);
      toast('Errore durante la generazione: ' + err.message, true);
    }
    busy(false);
  }

  function newMap(w, h, start) {
    state.objects = [];
    state.assets = {};
    assetImages.clear();
    state.nextId = 1;
    state.name = 'Nuova mappa';
    selectedId = null;
    initTerrain(w, h, start === 'land' ? B.grass : 0);
    resetHistory();
    syncUI();
    fitView();
    markChanged();
    if (start === 'generate') openGenerate();
    else toast(start === 'land' ? 'Mappa vuota: usa “Acqua” per scavare laghi e coste.' : 'Mappa vuota: dipingi i continenti con il pennello terreno.');
  }

  function openGenerate() {
    const dg = $('#dlg-generate');
    dg.querySelector('[name=seed]').value = randomSeed();
    dg.showModal();
  }

  const actions = {
    new: () => $('#dlg-new').showModal(),
    open: () => $('#file-input').click(),
    save: exportProject,
    export: () => { const d = $('#dlg-export'); d.updSize(); d.showModal(); },
    generate: openGenerate,
    undo, redo,
    fit: fitView,
    'zoom-in': () => zoomCenter(1.25),
    'zoom-out': () => zoomCenter(0.8),
  };

  /* ================================================================ avvio */
  async function boot() {
    buildPaper();
    setupUI();
    let restored = false;
    try {
      const saved = localStorage.getItem(AUTOSAVE_KEY);
      if (saved) { loadProject(JSON.parse(saved), { silent: true }); restored = true; toast('Ultima mappa ripristinata dal salvataggio automatico.'); }
    } catch (err) {
      console.warn('Ripristino non riuscito', err);
    }
    if (!restored) {
      const [w, h] = SIZES.medium;
      initTerrain(w, h, 0);
      state.name = 'Regni del Nord';
      syncUI();
      fitView();
      await runGenerate({ seed: 'atlante', type: 'continent', land: 0.42, rough: 0.52, scale: 1, temp: 0, decorate: true, rivers: true, towns: 8, replace: true });
      resetHistory();
    }
    setTool('brush');
    document.title = `${state.name} — Atlante`;
    document.fonts?.ready.then(requestRender);
    // espone alcune funzioni per test/automazione
    window.atlante = { state, serialize, loadProject, exportImage, generate: runGenerate, setTool, view, fitView };
  }

  boot();
})();
