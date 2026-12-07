/* Atlante — icone vettoriali disegnate a mano (procedurali).
 * Ogni icona disegna in coordinate unitarie: x,y in [-1, 1], y verso il basso.
 * Firma: draw(ctx, rnd, P) dove P è la tavolozza del tema e rnd un PRNG. */
'use strict';

window.AtlasIcons = (() => {
  const { mulberry32 } = window.AtlasNoise;

  const LW = 0.07; // spessore tratto base

  function poly(c, pts, close = true) {
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    if (close) c.closePath();
  }
  function fillStroke(c, fill, stroke, lw = LW) {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
  }
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ----------------------------------------------------------- Montagne */
  function mountainShape(c, r, P, opt = {}) {
    const j = (v, a) => v + (r() - 0.5) * a;
    const px = j(0, 0.3), py = j(-0.82, 0.14);
    const sx = px + 0.3 + r() * 0.2, sy = py + 0.4 + r() * 0.18;
    const L = -1, R = 1, B = 0.8;
    const midX = px + j(0.18, 0.2);

    // silhouette
    c.beginPath();
    c.moveTo(L, B);
    c.quadraticCurveTo((L + px) / 2 - 0.05, (B + py) / 2 + 0.12, px, py);
    c.lineTo(sx, sy);
    c.quadraticCurveTo((sx + R) / 2 + 0.06, (sy + B) / 2, R, B);
    c.closePath();
    fillStroke(c, P.light, null);

    // lato in ombra
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(sx, sy);
    c.quadraticCurveTo((sx + R) / 2 + 0.06, (sy + B) / 2, R, B);
    c.lineTo(midX, B);
    c.quadraticCurveTo(midX - 0.08, (py + B) / 2, px, py);
    fillStroke(c, P.shade, null);

    // tratteggio
    c.strokeStyle = P.ink; c.lineWidth = LW * 0.55; c.lineCap = 'round';
    const n = 4 + Math.floor(r() * 3);
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1.5);
      const x0 = lerp(px, midX, t) + 0.04, y0 = lerp(py, B, t);
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x0 + 0.18 + r() * 0.12, y0 + 0.1 + r() * 0.06);
      c.stroke();
    }

    if (opt.snow) {
      const t = 0.32;
      const lx = lerp(px, L, t * 0.9), ly = lerp(py, B, t * 0.9);
      const rx = lerp(px, sx, 0.75), ry = lerp(py, sy, 0.75);
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(rx, ry);
      c.lineTo(lerp(rx, px, 0.3), ry + 0.07);
      c.lineTo(lerp(px, rx, 0.25), ry - 0.02);
      c.lineTo(lerp(px, lx, 0.35), ly + 0.06);
      c.lineTo(lerp(px, lx, 0.6), ly - 0.03);
      c.lineTo(lx, ly);
      c.closePath();
      fillStroke(c, P.snow, P.ink, LW * 0.45);
    }

    // contorno (senza base)
    c.beginPath();
    c.moveTo(L, B);
    c.quadraticCurveTo((L + px) / 2 - 0.05, (B + py) / 2 + 0.12, px, py);
    c.lineTo(sx, sy);
    c.quadraticCurveTo((sx + R) / 2 + 0.06, (sy + B) / 2, R, B);
    fillStroke(c, null, P.ink);
    // cresta
    c.beginPath();
    c.moveTo(px, py);
    c.quadraticCurveTo(midX - 0.08, (py + B) / 2, midX, B - 0.15);
    fillStroke(c, null, P.ink, LW * 0.6);
  }

  function sub(c, x, y, s, fn) {
    c.save(); c.translate(x, y); c.scale(s, s); fn(); c.restore();
  }

  const icons = {
    mountain: { name: 'Montagna', cat: 'Rilievi', draw: (c, r, P) => mountainShape(c, r, P) },
    snowpeak: { name: 'Picco innevato', cat: 'Rilievi', draw: (c, r, P) => mountainShape(c, r, P, { snow: true }) },
    range: {
      name: 'Catena montuosa', cat: 'Rilievi',
      draw(c, r, P) {
        sub(c, -0.5, -0.12, 0.55, () => mountainShape(c, r, P, { snow: r() > 0.5 }));
        sub(c, 0.48, -0.05, 0.55, () => mountainShape(c, r, P));
        sub(c, 0.02, 0.2, 0.72, () => mountainShape(c, r, P, { snow: true }));
      },
    },
    volcano: {
      name: 'Vulcano', cat: 'Rilievi',
      draw(c, r, P) {
        // fumo
        c.fillStyle = P.smoke; c.strokeStyle = P.ink; c.lineWidth = LW * 0.5;
        [[0.05, -0.75, 0.16], [0.2, -0.92, 0.12], [0.05, -1.03, 0.09]].forEach(([x, y, rr]) => {
          c.beginPath(); c.arc(x + (r() - 0.5) * 0.08, y, rr, 0, Math.PI * 2); c.fill(); c.stroke();
        });
        const pts = [[-1, 0.8], [-0.28, -0.5], [-0.12, -0.42], [0.1, -0.52], [0.3, -0.48], [1, 0.8]];
        poly(c, pts); fillStroke(c, P.shade, null);
        poly(c, [[-1, 0.8], [-0.28, -0.5], [-0.12, -0.42], [0.0, 0.8]]); fillStroke(c, P.light, null);
        // lava
        c.beginPath();
        c.moveTo(-0.05, -0.45);
        c.quadraticCurveTo(0.1, 0.0, -0.05, 0.3);
        c.quadraticCurveTo(0.15, 0.1, 0.12, -0.46);
        fillStroke(c, P.accent, P.ink, LW * 0.4);
        poly(c, pts, false); fillStroke(c, null, P.ink);
        c.beginPath(); c.ellipse(0.01, -0.48, 0.3, 0.06, 0, 0, Math.PI * 2);
        fillStroke(c, P.dark, P.ink, LW * 0.6);
      },
    },
    hill: {
      name: 'Collina', cat: 'Rilievi',
      draw(c, r, P) {
        const top = -0.35 - r() * 0.2, off = (r() - 0.5) * 0.3;
        c.beginPath();
        c.moveTo(-1, 0.6);
        c.bezierCurveTo(-0.6 + off, top - 0.2, 0.4 + off, top - 0.25, 1, 0.6);
        c.closePath();
        fillStroke(c, P.light, null);
        c.save(); c.clip();
        c.beginPath(); c.moveTo(0.15 + off, -1); c.quadraticCurveTo(0.0 + off, 0.2, 0.25, 0.8); c.lineTo(1.2, 0.8); c.lineTo(1.2, -1);
        fillStroke(c, P.shade, null);
        c.restore();
        c.strokeStyle = P.ink; c.lineWidth = LW * 0.5;
        for (let i = 0; i < 3; i++) {
          const x = 0.3 + i * 0.18 + off * 0.5, y = 0.0 + i * 0.12;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x + 0.12, y + 0.2); c.stroke();
        }
        c.beginPath();
        c.moveTo(-1, 0.6);
        c.bezierCurveTo(-0.6 + off, top - 0.2, 0.4 + off, top - 0.25, 1, 0.6);
        fillStroke(c, null, P.ink);
      },
    },
    dunes: {
      name: 'Dune', cat: 'Rilievi',
      draw(c, r, P) {
        const d = (x, y, w, h) => {
          c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.2, y - h * 1.6, x + w, y); c.closePath();
          fillStroke(c, P.sand, null);
          c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.2, y - h * 1.6, x + w, y);
          fillStroke(c, null, P.ink, LW * 0.8);
          c.beginPath(); c.moveTo(x - w * 0.15, y - h * 0.78); c.quadraticCurveTo(x + w * 0.05, y - h * 0.2, x + w * 0.35, y);
          fillStroke(c, null, P.ink, LW * 0.4);
        };
        d(-0.35, 0.2, 0.6, 0.45 + r() * 0.1);
        d(0.4, 0.55, 0.55, 0.4 + r() * 0.1);
      },
    },

    /* ----------------------------------------------------- Vegetazione */
    pine: {
      name: 'Abete', cat: 'Vegetazione',
      draw(c, r, P) {
        c.fillStyle = P.trunk; c.fillRect(-0.08, 0.55, 0.16, 0.35);
        c.strokeStyle = P.ink; c.lineWidth = LW * 0.6; c.strokeRect(-0.08, 0.55, 0.16, 0.35);
        const lean = (r() - 0.5) * 0.12;
        const tiers = [[0.7, 0.72, -0.05], [0.56, 0.3, -0.45], [0.4, -0.08, -0.95]];
        tiers.forEach(([w, base, top]) => {
          const tx = lean * (1 - base);
          poly(c, [[-w, base], [tx, top], [w, base]]);
          fillStroke(c, P.green, P.ink, LW * 0.8);
          poly(c, [[tx, top], [w, base], [tx * 0.5, base]]);
          fillStroke(c, P.greenDark, null);
        });
      },
    },
    oak: {
      name: 'Albero', cat: 'Vegetazione',
      draw(c, r, P) {
        c.beginPath(); c.moveTo(-0.1, 0.9); c.lineTo(-0.06, 0.25); c.lineTo(0.06, 0.25); c.lineTo(0.12, 0.9); c.closePath();
        fillStroke(c, P.trunk, P.ink, LW * 0.6);
        const blobs = [];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + r() * 0.5;
          blobs.push([Math.cos(a) * 0.42, -0.25 + Math.sin(a) * 0.38, 0.32 + r() * 0.1]);
        }
        blobs.push([0, -0.25, 0.45]);
        const circles = (fill) => {
          c.beginPath();
          blobs.forEach(([x, y, rr]) => { c.moveTo(x + rr, y); c.arc(x, y, rr, 0, Math.PI * 2); });
          c.fillStyle = fill; c.fill();
        };
        c.strokeStyle = P.ink; c.lineWidth = LW * 2;
        c.beginPath();
        blobs.forEach(([x, y, rr]) => { c.moveTo(x + rr, y); c.arc(x, y, rr, 0, Math.PI * 2); });
        c.stroke();
        circles(P.greenDark);
        c.save(); c.translate(-0.08, -0.08); c.scale(0.82, 0.82); circles(P.green); c.restore();
      },
    },
    bush: {
      name: 'Cespuglio', cat: 'Vegetazione',
      draw(c, r, P) {
        const blobs = [[-0.4, 0.45, 0.32], [0.05, 0.3, 0.4], [0.45, 0.5, 0.3], [0, 0.6, 0.3]];
        c.strokeStyle = P.ink; c.lineWidth = LW * 2;
        c.beginPath(); blobs.forEach(([x, y, rr]) => { c.moveTo(x + rr, y); c.arc(x, y, rr * (0.9 + r() * 0.2), 0, Math.PI * 2); }); c.stroke();
        c.fillStyle = P.greenDark;
        c.beginPath(); blobs.forEach(([x, y, rr]) => { c.moveTo(x + rr, y); c.arc(x, y, rr, 0, Math.PI * 2); }); c.fill();
        c.fillStyle = P.green;
        c.beginPath(); blobs.forEach(([x, y, rr]) => { c.moveTo(x - 0.05 + rr * 0.7, y - 0.05); c.arc(x - 0.05, y - 0.05, rr * 0.7, 0, Math.PI * 2); }); c.fill();
      },
    },
    palm: {
      name: 'Palma', cat: 'Vegetazione',
      draw(c, r, P) {
        const bend = 0.15 + r() * 0.2;
        c.beginPath(); c.moveTo(-0.08, 0.9); c.quadraticCurveTo(bend, 0.2, 0.05, -0.45);
        c.lineTo(0.15, -0.42); c.quadraticCurveTo(bend + 0.12, 0.2, 0.1, 0.9); c.closePath();
        fillStroke(c, P.trunk, P.ink, LW * 0.6);
        const fronds = [[-0.9, -0.2], [-0.6, -0.75], [0.1, -0.95], [0.8, -0.7], [0.95, -0.1]];
        fronds.forEach(([x, y]) => {
          c.beginPath(); c.moveTo(0.1, -0.45);
          c.quadraticCurveTo((x + 0.1) / 2, y - 0.25, x, y);
          c.quadraticCurveTo((x + 0.1) / 2, y + 0.05, 0.1, -0.42);
          fillStroke(c, P.green, P.ink, LW * 0.6);
        });
      },
    },
    cactus: {
      name: 'Cactus', cat: 'Vegetazione',
      draw(c, r, P) {
        c.lineCap = 'round'; c.lineJoin = 'round';
        const arm = (pts) => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => c.lineTo(p[0], p[1])); };
        const draw = (w, col) => {
          c.strokeStyle = col; c.lineWidth = w;
          arm([[0, 0.85], [0, -0.75]]); c.stroke();
          arm([[0, 0.2], [-0.45, 0.2], [-0.45, -0.3]]); c.stroke();
          arm([[0, -0.05], [0.4, -0.05], [0.4, -0.5]]); c.stroke();
        };
        draw(0.42, P.ink); draw(0.28, P.green);
      },
    },
    reeds: {
      name: 'Canneto', cat: 'Vegetazione',
      draw(c, r, P) {
        c.strokeStyle = P.ink; c.lineWidth = LW * 0.6; c.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
          const x = -0.6 + i * 0.3 + (r() - 0.5) * 0.1, h = 0.8 + r() * 0.6;
          c.beginPath(); c.moveTo(x, 0.6); c.quadraticCurveTo(x + 0.08, 0.6 - h / 2, x + (r() - 0.5) * 0.25, 0.6 - h); c.stroke();
          if (i % 2 === 0) {
            c.beginPath(); c.ellipse(x + 0.03, 0.6 - h * 0.65, 0.06, 0.16, 0, 0, Math.PI * 2);
            fillStroke(c, P.trunk, P.ink, LW * 0.4);
          }
        }
        c.strokeStyle = P.water; c.lineWidth = LW * 0.7;
        c.beginPath(); c.moveTo(-0.9, 0.7); c.lineTo(-0.3, 0.7); c.moveTo(0.0, 0.78); c.lineTo(0.85, 0.78); c.stroke();
      },
    },

    /* ---------------------------------------------------- Insediamenti */
    castle: {
      name: 'Castello', cat: 'Insediamenti',
      draw(c, r, P) {
        const crenel = (x0, x1, y, n) => {
          const w = (x1 - x0) / (n * 2 - 1);
          for (let i = 0; i < n; i++) { c.rect(x0 + i * 2 * w, y - w * 0.9, w, w * 0.9); }
        };
        // mastio
        c.beginPath(); c.rect(-0.24, -0.6, 0.48, 1.35); fillStroke(c, P.wall, P.ink);
        poly(c, [[-0.32, -0.6], [0, -1.05], [0.32, -0.6]]); fillStroke(c, P.roof, P.ink);
        c.beginPath(); c.moveTo(0, -1.05); c.lineTo(0, -1.3); c.stroke();
        poly(c, [[0, -1.3], [0.28, -1.22], [0, -1.14]]); fillStroke(c, P.accent, P.ink, LW * 0.5);
        // mura
        c.beginPath(); c.rect(-0.7, 0.0, 1.4, 0.75); fillStroke(c, P.wall, P.ink);
        c.beginPath(); crenel(-0.7, 0.7, 0.0, 7); fillStroke(c, P.wall, P.ink, LW * 0.7);
        // torri
        [-0.82, 0.48].forEach((x) => {
          c.beginPath(); c.rect(x, -0.3, 0.34, 1.05); fillStroke(c, P.wall, P.ink);
          c.beginPath(); c.rect(x + 0.17, -0.3, 0.17, 1.05); fillStroke(c, P.wallShade, null);
          c.beginPath(); c.rect(x, -0.3, 0.34, 1.05); fillStroke(c, null, P.ink);
          c.beginPath(); crenel(x - 0.02, x + 0.36, -0.3, 3); fillStroke(c, P.wall, P.ink, LW * 0.7);
          c.beginPath(); c.rect(x + 0.13, 0.0, 0.08, 0.16); fillStroke(c, P.dark, null);
        });
        // portone
        c.beginPath(); c.moveTo(-0.16, 0.75); c.lineTo(-0.16, 0.42); c.arc(0, 0.42, 0.16, Math.PI, 0); c.lineTo(0.16, 0.75);
        fillStroke(c, P.dark, P.ink, LW * 0.6);
      },
    },
    city: {
      name: 'Città', cat: 'Insediamenti',
      draw(c, r, P) {
        const houses = [[-0.6, 0.05, 0.36, 0.34], [0.32, 0.0, 0.4, 0.36], [-0.25, 0.15, 0.34, 0.3], [0.05, 0.22, 0.32, 0.3], [-0.75, 0.35, 0.32, 0.28], [0.5, 0.32, 0.34, 0.3]];
        // torre centrale
        c.beginPath(); c.rect(-0.12, -0.75, 0.26, 0.9); fillStroke(c, P.wall, P.ink);
        poly(c, [[-0.18, -0.75], [0.01, -1.15], [0.2, -0.75]]); fillStroke(c, P.roof, P.ink);
        houses.forEach(([x, y, w, h]) => house(c, x + (r() - 0.5) * 0.05, y, w, h, P, r));
        // mura frontali
        c.beginPath(); c.moveTo(-1, 0.55); c.quadraticCurveTo(0, 0.95, 1, 0.55); c.lineTo(1, 0.78); c.quadraticCurveTo(0, 1.15, -1, 0.78); c.closePath();
        fillStroke(c, P.wall, P.ink);
        [-0.95, 0.83].forEach(x => { c.beginPath(); c.rect(x, 0.35, 0.14, 0.45); fillStroke(c, P.wall, P.ink, LW * 0.8); });
        c.beginPath(); c.moveTo(-0.1, 0.98); c.lineTo(-0.1, 0.82); c.arc(0, 0.82, 0.1, Math.PI, 0); c.lineTo(0.1, 0.98);
        fillStroke(c, P.dark, null);
      },
    },
    village: {
      name: 'Villaggio', cat: 'Insediamenti',
      draw(c, r, P) {
        house(c, -0.55, -0.05, 0.5, 0.45, P, r);
        house(c, 0.15, -0.2, 0.55, 0.5, P, r);
        house(c, -0.2, 0.35, 0.5, 0.42, P, r);
      },
    },
    tower: {
      name: 'Torre', cat: 'Insediamenti',
      draw(c, r, P) {
        c.beginPath(); c.moveTo(-0.28, 0.85); c.lineTo(-0.22, -0.45); c.lineTo(0.22, -0.45); c.lineTo(0.28, 0.85); c.closePath();
        fillStroke(c, P.wall, null);
        c.beginPath(); c.moveTo(0.02, 0.85); c.lineTo(0.02, -0.45); c.lineTo(0.22, -0.45); c.lineTo(0.28, 0.85); c.closePath();
        fillStroke(c, P.wallShade, null);
        c.beginPath(); c.moveTo(-0.28, 0.85); c.lineTo(-0.22, -0.45); c.lineTo(0.22, -0.45); c.lineTo(0.28, 0.85); c.closePath();
        fillStroke(c, null, P.ink);
        poly(c, [[-0.36, -0.42], [0, -1.1], [0.36, -0.42]]); fillStroke(c, P.roof, P.ink);
        c.beginPath(); c.rect(-0.06, -0.2, 0.12, 0.2); fillStroke(c, P.dark, null);
        c.beginPath(); c.rect(-0.06, 0.25, 0.12, 0.2); fillStroke(c, P.dark, null);
      },
    },
    camp: {
      name: 'Accampamento', cat: 'Insediamenti',
      draw(c, r, P) {
        poly(c, [[-0.9, 0.7], [-0.15, -0.6], [0.6, 0.7]]); fillStroke(c, P.light, P.ink);
        poly(c, [[-0.15, -0.6], [0.6, 0.7], [0.05, 0.7]]); fillStroke(c, P.shade, P.ink, LW * 0.6);
        poly(c, [[-0.32, 0.7], [-0.15, 0.15], [0.02, 0.7]]); fillStroke(c, P.dark, null);
        c.beginPath(); c.moveTo(-0.15, -0.6); c.lineTo(-0.15, -0.95); fillStroke(c, null, P.ink);
        poly(c, [[-0.15, -0.95], [0.12, -0.87], [-0.15, -0.79]]); fillStroke(c, P.accent, P.ink, LW * 0.4);
        // fuoco
        c.beginPath(); c.moveTo(0.65, 0.72); c.quadraticCurveTo(0.6, 0.45, 0.78, 0.3); c.quadraticCurveTo(0.8, 0.5, 0.92, 0.45); c.quadraticCurveTo(0.98, 0.62, 0.9, 0.72); c.closePath();
        fillStroke(c, P.accent, P.ink, LW * 0.5);
      },
    },

    /* ------------------------------------------------------- Luoghi */
    ruins: {
      name: 'Rovine', cat: 'Luoghi',
      draw(c, r, P) {
        const col = (x, h) => {
          c.beginPath();
          c.moveTo(x - 0.13, 0.75); c.lineTo(x - 0.13, 0.75 - h);
          c.lineTo(x - 0.04, 0.75 - h - 0.08); c.lineTo(x + 0.03, 0.75 - h + 0.04); c.lineTo(x + 0.13, 0.75 - h - 0.05);
          c.lineTo(x + 0.13, 0.75); c.closePath();
          fillStroke(c, P.wall, P.ink);
          c.beginPath(); c.moveTo(x, 0.7); c.lineTo(x, 0.8 - h); fillStroke(c, null, P.ink, LW * 0.35);
        };
        col(-0.6, 1.1 + r() * 0.3); col(-0.15, 0.6 + r() * 0.3); col(0.35, 1.3 + r() * 0.2);
        c.save(); c.translate(0.6, 0.68); c.rotate(-0.2);
        c.beginPath(); c.rect(-0.25, -0.12, 0.5, 0.2); fillStroke(c, P.wallShade, P.ink); c.restore();
        c.beginPath(); c.moveTo(-0.95, 0.8); c.lineTo(0.95, 0.8); fillStroke(c, null, P.ink);
      },
    },
    temple: {
      name: 'Tempio', cat: 'Luoghi',
      draw(c, r, P) {
        c.beginPath(); c.rect(-0.95, 0.6, 1.9, 0.2); fillStroke(c, P.wall, P.ink);
        c.beginPath(); c.rect(-0.8, 0.45, 1.6, 0.15); fillStroke(c, P.wall, P.ink);
        for (let i = 0; i < 4; i++) {
          const x = -0.62 + i * 0.41;
          c.beginPath(); c.rect(x - 0.08, -0.25, 0.16, 0.7); fillStroke(c, P.wall, P.ink, LW * 0.8);
        }
        c.beginPath(); c.rect(-0.85, -0.4, 1.7, 0.15); fillStroke(c, P.wall, P.ink);
        poly(c, [[-0.9, -0.4], [0, -0.9], [0.9, -0.4]]); fillStroke(c, P.roof, P.ink);
      },
    },
    cave: {
      name: 'Caverna', cat: 'Luoghi',
      draw(c, r, P) {
        const pts = [[-1, 0.75], [-0.8, -0.1], [-0.4, -0.55], [0.1, -0.7], [0.55, -0.45], [0.9, 0.0], [1, 0.75]];
        poly(c, pts); fillStroke(c, P.light, null);
        poly(c, [[0.1, -0.7], [0.55, -0.45], [0.9, 0.0], [1, 0.75], [0.3, 0.75]]); fillStroke(c, P.shade, null);
        poly(c, pts, false); fillStroke(c, null, P.ink);
        c.beginPath(); c.moveTo(-0.38, 0.75); c.bezierCurveTo(-0.38, -0.15, 0.38, -0.15, 0.38, 0.75); c.closePath();
        fillStroke(c, P.dark, P.ink);
      },
    },
    dungeon: {
      name: 'Dungeon', cat: 'Luoghi',
      draw(c, r, P) {
        c.beginPath(); c.ellipse(0, -0.15, 0.68, 0.62, 0, 0, Math.PI * 2); fillStroke(c, P.bone, P.ink);
        c.beginPath(); c.rect(-0.36, 0.3, 0.72, 0.45); fillStroke(c, P.bone, P.ink);
        c.fillStyle = P.dark;
        c.beginPath(); c.ellipse(-0.27, -0.1, 0.17, 0.2, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(0.27, -0.1, 0.17, 0.2, 0, 0, Math.PI * 2); c.fill();
        poly(c, [[0, 0.1], [-0.08, 0.28], [0.08, 0.28]]); c.fill();
        c.strokeStyle = P.ink; c.lineWidth = LW * 0.6;
        for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 0.15, 0.5); c.lineTo(i * 0.15, 0.75); c.stroke(); }
      },
    },
    poi: {
      name: 'Punto d\'interesse', cat: 'Luoghi',
      draw(c, r, P) {
        c.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 0.4 : 0.95;
          c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        c.closePath(); fillStroke(c, P.accent, P.ink);
      },
    },
    pin: {
      name: 'Segnaposto', cat: 'Luoghi',
      draw(c, r, P) {
        c.beginPath(); c.moveTo(0, 0.95);
        c.bezierCurveTo(-0.3, 0.4, -0.65, 0.0, -0.65, -0.35);
        c.arc(0, -0.35, 0.65, Math.PI, 0);
        c.bezierCurveTo(0.65, 0.0, 0.3, 0.4, 0, 0.95);
        fillStroke(c, P.accent, P.ink);
        c.beginPath(); c.arc(0, -0.35, 0.25, 0, Math.PI * 2); fillStroke(c, P.light, P.ink, LW * 0.6);
      },
    },
    bridge: {
      name: 'Ponte', cat: 'Luoghi',
      draw(c, r, P) {
        c.beginPath(); c.moveTo(-1, -0.1); c.quadraticCurveTo(0, -0.45, 1, -0.1); c.lineTo(1, 0.5);
        c.lineTo(0.55, 0.5); c.quadraticCurveTo(0, -0.1, -0.55, 0.5); c.lineTo(-1, 0.5); c.closePath();
        fillStroke(c, P.wall, P.ink);
        c.beginPath(); c.moveTo(-1, -0.25); c.quadraticCurveTo(0, -0.6, 1, -0.25); fillStroke(c, null, P.ink, LW * 0.6);
        for (let i = -3; i <= 3; i++) { const x = i * 0.28; const y = -0.12 - 0.3 * (1 - (x * x)); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 0.15); c.stroke(); }
      },
    },

    /* ---------------------------------------------------------- Mare */
    ship: {
      name: 'Nave', cat: 'Mare',
      draw(c, r, P) {
        c.beginPath(); c.moveTo(0, -0.95); c.lineTo(0, 0.35); fillStroke(c, null, P.ink);
        c.beginPath(); c.moveTo(0.04, -0.85); c.quadraticCurveTo(0.6, -0.4, 0.04, 0.15); c.closePath(); fillStroke(c, P.light, P.ink);
        c.beginPath(); c.moveTo(-0.04, -0.7); c.quadraticCurveTo(-0.45, -0.3, -0.04, 0.15); c.closePath(); fillStroke(c, P.light, P.ink);
        poly(c, [[0, -0.95], [0.3, -0.88], [0, -0.81]]); fillStroke(c, P.accent, P.ink, LW * 0.4);
        c.beginPath(); c.moveTo(-0.85, 0.25); c.lineTo(0.85, 0.25); c.quadraticCurveTo(0.6, 0.6, 0.45, 0.62); c.lineTo(-0.5, 0.62); c.quadraticCurveTo(-0.75, 0.5, -0.85, 0.25); c.closePath();
        fillStroke(c, P.trunk, P.ink);
        c.strokeStyle = P.ink; c.lineWidth = LW * 0.5;
        c.beginPath(); c.moveTo(-1, 0.78); c.quadraticCurveTo(-0.8, 0.7, -0.6, 0.78); c.quadraticCurveTo(-0.4, 0.86, -0.2, 0.78);
        c.moveTo(0.2, 0.82); c.quadraticCurveTo(0.4, 0.74, 0.6, 0.82); c.quadraticCurveTo(0.8, 0.9, 1, 0.82); c.stroke();
      },
    },
    anchor: {
      name: 'Porto', cat: 'Mare',
      draw(c, r, P) {
        const strokeAll = (w, col) => {
          c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
          c.beginPath(); c.arc(0, -0.72, 0.17, 0, Math.PI * 2); c.stroke();
          c.beginPath(); c.moveTo(0, -0.55); c.lineTo(0, 0.85); c.stroke();
          c.beginPath(); c.moveTo(-0.4, -0.3); c.lineTo(0.4, -0.3); c.stroke();
          c.beginPath(); c.moveTo(-0.75, 0.25); c.quadraticCurveTo(-0.6, 0.85, 0, 0.85); c.quadraticCurveTo(0.6, 0.85, 0.75, 0.25); c.stroke();
        };
        strokeAll(0.26, P.ink); strokeAll(0.12, P.light);
      },
    },
    seamonster: {
      name: 'Mostro marino', cat: 'Mare',
      draw(c, r, P) {
        const hump = (x, w, h) => {
          c.beginPath(); c.moveTo(x - w, 0.4); c.bezierCurveTo(x - w, 0.4 - h, x + w, 0.4 - h, x + w, 0.4);
          c.lineTo(x + w * 0.55, 0.4); c.bezierCurveTo(x + w * 0.55, 0.4 - h * 0.55, x - w * 0.55, 0.4 - h * 0.55, x - w * 0.55, 0.4);
          c.closePath(); fillStroke(c, P.green, P.ink, LW * 0.8);
        };
        hump(-0.15, 0.28, 0.7); hump(0.4, 0.22, 0.5);
        // testa
        c.beginPath(); c.moveTo(-0.95, 0.4); c.bezierCurveTo(-0.95, -0.2, -0.7, -0.55, -0.4, -0.45);
        c.quadraticCurveTo(-0.3, -0.3, -0.45, -0.25); c.bezierCurveTo(-0.6, -0.2, -0.65, 0.1, -0.68, 0.4); c.closePath();
        fillStroke(c, P.green, P.ink, LW * 0.8);
        c.beginPath(); c.arc(-0.55, -0.38, 0.045, 0, Math.PI * 2); c.fillStyle = P.ink; c.fill();
        c.beginPath(); c.moveTo(0.62, 0.4); c.quadraticCurveTo(0.9, 0.3, 0.95, 0.0); c.quadraticCurveTo(0.95, 0.35, 0.78, 0.4); c.closePath();
        fillStroke(c, P.green, P.ink, LW * 0.6);
        c.strokeStyle = P.ink; c.lineWidth = LW * 0.5;
        c.beginPath(); c.moveTo(-1, 0.5); c.quadraticCurveTo(-0.5, 0.42, 0, 0.5); c.quadraticCurveTo(0.5, 0.58, 1, 0.5); c.stroke();
      },
    },
    whirlpool: {
      name: 'Vortice', cat: 'Mare',
      draw(c, r, P) {
        c.strokeStyle = P.ink; c.lineWidth = LW * 0.8; c.lineCap = 'round';
        c.beginPath();
        for (let t = 0; t < 1; t += 0.01) {
          const a = t * Math.PI * 6, rr = 0.05 + t * 0.85;
          const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.6;
          if (t === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke();
      },
    },
    waves: {
      name: 'Onde', cat: 'Mare',
      draw(c, r, P) {
        c.strokeStyle = P.ink; c.lineWidth = LW * 0.8; c.lineCap = 'round';
        [[-0.5, -0.3], [0.3, 0.05], [-0.3, 0.45]].forEach(([x, y]) => {
          c.beginPath(); c.moveTo(x - 0.5, y); c.quadraticCurveTo(x - 0.25, y - 0.2, x, y); c.quadraticCurveTo(x + 0.25, y + 0.2, x + 0.5, y); c.stroke();
        });
      },
    },

    /* ------------------------------------------------------- Simboli */
    compass: {
      name: 'Rosa dei venti', cat: 'Simboli',
      draw(c, r, P) {
        c.strokeStyle = P.ink; c.lineWidth = LW * 0.5;
        c.beginPath(); c.arc(0, 0.08, 0.62, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.arc(0, 0.08, 0.55, 0, Math.PI * 2); c.stroke();
        const star = (len, w, rot) => {
          for (let i = 0; i < 4; i++) {
            const a = rot + i * Math.PI / 2;
            const tip = [Math.cos(a) * len, 0.08 + Math.sin(a) * len];
            const l = [Math.cos(a - Math.PI / 2) * w, 0.08 + Math.sin(a - Math.PI / 2) * w];
            const rr = [Math.cos(a + Math.PI / 2) * w, 0.08 + Math.sin(a + Math.PI / 2) * w];
            poly(c, [[0, 0.08], tip, l]); fillStroke(c, P.light, P.ink, LW * 0.45);
            poly(c, [[0, 0.08], tip, rr]); fillStroke(c, P.ink, P.ink, LW * 0.45);
          }
        };
        star(0.55, 0.12, Math.PI / 4);
        star(0.85, 0.16, -Math.PI / 2);
        c.fillStyle = P.ink;
        c.font = 'bold 0.32px serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        // N
        c.save(); c.translate(0, -0.8); c.scale(1, 1);
        c.beginPath(); c.moveTo(-0.1, 0); c.lineTo(-0.1, -0.22); c.lineTo(0.1, 0); c.lineTo(0.1, -0.22);
        c.lineWidth = LW * 0.6; c.stroke(); c.restore();
      },
    },
    banner: {
      name: 'Stendardo', cat: 'Simboli',
      draw(c, r, P) {
        c.beginPath(); c.moveTo(-0.5, 0.95); c.lineTo(-0.5, -0.95); fillStroke(c, null, P.ink, LW * 1.2);
        c.beginPath(); c.moveTo(-0.5, -0.85); c.lineTo(0.75, -0.85); c.lineTo(0.75, 0.05); c.lineTo(0.12, -0.15); c.lineTo(-0.5, 0.05); c.closePath();
        fillStroke(c, P.accent, P.ink);
      },
    },
    crossed: {
      name: 'Battaglia', cat: 'Simboli',
      draw(c, r, P) {
        const sword = (rot) => {
          c.save(); c.rotate(rot);
          poly(c, [[-0.07, 0.4], [-0.07, -0.85], [0, -1.0], [0.07, -0.85], [0.07, 0.4]]); fillStroke(c, P.light, P.ink, LW * 0.6);
          c.beginPath(); c.rect(-0.25, 0.4, 0.5, 0.1); fillStroke(c, P.trunk, P.ink, LW * 0.6);
          c.beginPath(); c.rect(-0.05, 0.5, 0.1, 0.35); fillStroke(c, P.trunk, P.ink, LW * 0.6);
          c.restore();
        };
        sword(-0.75); sword(0.75);
      },
    },
  };

  function house(c, x, y, w, h, P, r) {
    const roofH = h * 0.75;
    c.beginPath(); c.rect(x, y, w, h); fillStroke(c, P.wall, P.ink, LW * 0.8);
    c.beginPath(); c.rect(x + w * 0.55, y, w * 0.45, h); fillStroke(c, P.wallShade, null);
    c.beginPath(); c.rect(x, y, w, h); fillStroke(c, null, P.ink, LW * 0.8);
    poly(c, [[x - w * 0.12, y], [x + w * 0.5, y - roofH], [x + w * 1.12, y]]); fillStroke(c, P.roof, P.ink, LW * 0.8);
    c.beginPath(); c.rect(x + w * 0.38, y + h * 0.5, w * 0.24, h * 0.5); fillStroke(c, P.dark, null);
  }

  /* -------------------------------------------------- cache di sprite */
  const cache = new Map();
  let cacheTheme = '';

  function sprite(id, variant, res, P, themeKey) {
    if (themeKey !== cacheTheme) { cache.clear(); cacheTheme = themeKey; }
    const key = id + '|' + variant + '|' + res;
    let cv = cache.get(key);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = cv.height = res;
    const c = cv.getContext('2d');
    c.translate(res / 2, res / 2);
    c.scale(res / 2.4, res / 2.4);
    c.lineJoin = 'round'; c.lineCap = 'round';
    const def = icons[id] || icons.poi;
    def.draw(c, mulberry32(variant * 7919 + 13), P);
    if (cache.size > 1500) cache.clear();
    cache.set(key, cv);
    return cv;
  }

  const categories = [];
  Object.entries(icons).forEach(([id, d]) => {
    let cat = categories.find(c => c.name === d.cat);
    if (!cat) { cat = { name: d.cat, items: [] }; categories.push(cat); }
    cat.items.push(id);
  });

  // icone che vanno posizionate in acqua
  const seaIcons = new Set(['ship', 'seamonster', 'whirlpool', 'waves', 'compass', 'banner', 'crossed', 'pin', 'poi', 'anchor', 'bridge']);

  return { icons, categories, sprite, seaIcons, clear: () => cache.clear() };
})();
