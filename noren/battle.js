// ===== 店員さんとの勝負（3D） =====
// 店員さんが投げてくる具を、おたまで打ち返す。立体は、三角形を1つずつ粗いドットの画面に塗って描いている（ライブラリなし）。
// ふだんの店員さんも、同じ立体を使う：const p = Battle({ canvas, W, H, lv: 0, rival, still: { half, shelf } });  p.draw(姿勢, 置き場所, 秒数, 時刻, 視点)
// 使い方：const b = Battle({ canvas, W, H, lv, rival, gold, calm, sound, hud, tip, pop, end });  b.tap(x, y)  b.key()  b.stop()
window.Battle = (() => {
  // ----- 強さ（弱い順）。hp：体力、gap：投げる間かく、fly：届くまでの秒数、pair：2つ同時、chili：唐辛子、back：打ち返しを打ち返す、bend：曲がる球、hurt：当たったときの痛さ -----
  const LEVEL = [
    { hp: 70,  gap: 1.15, fly: 1.35, pair: 0,    chili: 0.12, back: 0,    bend: 0,    hurt: 14 },
    { hp: 100, gap: 0.95, fly: 1.12, pair: 0.22, chili: 0.18, back: 0.18, bend: 0.15, hurt: 15 },
    { hp: 130, gap: 0.8,  fly: 0.98, pair: 0.34, chili: 0.2,  back: 0.3,  bend: 0.4,  hurt: 16 },
    { hp: 210, gap: 0.75, fly: 0.96, pair: 0.36, chili: 0.2,  back: 0.3,  bend: 0.45, hurt: 17 },   // ラーメンの女神。体力が半分になると本気を出す
  ];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16 - 0.5);
  const noise = n => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const len = a => Math.hypot(a[0], a[1], a[2]), unit = a => mul(a, 1 / (len(a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // ----- 行列（3×4。回転と移動） -----
  const M = {
    move: (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z],
    size: (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0],
    rx: a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; },
    ry: a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; },
    rz: a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; },
    of: (...m) => m.reduce((a, b) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0)); return o; }),
    at: (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]],
  };

  // ----- 色。明るさを5段階にして、間は点々でつなぐ -----
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const pack = (r, g, b) => (255 << 24 | clamp(b, 0, 255) << 16 | clamp(g, 0, 255) << 8 | clamp(r, 0, 255)) >>> 0;
  const TONE = [[0.42, 0.36, 0.42], [0.62, 0.56, 0.58], [0.82, 0.79, 0.78], [1, 1, 1], [1.16, 1.14, 1.06]];
  const paint = h => { const c = hex(h); return { ramp: TONE.map(t => pack(c[0] * t[0], c[1] * t[1], c[2] * t[2])) }; };
  // 模様つきの面。draw(box) で小さい絵を描く
  function picture(w, h, draw) {
    const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
    c.width = w; c.height = h;
    draw((x, y, a, b, color) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(a), Math.round(b)); }, g);
    const d = g.getImageData(0, 0, w, h).data;
    return { w, h, maps: TONE.map(t => { const o = new Uint32Array(w * h); for (let i = 0; i < w * h; i++) o[i] = d[i * 4 + 3] > 110 ? pack(d[i * 4] * t[0], d[i * 4 + 1] * t[1], d[i * 4 + 2] * t[2]) : 0; return o; }) };
  }

  // ----- 形 -----
  // 輪をたてに重ねた形。rings：[高さ, 横の半径, 奥行きの半径]、from〜to：一周のうちの範囲（0が手前）
  function loft(rings, n = 14, from = -Math.PI, to = Math.PI) {
    const p = [], q = [], t = [], f = [];
    rings.forEach(([y, rx, rz], i) => {
      const a = rings[Math.max(0, i - 1)], b = rings[Math.min(rings.length - 1, i + 1)], tilt = (a[1] - b[1]) / (Math.abs(b[0] - a[0]) || 1) * Math.sign(b[0] - a[0] || 1);
      for (let k = 0; k <= n; k++) { const s = from + (to - from) * k / n; p.push([Math.sin(s) * rx, y, -Math.cos(s) * rz]); q.push(unit([Math.sin(s) * (rz || 1), tilt * 0.8, -Math.cos(s) * (rx || 1)])); t.push([k / n, 1 - i / (rings.length - 1)]); }
    });
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) { const a = i * (n + 1) + k, b = a + n + 1; f.push([a, a + 1, b], [b, a + 1, b + 1]); }
    return { p, q, t, f };
  }
  function ball(n = 12, m = 8, keep = () => true) {   // 半径1の球。模様は正面から当てる
    const p = [], f = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = Math.PI * j / m, b = Math.PI * 2 * i / n; p.push([Math.sin(a) * Math.sin(b), Math.cos(a), -Math.sin(a) * Math.cos(b)]); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; [[a, a + 1, b], [b, a + 1, b + 1]].forEach(t => { if (keep(mul(add(add(p[t[0]], p[t[1]]), p[t[2]]), 1 / 3))) f.push(t); }); }
    return { p, q: p, t: p.map(v => [(v[0] + 1) / 2, (1 - v[1]) / 2]), f };
  }
  function block() {                               // 1辺2の箱
    const p = [], q = [], t = [], f = [];
    [[0, 0, -1], [0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]].forEach(n => {
      const u = n[1] ? [1, 0, 0] : [Math.abs(n[2]), 0, Math.abs(n[0])], v = n[1] ? [0, 0, 1] : [0, 1, 0], i = p.length;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { p.push(add(n, add(mul(u, a), mul(v, b)))); q.push(n); t.push([(a + 1) / 2, (1 - b) / 2]); });
      f.push([i, i + 1, i + 2], [i, i + 2, i + 3]);
    });
    return { p, q, t, f };
  }
  function disc(n = 14) {                          // 厚みのある円ばん（表は-z）
    const p = [], q = [], t = [], f = [];
    [-1, 1].forEach(z => { const c = p.length; p.push([0, 0, z]); q.push([0, 0, z]); t.push([0.5, 0.5]); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; p.push([Math.sin(a), Math.cos(a), z]); q.push([0, 0, z]); t.push([(Math.sin(a) + 1) / 2, (1 - Math.cos(a)) / 2]); if (i) f.push([c, c + i, c + i + 1]); } });
    const s = p.length;
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; [-1, 1].forEach(z => { p.push([Math.sin(a), Math.cos(a), z]); q.push([Math.sin(a), Math.cos(a), 0]); t.push([(Math.sin(a) + 1) / 2, (1 - Math.cos(a)) / 2]); }); if (i) { const k = s + i * 2; f.push([k - 2, k - 1, k], [k, k - 1, k + 1]); } }
    return { p, q, t, f };
  }
  const SPHERE = ball(), SMALL = ball(8, 6), BOX = block(), DISC = disc();
  const HAIR = ball(16, 12, c => c[1] > 0.42 || (c[2] > 0.15 && c[1] > -0.45)), CUP = ball(14, 8, c => c[1] < 0.05);
  const BAND = loft([[-1, 1, 1], [1, 1, 1]], 16), TORSO = loft([[-0.5, 0.42, 0.27], [0, 0.4, 0.26], [0.4, 0.44, 0.28], [0.75, 0.52, 0.29], [0.95, 0.5, 0.26], [1.06, 0.34, 0.2], [1.12, 0.15, 0.14]], 16);
  const APRON = loft([[-0.5, 0.45, 0.31], [0, 0.43, 0.3], [0.4, 0.47, 0.32], [0.74, 0.55, 0.33]], 8, -0.72, 0.72), OBI = loft([[0.09, 0.49, 0.36], [0.2, 0.49, 0.36]], 16);
  const LEFT = loft([[0.72, 0.53, 0.32], [0.95, 0.52, 0.29], [1.08, 0.34, 0.24]], 1, -0.62, -0.42), RIGHT = loft([[0.72, 0.53, 0.32], [0.95, 0.52, 0.29], [1.08, 0.34, 0.24]], 1, 0.42, 0.62);
  const DISH = loft([[-0.55, 0.34, 0.34], [-0.45, 0.5, 0.5], [-0.1, 0.86, 0.86], [0.25, 1, 1]], 14), POT = loft([[-1, 1, 1], [1, 1, 1]], 14), PLANE = { p: [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]], q: Array(4).fill([0, 1, 0]), t: [[0, 1], [1, 1], [1, 0], [0, 0]], f: [[0, 1, 2], [0, 2, 3]] };

  return function Battle({ canvas, W, H, lv, rival, gold, calm, sound, hud, tip, pop, end, still, from }) {
    const ctx = canvas.getContext("2d"), img = ctx.createImageData(W, H), out = new Uint32Array(img.data.buffer), deep = new Float32Array(W * H), who = new Uint8Array(W * H);
    canvas.width = W; canvas.height = H;
    const tall = H > W, P = LEVEL[lv], holy = lv === 3;   // holy：ラーメンの女神との勝負
    let F = Math.min(W * 1.5, H * 0.95), HY = Math.round(H * 0.36), CX = W / 2;   // 視野の広さと、画面の中心
    const side = still ? still.half : clamp(W / 2 * 2.55 / F - 0.06, 0.7, 2.3);   // 開口部の柱の位置

    // ===== 三角形を塗る =====
    const cam = { x: 0, y: 1, z: -1.9, yaw: 0, pitch: 0, roll: 0 };
    let eye, id = 0;
    const NEAR = 0.16, SUN = unit([-0.55, 0.75, -0.65]);
    const look = () => { eye = M.of(M.rz(cam.roll), M.rx(cam.pitch), M.ry(-cam.yaw), M.move(-cam.x, -cam.y, -cam.z)); };
    const toScreen = p => { const v = M.at(eye, p); return v[2] < NEAR ? null : [CX + F * v[0] / v[2], HY - F * v[1] / v[2], v[2]]; };
    function tri(a, b, c, mat) {                   // 頂点：[x, y, z, 明るさ, 横, たて]
      const near = [a, b, c].filter(v => v[2] < NEAR).length;
      if (near === 3) return;
      if (near) {                                  // 目より後ろにはみ出す分を切り落とす
        const poly = [], v = [a, b, c];
        for (let i = 0; i < 3; i++) { const p = v[i], q = v[(i + 1) % 3]; if (p[2] >= NEAR) poly.push(p); if ((p[2] < NEAR) !== (q[2] < NEAR)) { const k = (NEAR + 0.001 - p[2]) / (q[2] - p[2]); poly.push(p.map((s, j) => s + (q[j] - s) * k)); } }
        for (let i = 2; i < poly.length; i++) fill(poly[0], poly[i - 1], poly[i], mat);
      } else fill(a, b, c, mat);
    }
    function fill(a, b, c, mat) {
      const ia = 1 / a[2], ib = 1 / b[2], ic = 1 / c[2], ax = CX + F * a[0] * ia, ay = HY - F * a[1] * ia, bx = CX + F * b[0] * ib, by = HY - F * b[1] * ib, cx = CX + F * c[0] * ic, cy = HY - F * c[1] * ic;
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area) < 0.01) return;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5)), k = 1 / area;
      const dax = (by - cy) * k, dbx = (cy - ay) * k, { ramp, maps, w, h, bias = 0 } = mat;
      for (let y = y0; y <= y1; y++) {
        const Y = y + 0.5;
        let wa = ((bx - x0 - 0.5) * (cy - Y) - (by - Y) * (cx - x0 - 0.5)) * k, wb = ((cx - x0 - 0.5) * (ay - Y) - (cy - Y) * (ax - x0 - 0.5)) * k;
        for (let x = x0, i = y * W + x0; x <= x1; x++, i++, wa += dax, wb += dbx) {
          const wc = 1 - wa - wb;
          if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue;
          const iz = wa * ia + wb * ib + wc * ic;
          if (iz + bias <= deep[i]) continue;
          const z = 1 / iz, li = (wa * a[3] * ia + wb * b[3] * ib + wc * c[3] * ic) * z, n = li * 4 + BAYER[(y & 3) * 4 + (x & 3)] * 0.5 + 0.5, s = n < 0 ? 0 : n > 4 ? 4 : n | 0;
          let color;
          if (maps) {
            const u = (wa * a[4] * ia + wb * b[4] * ib + wc * c[4] * ic) * z * (mat.nx || 1), v = (wa * a[5] * ia + wb * b[5] * ib + wc * c[5] * ic) * z * (mat.ny || 1);
            color = maps[s][Math.min(h - 1, ((v - Math.floor(v)) * h) | 0) * w + Math.min(w - 1, ((u - Math.floor(u)) * w) | 0)];
            if (!color) continue;
          } else color = ramp[s];
          deep[i] = iz + bias; out[i] = color; who[i] = id;
        }
      }
    }
    function put(shape, mat, m, glow = 0) {        // 形を1つ置く
      const e = M.of(eye, m), n = [], s = [0, 4, 8].map(i => 1 / (Math.hypot(m[i], m[i + 1], m[i + 2]) || 1));
      const sx = 1 / (m[0] ** 2 + m[4] ** 2 + m[8] ** 2 || 1), sy = 1 / (m[1] ** 2 + m[5] ** 2 + m[9] ** 2 || 1), sz = 1 / (m[2] ** 2 + m[6] ** 2 + m[10] ** 2 || 1);
      for (let i = 0; i < shape.p.length; i++) {
        const p = M.at(e, shape.p[i]), q = shape.q[i], a = q[0] * sx, b = q[1] * sy, c = q[2] * sz;
        const v = unit([m[0] * a + m[1] * b + m[2] * c, m[4] * a + m[5] * b + m[6] * c, m[8] * a + m[9] * b + m[10] * c]);
        n.push([p[0], p[1], p[2], typeof glow === "function" ? glow(...M.at(m, shape.p[i])) : glow || 0.4 + 0.5 * Math.max(0, v[0] * SUN[0] + v[1] * SUN[1] + v[2] * SUN[2]) + 0.12 * Math.max(0, v[1]), shape.t[i][0], shape.t[i][1]]);
      }
      for (const t of shape.f) tri(n[t[0]], n[t[1]], n[t[2]], mat);
    }
    const blob = (p, r, mat, shape = SMALL) => put(shape, mat, M.of(M.move(...p), M.size(r)));
    function tube(a, b, r1, r2, mat) {             // 2点をつなぐ筒（うで、おたまの柄）
      const d = unit(sub(b, a)), u = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u), p = [], q = [], t = [], f = [], n = 9;
      for (let i = 0; i <= n; i++) { const s = i / n * Math.PI * 2, o = add(mul(u, Math.cos(s)), mul(v, Math.sin(s))); p.push(add(a, mul(o, r1)), add(b, mul(o, r2))); q.push(o, o); t.push([i / n, 0], [i / n, 1]); if (i) { const k = i * 2; f.push([k - 2, k - 1, k], [k, k - 1, k + 1]); } }
      put({ p, q, t, f }, mat, M.move(0, 0, 0));
    }
    function dot(p, size, color, thin = 1) {                 // 立体の中に置く点（湯気、しぶき、星）
      const s = toScreen(p); if (!s) return;
      const r = Math.max(1, Math.round(size * F / s[2])), x0 = Math.round(s[0] - r / 2), y0 = Math.round(s[1] - r / 2), iz = 1 / s[2];
      for (let y = Math.max(0, y0); y < Math.min(H, y0 + r); y++) for (let x = Math.max(0, x0); x < Math.min(W, x0 + r); x++) if (deep[y * W + x] < iz && BAYER[(y & 3) * 4 + (x & 3)] + 0.5 < thin) out[y * W + x] = color;
    }
    function shade(x, y, z, r, k) {                // 机に落ちる影（点々で暗くする）
      for (let j = -r; j <= r; j += 0.012) { const s = toScreen([x, y, z + j]); if (!s) continue; const w = Math.sqrt(1 - (j / r) ** 2) * r * F / s[2], Y = s[1] | 0; if (Y < 0 || Y >= H) continue; for (let X = Math.max(0, (s[0] - w) | 0); X < Math.min(W, s[0] + w); X++) { const i = Y * W + X; if (who[i] === 1 && BAYER[(Y & 3) * 4 + (X & 3)] < k) { out[i] = 0xff16264a; who[i] = 0; } } }
    }

    // ===== 店 =====
    const TILE = picture(32, 16, b => { b(0, 0, 32, 16, "#5b3a22"); [[0, 0], [16, 0], [-8, 8], [8, 8], [24, 8]].forEach(([x, y], i) => { b(x, y, 15, 7, ["#8a6a45", "#83633f", "#92714b", "#8a6a45", "#83633f"][i]); b(x, y, 15, 1, "#a98a60"); }); });
    TILE.nx = 9; TILE.ny = 11;
    const DESK = picture(64, 64, b => { for (let y = 0; y < 64; y += 16) { b(0, y, 64, 16, ["#80492a", "#7a4526", "#874e2e", "#7d4728"][y / 16]); b(0, y, 64, 1, "#55301b"); b(0, y + 1, 64, 1, "#a3673f"); for (let i = 0; i < 7; i++) b(noise(i + y) * 64, y + 3 + noise(i * 3 + y) * 12, 6 + noise(i + 9) * 18, 1, i % 2 ? "#6b3b20" : "#98603a"); } });
    DESK.nx = 3; DESK.ny = 3;
    const WOOD = paint("#6d3f25"), DARKWOOD = paint("#4a2817"), STEEL = paint("#a9b2ba"), POTC = paint("#8b949c"), WHITE = paint("#f1ebdb"), RED = paint("#b52c23"), BLUE = paint("#31549a"), SHELFWARE = paint("#dcd4c0"), LAMP = paint("#e2452f");
    const N = gold ? ["#d9a52e", "#8f6312", "#ffe28a", "#4a1a10"] : ["#2a4080", "#18244a", "#4460ab", "#fbf3dc"];
    const CURTAIN = picture(144, 30, (b, g) => { for (let i = 0; i < 6; i++) { b(i * 24, 0, 23, 30, N[0]); b(i * 24, 0, 1, 30, N[2]); b(i * 24 + 19, 0, 3, 30, N[1]); } g.font = '16px "Dot"'; g.fillStyle = N[3]; [..."れらっちょま"].forEach((c, i) => g.fillText(c, i * 24 + 3, 21)); });
    const CLOTH = { p: [], q: [], t: [], f: [] };  // のれん
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 3; j++) { CLOTH.p.push([i / 6 - 1, 1 - j / 3, 0]); CLOTH.q.push([0, 0, -1]); CLOTH.t.push([Math.min(0.9999, i / 12), Math.min(0.9999, j / 3)]); if (i && j) { const a = i * 4 + j; CLOTH.f.push([a - 5, a - 4, a - 1], [a - 1, a - 4, a]); } }
    const BLIND = picture(16, 3, b => { b(0, 0, 16, 1, "#d9b368"); b(0, 1, 16, 1, "#c1954c"); b(0, 2, 16, 1, "#5f3f1b"); b(11, 0, 2, 2, "#94692f"); }); BLIND.nx = 6; BLIND.ny = 9;

    // 奥の壁。細かく分けて、真ん中ほど明るく、はしほど暗くする
    const WALL = { p: [], q: [], t: [], f: [] };
    for (let j = 0; j <= 8; j++) for (let i = 0; i <= 14; i++) { WALL.p.push([i / 7 - 1, 1 - j / 4, 0]); WALL.q.push([0, 0, -1]); WALL.t.push([i / 14, j / 8]); if (i && j) { const a = j * 15 + i; WALL.f.push([a - 16, a - 15, a - 1], [a - 1, a - 15, a]); } }
    const lamp = (x, y) => clamp(0.74 - 0.13 * Math.hypot(x * 0.75, (y - 0.95) * 1.1), 0.3, 0.75);
    const POTLIT = paint("#a3adb5"), SHADOW = paint("#4b341d"), DOOR = paint("#59626a"), BENCH = paint("#8a949c"), SAUCE = paint("#b52c23"), CAPC = paint("#2b1509");
    // 厨房。half：見えている幅の半分、shelf：棚の高さ
    const potAt = half => clamp(half * 1.6 - 0.52, 0.86, 2);
    function kitchen(half, shelf) {
      id = 0;
      put(WALL, TILE, M.of(M.move(0, 1, 5), M.size(4.6, 3, 1)), lamp);
      put(BOX, SHADOW, M.of(M.move(0, shelf - 0.13, 4.98), M.size(4.6, 0.06, 0.01)), 0.5);                          // 棚の影
      put(BOX, DOOR, M.of(M.move(0, -0.55, 4.55), M.size(4.6, 0.52, 0.45)));                                       // 調理台
      put(BOX, BENCH, M.of(M.move(0, 0, 4.5), M.size(4.6, 0.045, 0.52)));
      for (let x = -4.2; x < 4.4; x += 0.95) put(BOX, paint2("#343a40"), M.of(M.move(x, -0.55, 4.09), M.size(0.012, 0.48, 0.01)));
      put(BOX, WOOD, M.of(M.move(0, shelf, 4.75), M.size(4.6, 0.04, 0.25)));
      for (let x = -3.4, i = 0; x <= 3.4; x += 0.6, i++) {                                                       // 棚の丼とびん
        id = 11 + i % 2;
        if (i % 4 === 3) { put(POT, SAUCE, M.of(M.move(x, shelf + 0.2, 4.7), M.size(0.1, 0.17, 0.1))); put(POT, CAPC, M.of(M.move(x, shelf + 0.41, 4.7), M.size(0.05, 0.05, 0.05))); }
        else for (let k = 0; k < 1 + Math.floor(noise(i * 3 + 1) * 3); k++) put(DISH, SHELFWARE, M.of(M.move(x, shelf + 0.13 + k * 0.1, 4.66), M.size(0.2, 0.16, 0.2)));
      }
      id = 13;
      for (let i = 0; i < 4; i++) { const x = half * 1.62 - 0.14 - i * 0.2, y = shelf - 0.05; tube([x, y, 4.52], [x, y - 0.38, 4.52], 0.014, 0.014, STEEL); put(SMALL, i % 2 ? POTC : STEEL, M.of(M.move(x, y - 0.46, 4.52), M.size(0.085, 0.09, 0.06))); }   // おたま
      const px = potAt(half);
      [[-px, 0.42, 0.4], [px, 0.36, 0.3]].forEach(([x, r, h]) => {                                               // 寸胴なべ
        id = 10; put(POT, POTLIT, M.of(M.move(x, 0.02 + h, 4.4), M.size(r, h + 0.03, r))); put(POT, WHITE, M.of(M.move(x, 0.05 + h * 2, 4.4), M.size(r * 1.06, 0.03, r * 1.06)));
        put(DISC, paint2("#c98a45"), M.of(M.move(x, 0.02 + h * 2, 4.4), M.rx(Math.PI / 2), M.size(r * 0.95, r * 0.95, 0.01)), 0.6);
        [-1, 1].forEach(q => put(BOX, POTC, M.of(M.move(x + q * (r + 0.05), h * 1.5, 4.4), M.size(0.06, 0.03, 0.07))));
      });
    }
    function steam(t, half) { const px = potAt(half); for (let i = 0; i < 14; i++) { const k = (t * 0.35 + i / 14) % 1; dot([(i % 2 ? px : -px) + Math.sin(t * 2 + i) * 0.12, 0.8 + k * 1.3, 4.3], 0.1 + k * 0.16, 0xffc6dbe8, 0.42 * (1 - k)); } }
    function room(t) {
      kitchen(side, 1.62); steam(t, side); id = 0;
      [-side - 0.12, side + 0.12].forEach(x => put(BOX, WOOD, M.of(M.move(x, 1, 2.55), M.size(0.12, 2.6, 0.1))));   // 柱
      [-1, 1].forEach(q => put(BOX, DARKWOOD, M.of(M.move(q * (side + 2.24), 1, 2.6), M.size(2, 2.6, 0.06))));
      put(BOX, WOOD, M.of(M.move(0, 2.62, 2.5), M.size(side + 0.3, 0.06, 0.1)));
      put(BOX, BLIND, M.of(M.move(0, 2.36, 2.62), M.size(side, 0.24, 0.02)), 0.75);
      CLOTH.p.forEach((p, i) => { const down = (i % 4) / 3; p[2] = Math.sin(t * 2 + (i >> 2) * 0.9) * 0.05 * down; });
      const cw = Math.min(side * 0.98, 1.25); put(CLOTH, CURTAIN, M.of(M.move(0, 2.08, 2.38), M.size(cw, cw * 0.4, 1)), 0.75);
      id = 1;
      put(PLANE, DESK, M.of(M.move(0, 0, 0), M.size(3.2, 1, 2.5)), 0.75);
      id = 0;
      put(BOX, DARKWOOD, M.of(M.move(0, -0.09, 2.5), M.size(3.2, 0.085, 0.02)));
      id = 9;                                      // 机のはしの箸立て
      const hx = -side + 0.14; put(POT, paint2("#23262b"), M.of(M.move(hx, 0.16, 2.2), M.size(0.1, 0.16, 0.1))); put(POT, RED, M.of(M.move(hx, 0.17, 2.2), M.size(0.104, 0.05, 0.104)));
      [-0.05, 0, 0.05].forEach((d, i) => tube([hx + d, 0.25, 2.2], [hx + d * 2.2, 0.56 + i * 0.02, 2.2 + d], 0.013, 0.013, paint2("#e6c085")));
    }
    const colors = {}, paint2 = h => colors[h] || (colors[h] = paint(h));

    // ===== 店員さん =====
    const [C1, , C3] = rival.cloth, KIMONO = paint(C1), LIGHT = paint(C3), SKIN = paint("#ecbb94"), HAIRC = paint(["#2a1a14", "#6b3a1e", "#d9d4cc", "#f0cd68"][lv]), CREAM = paint("#efe6d0"), KNOT = paint("#fffaf0");
    const MARK = picture(40, 48, b => { b(0, 0, 40, 48, "#efe6d0"); b(0, 0, 40, 1, "#fffaf0"); [9, 20, 31].forEach(x => b(x, 30, 1, 18, "#d3c8ae")); for (let k = 0; k < 24; k++) b(8 + k, 13 + (k < 4 || k > 19 ? 0 : Math.abs((k + 2) % 8 - 4) - 2), 1, 2, "#31549a"); });
    const BANDC = picture(48, 6, b => { b(0, 0, 48, 6, "#fffaf0"); b(0, 5, 48, 1, "#cfc7b3"); b(21, 1, 6, 4, "#d8352a"); b(22, 0, 4, 6, "#d8352a"); });
    const faces = {};
    function face(mood) {                          // 顔の絵。mood ごとに1回だけ描く
      return faces[mood] || (faces[mood] = picture(32, 32, b => {
        const S = "#ecbb94", D = "#c08660", K = "#2b1509", brow = ["#2a1a14", "#6b3a1e", "#f3efe6"][lv];
        b(0, 0, 32, 32, S); b(4, 19, 4, 2, "#e89a7c"); b(24, 19, 4, 2, "#e89a7c");
        b(15, 15, 2, 4, "#f8d3b1"); b(14, 19, 4, 1, D);
        const eyes = [[8, 1], [19, -1]];
        if (mood === "hurt") eyes.forEach(([x, q]) => { [0, 1, 2].forEach(i => { b(x + (q > 0 ? i : 3 - i), 12 + i, 2, 1, K); b(x + (q > 0 ? i : 3 - i), 16 - i, 2, 1, K); }); });
        else if (mood === "dizzy") eyes.forEach(([x]) => { b(x, 11, 5, 1, K); b(x, 11, 1, 6, K); b(x, 16, 6, 1, K); b(x + 5, 13, 1, 4, K); b(x + 2, 13, 4, 1, K); b(x + 2, 13, 1, 2, K); });
        else if (mood === "win") eyes.forEach(([x]) => { b(x, 14, 1, 2, K); b(x + 1, 13, 3, 1, K); b(x + 4, 14, 1, 2, K); });
        else if (mood === "blink") eyes.forEach(([x]) => b(x, 15, 5, 1, K));
        else eyes.forEach(([x, q]) => { b(x, 13, 5, 4, "#fffdf6"); b(x + (q > 0 ? 2 : 1), 13, 2, 4, K); b(x, 12, 5, 1, K); b(x + (q > 0 ? 2 : 1), 13, 1, 1, "#ffffff"); });
        const h = lv === 2 ? 3 : 2;
        eyes.forEach(([x, q]) => { for (let i = 0; i < 6; i++) { const inn = q > 0 ? i : 5 - i, up = ["win", "smile", "talk", "blink"].includes(mood) ? 1 - inn * 0.2 : mood === "hurt" || mood === "dizzy" ? 2 - inn * 0.4 : inn * 0.5; b(x + i, 8 + Math.round(up), 1, h, brow); } });
        if (lv === 2) { b(8, 20, 16, 3, "#f3efe6"); b(6, 22, 4, 5, "#f3efe6"); b(22, 22, 4, 5, "#f3efe6"); b(9, 26, 14, 6, "#f3efe6"); }
        if (mood === "throw") { b(11, 22, 10, 5, "#5c2416"); b(12, 22, 8, 2, "#fffdf6"); b(13, 25, 6, 2, "#c4483a"); }
        else if (mood === "hurt") { b(12, 22, 8, 5, "#5c2416"); b(14, 25, 4, 2, "#c4483a"); }
        else if (mood === "dizzy") [0, 1, 2, 3].forEach(i => b(11 + i * 3, 23 + i % 2, 3, 1, "#7a3420"));
        else if (mood === "smile" || mood === "blink") { b(11, 23, 10, 1, "#7a3420"); b(10, 22, 1, 1, "#7a3420"); b(21, 22, 1, 1, "#7a3420"); b(14, 24, 4, 1, D); }
        else if (mood === "win" || mood === "talk") { b(10, 21, 12, 2, "#5c2416"); b(11, 21, 10, 1, "#fffdf6"); b(11, 23, 10, 2, "#c4483a"); }
        else { b(12, 23, 8, 1, "#7a3420"); b(11, 24, 1, 1, "#7a3420"); b(20, 22, 1, 1, "#7a3420"); }
        if (lv === 1) { b(14, 27, 4, 3, "#6b3a1e"); }
      }));
    }
    const man = { x: 0, y: 0, lean: 0, twist: 0, tilt: 0, nod: 0, look: 0, L: [-0.38, 0.55, -0.55], R: [0.38, 0.55, -0.55], z: lv === 3 ? 3.36 : 3.05 };
    let mood = "normal", hold = null, handAt = [0, 1, 2.6];
    const root = () => M.of(M.move(man.x, man.y + (holy ? rise - 0.28 + Math.sin(t * 1.7) * 0.05 : 0), man.z), M.ry(man.twist), M.rz(man.tilt), M.rx(-man.lean));
    function staff() {
      const m = root(), at = p => M.at(m, p);
      id = 2;
      put(TORSO, KIMONO, m); put(APRON, MARK, m); put(OBI, RED, m); put(LEFT, CREAM, m); put(RIGHT, CREAM, m);
      tube(at([0, 1.02, 0]), at([0, 1.28, -0.02]), 0.13, 0.12, SKIN); put(SMALL, SKIN, M.of(m, M.move(0, 1.03, -0.12), M.size(0.14, 0.11, 0.1)));   // 首とえり元
      const h = M.of(m, M.move(0, 1.5, -0.04), M.ry(man.look), M.rx(-man.nod), M.size(0.31, 0.36, 0.3));
      id = 3;
      put(SPHERE, face(mood), h);
      [-1, 1].forEach(q => put(SMALL, SKIN, M.of(h, M.move(q * 1, -0.05, 0.05), M.size(0.16, 0.24, 0.2))));
      put(SMALL, SKIN, M.of(h, M.move(0, -0.1, -1), M.size(0.14, 0.17, 0.2)));
      if (lv === 1) { put(POT, KNOT, M.of(h, M.move(0, 0.78, 0.05), M.size(1.02, 0.36, 1.02))); put(DISC, KNOT, M.of(h, M.move(0, 1.13, 0.05), M.rx(Math.PI / 2), M.size(1.02, 1.02, 0.02))); put(BAND, BLUE, M.of(h, M.move(0, 0.5, 0.05), M.size(1.05, 0.08, 1.05))); }   // 和帽子
      else {
        put(HAIR, HAIRC, M.of(h, M.move(0, 0.03, 0.04), M.size(1.1, 1.1, 1.1)));
        put(BAND, BANDC, M.of(h, M.move(0, 0.42, 0), M.size(1.05, 0.13, 1.05)));                 // はちまき
        [-1, 1].forEach(q => put(BOX, KNOT, M.of(h, M.move(0.9 + q * 0.12, 0.5 + q * 0.16, 0.5), M.rz(q * 0.7), M.size(0.22, 0.07, 0.07))));
      }
      arms(at, KIMONO, CREAM, SKIN);
    }
    function arms(at, KIMONO, CREAM, SKIN) {
      id = 4;
      [["L", -1], ["R", 1]].forEach(([k, q]) => {  // うで：肩と手の位置から、ひじの位置を決める
        const s = at([q * 0.47, 0.93, 0]), t = at(man[k]), d = sub(t, s), n = Math.min(0.92, len(d)), e0 = add(s, mul(unit(d), n)), bend = Math.sqrt(Math.max(0, 0.48 ** 2 - (n / 2) ** 2));
        const e = add(mul(add(s, e0), 0.5), mul(unit([q * 0.7, -0.8, 0.15]), bend)), cut = add(e, mul(sub(e0, e), 0.25));
        blob(s, 0.16, KIMONO); tube(s, e, 0.16, 0.135, KIMONO); blob(e, 0.135, KIMONO); tube(e, cut, 0.14, 0.13, CREAM);
        tube(cut, e0, 0.1, 0.075, SKIN); blob(e0, 0.12, SKIN);
        if (hold?.hand === k) { handAt = add(e0, [0, 0.1, -0.12]); if (hold.big) handAt = add(handAt, [-0.14, 0.3, -0.1]); things[hold.kind](M.of(M.move(...handAt), M.ry(0.4), M.size(hold.r))); }
      });
    }

    // ===== ラーメンの女神 =====
    // 麺の髪、なるとの後光、海苔の羽。大きな丼の中から現れる
    let fury = false, rise = holy ? -2.6 : 0;
    const SILK = paint("#fdf3dc"), GOLD = paint("#e9b53c"), FAIR = paint("#f8d5b6"), NOODLE = [paint("#f3d274"), paint("#e2b850")], NORI = paint("#24452f"), NORI2 = paint("#315a3e"), HASHI = paint("#a3241d"), BROTH = paint("#e0a951"), CLOUD = paint("#ffffff");
    const HALO = picture(32, 32, b => { b(0, 0, 32, 32, "#fffdf6"); for (let a = 0; a < 12; a += 0.04) b(16 + Math.cos(a) * a * 0.95, 16 + Math.sin(a) * a * 0.95, 2.4, 2.4, "#f2719a"); });
    const divine = {};
    function visage(mood) {                        // 女神の顔。ふだんは目を閉じ、本気になると金色の目を開く
      return divine[mood + fury] || (divine[mood + fury] = picture(32, 32, b => {
        const K = "#5a2c17", eyes = [[7, 1], [20, -1]];
        b(0, 0, 32, 32, "#f8d5b6"); b(5, 19, 4, 2, "#f2a594"); b(23, 19, 4, 2, "#f2a594"); b(15, 7, 2, 3, "#d8352a"); b(15, 18, 2, 1, "#d99c78");
        eyes.forEach(([x, q]) => {
          const o = q > 0 ? -1 : 5;                // 目じりのまつげ
          if (mood === "hurt") [0, 1, 2].forEach(i => { b(x + (q > 0 ? i : 3 - i), 12 + i, 2, 1, K); b(x + (q > 0 ? i : 3 - i), 16 - i, 2, 1, K); });
          else if (mood === "dizzy") { b(x, 11, 5, 1, K); b(x, 11, 1, 6, K); b(x, 16, 6, 1, K); b(x + 5, 13, 1, 4, K); b(x + 2, 13, 4, 1, K); b(x + 2, 13, 1, 2, K); }
          else if (mood === "win") { b(x, 15, 1, 1, K); b(x + 1, 14, 3, 1, K); b(x + 4, 15, 1, 1, K); }
          else if (fury) { b(x, 12, 5, 5, "#fffdf6"); b(x + 1, 12, 3, 5, "#e9a51e"); b(x + 2, 13, 1, 3, K); b(x - (q > 0 ? 1 : 0), 11, 6, 1, K); b(x + o, 10, 1, 2, K); }
          else { b(x, 14, 1, 1, K); b(x + 1, 15, 3, 1, K); b(x + 4, 14, 1, 1, K); b(x + o, 13, 1, 1, K); }
          for (let i = 0; i < 5; i++) { const inn = q > 0 ? i : 4 - i; b(x + i, 8 + (fury && mood !== "win" ? Math.round(inn * 0.6) : inn === 0 ? 1 : 0), 1, 1, "#b98330"); }
        });
        if (mood === "throw" || mood === "hurt") { b(13, 22, 6, 4, "#7c2a22"); b(14, 24, 4, 2, "#e2604f"); }
        else if (mood === "win") { b(12, 22, 8, 1, "#b83a35"); b(13, 23, 6, 2, "#d9534a"); }
        else { b(13, 23, 6, 1, "#c9453d"); b(14, 24, 4, 1, "#e2776b"); }
      }));
    }
    function goddess() {
      const m = root(), at = p => M.at(m, p), h = M.of(m, M.move(0, 1.5, -0.04), M.rx(-man.nod), M.size(0.31, 0.36, 0.3)), flap = Math.sin(t * (fury ? 7 : 3)) * 0.1;
      id = 2;                                      // なるとの後光
      put(DISC, HALO, M.of(m, M.move(0, 1.56, 0.42), M.rz(t * (fury ? 1.4 : 0.5)), M.size(0.62, 0.62, 0.02)), 0.78);
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 - t * 0.5; blob(at([Math.cos(a) * 0.76, 1.56 + Math.sin(a) * 0.76, 0.42]), 0.045, GOLD); }
      id = 10;                                     // 海苔の羽
      [-1, 1].forEach(q => [0.45, 0.85, 1.28].forEach((a, i) => put(BOX, i % 2 ? NORI2 : NORI, M.of(m, M.move(q * 0.3, 0.86, 0.3 + i * 0.03), M.rz(-q * (a + flap * (i + 1) * 0.6)), M.move(0, 0.55, 0), M.size(0.15, 0.4 - i * 0.04, 0.015)))));
      id = 2;
      put(TORSO, SILK, M.of(m, M.size(0.86, 1, 0.88))); put(OBI, GOLD, M.of(m, M.move(0, 0.28, 0), M.size(0.84, 1.2, 0.84))); put(LEFT, GOLD, M.of(m, M.size(0.88, 1, 0.9))); put(RIGHT, GOLD, M.of(m, M.size(0.88, 1, 0.9)));
      tube(at([0, 1.02, 0]), at([0, 1.28, -0.02]), 0.1, 0.095, FAIR); put(SMALL, FAIR, M.of(m, M.move(0, 1.03, -0.1), M.size(0.13, 0.1, 0.1)));
      blob(at([0, 0.93, -0.27]), 0.05, RED);
      id = 3;
      put(SPHERE, visage(mood), h); put(SMALL, FAIR, M.of(h, M.move(0, -0.12, -1), M.size(0.1, 0.12, 0.12)));
      id = 11;                                     // 麺の髪。ゆらゆら流れる
      put(HAIR, NOODLE[0], M.of(h, M.move(0, 0.03, 0.04), M.size(1.12, 1.12, 1.12)));
      blob(M.at(h, [0, 1.28, 0.2]), 0.15, NOODLE[0], SPHERE);
      [-1, 1].forEach(q => { tube(M.at(h, [q * -0.75, 0.95, 0.1]), M.at(h, [q * 0.95, 1.75, 0.1]), 0.022, 0.028, HASHI); });
      [-1, 1].forEach(q => { for (let i = 0; i < 6; i++) {
        let a = M.at(h, [q * (1.02 - i * 0.08), 0.35 - i * 0.05, -0.25 + i * 0.24]);
        for (let j = 1; j < 5; j++) { const e = M.at(m, [q * (0.33 + i * 0.045 + j * 0.05 + Math.sin(t * 2.4 + i * 0.8 + j) * 0.035 * j), 1.52 - j * 0.29, -0.1 + i * 0.07 + j * 0.02]); tube(a, e, 0.05 - j * 0.004, 0.046 - j * 0.004, NOODLE[i % 2]); a = e; }
      } });
      [-1, 1].forEach(q => { const p = M.at(h, [q * 0.98, 0.5, -0.45]); id = 12; things.egg(M.of(M.move(...p), M.ry(-q * 0.5), M.size(0.12))); });   // 味玉の髪かざり
      arms(at, SILK, GOLD, FAIR);
    }
    // 女神の世界：雲の海と、回る光
    const DAY = ["#4b9bd2", "#74b9df", "#a5d5ec", "#fbe6b8", "#ffcb7d"], DUSK = ["#2a1240", "#561f5c", "#952f5c", "#d2563f", "#f59d4b"], heavens = [DAY, DUSK].map(p => p.map(c => pack(...hex(c))));
    const beam = holy ? new Float32Array(W * H) : null;
    if (holy) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) beam[y * W + x] = Math.atan2(y - H * 0.24, x - W / 2) / Math.PI * 9;
    function heaven(t) {
      const c = heavens[fury ? 1 : 0], spin = calm ? 0 : t * 0.22;
      for (let y = 0, i = 0; y < H; y++) { const n = Math.min(3.99, y / H * 5.4); for (let x = 0; x < W; x++, i++) { const b = beam[i] + spin + 99, k = n + BAYER[(y & 3) * 4 + (x & 3)] + ((b & 1) ? 0.55 : 0); out[i] = c[clamp(Math.round(k), 0, 4)]; } }
      const mist = fury ? paint2("#e58a7a") : CLOUD;
      id = 0;
      for (let i = 0; i < 16; i++) { const x = ((noise(i) * 9 + t * (0.08 + noise(i + 5) * 0.1)) % 9) - 4.5, z = 4.6 + noise(i + 9) * 2.6, y = -0.35 + noise(i + 3) * 0.35; [[-0.4, 0, 0.36], [0, 0.12, 0.5], [0.45, 0, 0.38]].forEach(([dx, dy, r]) => put(SMALL, mist, M.of(M.move(x + dx, y + dy, z), M.size(r * 1.3, r * 0.75, r)))); }
      id = 13;                                     // うかんでいる具
      for (let i = 0; i < 6; i++) { const q = i % 2 ? 1 : -1; things[["naruto", "egg", "pork"][i % 3]](M.of(M.move(q * (1.5 + noise(i) * 1.1), 0.9 + i * 0.32 + Math.sin(t + i) * 0.1, 5.4), M.ry(t * 0.6 + i), M.size(0.24))); }
      id = 1; put(PLANE, DESK, M.of(M.move(0, 0, 0), M.size(3.2, 1, 2.5)), 0.75);
      id = 0; put(BOX, DARKWOOD, M.of(M.move(0, -0.09, 2.5), M.size(3.2, 0.085, 0.02)));
      id = 9;                                      // 女神が出てくる丼
      const b = M.of(M.move(0, 0.06, 3.42), M.size(0.88, 0.8, 0.84));
      put(DISH, RIMW, b); put(BAND, RED, M.of(b, M.move(0, 0.16, 0), M.size(0.985, 0.03, 0.985))); put(BAND, BLUE, M.of(b, M.move(0, -0.02, 0), M.size(0.93, 0.05, 0.93)));
      put(DISC, BROTH, M.of(b, M.move(0, 0.19, 0), M.rx(Math.PI / 2), M.size(0.94, 0.94, 0.01)), 0.7);
      for (let i = 0; i < 12; i++) { const k = (t * 0.4 + i / 12) % 1, a = i * 2.4; dot([Math.cos(a) * 0.7, 0.3 + k * 1.2, 3.42 + Math.sin(a) * 0.5], 0.08 + k * 0.14, 0xffffffff, 0.4 * (1 - k)); }
    }

    // ===== 投げてくる具 =====
    const SWIRL = picture(24, 24, b => { b(0, 0, 24, 24, "#fffdf6"); for (let a = 0; a < 11; a += 0.06) b(12 + Math.cos(a) * a * 0.72, 12 + Math.sin(a) * a * 0.72, 2, 2, "#ec5f88"); });
    const MEAT = picture(24, 24, (b, g) => { b(0, 0, 24, 24, "#7c4228"); [["#b9714f", 11], ["#f0cfae", 9], ["#c98562", 7], ["#f0cfae", 4.5], ["#b9714f", 3]].forEach(([c, r]) => { for (let y = -12; y < 12; y++) { const w = Math.sqrt(Math.max(0, r * r - y * y)); if (w) b(12 - w, 12 + y, w * 2, 1, c); } }); });
    const IC = picture(32, 20, (b, g) => { b(0, 0, 32, 20, "#2b2f36"); b(0, 0, 32, 1, "#6b727d"); b(2, 8, 3, 4, "#111317"); g.font = '16px "Dot"'; [0, 1, 2, 3, 4].forEach(i => b(9 + i * 4, 7, 3, 2, "#aab2bb")); [0, 1, 2].forEach(i => b(9 + i * 5, 11, 4, 2, "#7d848a")); });
    const RIMW = paint("#fffef8"), PORKRIM = paint("#7c4228"), YOLK = paint("#f6931e"), EGGW = paint("#fffaf0"), LEG = paint("#d5dade"), CHILI = paint("#e8281c"), STEM = paint("#5da03a"), SOUPC = paint("#dcb476"), BOWLB = paint("#b52c23");
    const things = {                                // 具の形
      naruto: m => put(DISC, SWIRL, M.of(m, M.size(1, 1, 0.22))),
      pork: m => put(DISC, MEAT, M.of(m, M.size(1.05, 1.05, 0.2))),
      egg: m => { put(SPHERE, EGGW, M.of(m, M.size(1, 0.8, 0.62))); put(SMALL, YOLK, M.of(m, M.move(0.05, 0, -0.42), M.size(0.58, 0.5, 0.32))); },
      chip: m => { put(BOX, IC, M.of(m, M.size(1.15, 0.62, 0.24))); [-0.8, -0.4, 0, 0.4, 0.8].forEach(x => [-1, 1].forEach(q => put(BOX, LEG, M.of(m, M.move(x, q * 0.78, 0.1), M.size(0.08, 0.2, 0.06))))); },
      bowl: m => { put(DISH, RIMW, m); put(BAND, BOWLB, M.of(m, M.move(0, 0.06, 0), M.size(0.97, 0.05, 0.97))); put(DISC, SOUPC, M.of(m, M.move(0, 0.12, 0), M.rx(Math.PI / 2), M.size(0.93, 0.93, 0.02))); },
      chili: m => { const p = [[-0.9, 0.35, 0], [-0.35, 0.1, 0], [0.3, 0, 0], [1.1, 0.35, 0]].map(v => M.at(m, v)), r = [0.34, 0.36, 0.26, 0.04].map(v => v * Math.hypot(m[0], m[4], m[8])); for (let i = 0; i < 3; i++) { tube(p[i], p[i + 1], r[i], r[i + 1], CHILI); if (i) blob(p[i], r[i], CHILI); } blob(p[0], r[0], STEM); tube(p[0], M.at(m, [-1.35, 0.75, 0]), r[0] * 0.3, r[0] * 0.2, STEM); },
    };
    const KINDS = ["naruto", "pork", "egg", "chip"];

    // ===== 勝負の状態 =====
    let state = "in", t = 0, slow = 1, my = 100, foe = P.hp, live = true, raf = 0, last = performance.now(), shake = 0, white = 0, row = 0, wait = 0.5, phase = "idle", phaseT = 0, throwSide = "R", chiliSeen = false, dizzyHits = 0, swing = null, swingAt = -9, targetX = 0, lunge = 0;
    const items = [], bits = [], splats = [];
    const report = () => hud(my / 100, foe / P.hp);
    const burst = (p, color, n = 14, v = 1.6) => { for (let i = 0; i < n; i++) bits.push({ p: [...p], v: [(Math.random() - 0.5) * v * 2, Math.random() * v * 1.4, (Math.random() - 0.5) * v * 2], t: 0.5 + Math.random() * 0.4, c: color, s: 0.03 + Math.random() * 0.04 }); };
    const go = (name, sec) => { phase = name; phaseT = sec; };

    function aim() {                               // 飛んでくる先：画面の押しやすい範囲
      const z = 0.62, sx = W * (0.5 + (Math.random() - 0.5) * (tall ? 0.62 : 0.5)), sy = H * (tall ? 0.36 + Math.random() * 0.34 : 0.34 + Math.random() * 0.34);
      return [cam.x + (sx - W / 2) * z / F, 1 - (sy - HY) * z / F, z];
    }
    function launch(from, kind, more = {}) {
      const to = aim(), fly = P.fly * (0.92 + Math.random() * 0.2);
      items.push({ kind, r: kind === "bowl" ? 0.21 : kind === "chili" ? 0.15 : 0.16, from: [...from], to, k: 0, fly, arc: 0.25 + Math.random() * 0.3, bend: Math.random() < P.bend ? (Math.random() < 0.5 ? -1 : 1) * 0.42 : 0, spin: Math.random() * 6, vs: 3 + Math.random() * 4, dir: 1, ...more });
      sound.wood();
    }
    const place = o => { const k = o.k; return [mix(o.from[0], o.to[0], k) + Math.sin(k * Math.PI) * o.bend, mix(o.from[1], o.to[1], k) + Math.sin(k * Math.PI) * o.arc, mix(o.from[2], o.to[2], k)]; };

    function strike(o) {                           // 打ち返す
      const p = place(o), good = p[2] < 1.15;
      if (o.kind === "chili") { burst(p, 0xff2a3cff, 26, 2.2); items.splice(items.indexOf(o), 1); pop("からい！"); return ouch(12, "#e8281c"); }
      if (o.hits > 1) {                            // 大盛り：何回か打って押し返す
        o.hits--; o.from = p; o.to = aim(); o.from[2] = Math.min(2.5, p[2] + 1.15); o.k = 0; o.fly = 0.72; o.bend = 0; o.arc = 0.12; pop(`あと${o.hits}回！`); burst(p, 0xffa8e6ff, 14, 1.6); shake = 0.12; return sound.bowl();
      }
      o.dir = -1; o.from = p; o.to = [man.x, 1.35, man.z - 0.35]; o.k = 0; o.fly = good ? 0.28 : 0.4; o.arc = 0.12; o.bend = 0; o.good = good; o.vs = 16;
      burst(p, 0xffa8e6ff, good ? 16 : 7, 1.4);
      if (good) { pop("会心！"); if (!calm) slowFor = 0.09; }
      sound.bowl();
    }
    let slowFor = 0;
    function ouch(n, color) {                      // 自分に当たった
      my = Math.max(0, my - n); row = 0; shake = 0.35; report(); sound.blind();
      for (let i = 0; i < 9; i++) splats.push({ x: W * (0.15 + Math.random() * 0.7), y: H * (0.2 + Math.random() * 0.55), r: W * (0.02 + Math.random() * (tall ? 0.07 : 0.035)), t: 1, c: pack(...hex(color)) });
      if (!my) finish(false);
    }
    function hitMan(o) {
      foe = Math.max(0, foe - (o.big ? 28 : o.good ? 13 : 8) * (o.kind === "bowl" && !o.big ? 1.4 : 1)); row++; report();
      burst(o.to, 0xff7fd8ff, 20, 1.8); sound.wood(); hold = null; mood = "hurt"; go("hurt", 0.5); white = 0.08;
      if (!foe) return finish(true);
      if (holy && !fury && foe <= P.hp / 2) {      // 半分をきると、目を開いて本気になる
        fury = true; row = 0; items.length = 0; rain = []; turn = 2; my = Math.min(100, my + 15); report(); mood = "throw"; go("wrath", 1.6); pop("本気です！"); sound.call(); shake = 0.3; return;
      }
      if (row >= 4) { row = 0; dizzyHits = 0; items.length = 0; rain = []; mood = "dizzy"; go("dizzy", 2.7); pop("今だ、連打！"); }
    }
    function finish(won) {
      if (state === "end") return;
      state = "end"; t = 0; items.length = 0; hold = null; rain = []; mood = won && !holy ? "dizzy" : "win"; go(won ? "down" : "win", 99); slowFor = won && !calm ? 0.7 : 0;
      end(won);
    }

    // ===== 1コマ =====
    let rain = [], turn = 0;                       // rain：これから降らせる具の時刻、turn：何回投げたか
    const POSE = {
      call: () => ({ L: [-0.6, 1.85 + Math.sin(t * 9) * 0.05, -0.1], R: [0.6, 1.85 + Math.cos(t * 9) * 0.05, -0.1], lean: -0.08, nod: -0.12 }),   // 両手を上げて、具の雨をよぶ
      lift: () => ({ L: [-0.42, 1.55, -0.45], R: [0.12, 1.6, -0.45], lean: -0.12 }),                                                            // 大盛りの丼を持ち上げる
      wrath: () => ({ L: [-0.8, 1.2 + Math.sin(t * 20) * 0.02, -0.1], R: [0.8, 1.2 + Math.cos(t * 20) * 0.02, -0.1], lean: -0.1, y: 0.18 }),
      pray: () => ({ L: [-0.06, 0.98, -0.5], R: [0.06, 0.98, -0.5], lean: 0.12 + Math.sin(t * 1.6) * 0.03, nod: 0.12 }),                        // 負けたら手を合わせて「ごちそうさま」
      idle: () => ({ L: [-0.36, 0.66 + Math.sin(t * 6) * 0.05, -0.52], R: [0.36, 0.66 + Math.cos(t * 6) * 0.05, -0.52], lean: 0.08, twist: Math.sin(t * 3) * 0.08 }),
      wind: () => throwSide === "R" ? { L: [-0.3, 0.95, -0.7], R: [0.82, 1.4, 0.3], lean: -0.14, twist: -0.55 } : { R: [0.3, 0.95, -0.7], L: [-0.82, 1.4, 0.3], lean: -0.14, twist: 0.55 },
      throw: () => throwSide === "R" ? { L: [-0.6, 0.4, 0.1], R: [0, 0.8, -1], lean: 0.32, twist: 0.45 } : { R: [0.6, 0.4, 0.1], L: [0, 0.8, -1], lean: 0.32, twist: -0.45 },
      hurt: () => ({ L: [-0.85, 1.0, -0.1], R: [0.85, 1.0, -0.1], lean: -0.34, twist: 0.1, nod: -0.35 }),
      dizzy: () => ({ L: [-0.5, 0.15, -0.3], R: [0.5, 0.15, -0.3], lean: 0.16 + Math.sin(t * 4) * 0.06, twist: Math.sin(t * 3) * 0.2, tilt: Math.cos(t * 4) * 0.1, nod: 0.1 }),
      down: () => t < 0.4 ? { L: [-0.85, 1.1, 0], R: [0.85, 1.1, 0], lean: -0.4, twist: 0.1, nod: -0.4 } : { L: [-0.62, 1.55, -0.12], R: [0.66, 1.45, -0.1], lean: 1.16, twist: 0.12, y: -0.12, nod: -0.85, tilt: 0 },
      win: () => ({ L: [-0.62, 1.75 + Math.sin(t * 8) * 0.08, -0.05], R: [0.62, 1.75 + Math.sin(t * 8) * 0.08, -0.05], lean: 0, twist: Math.sin(t * 3) * 0.15, y: Math.abs(Math.sin(t * 6)) * 0.08 }),
    };
    function think(dt) {                           // 店員さんの動き
      phaseT -= dt;
      const p = { lean: 0, twist: 0, tilt: 0, nod: 0, y: 0, ...POSE[holy && phase === "down" ? "pray" : phase]() }, q = 1 - Math.exp(-dt * (phase === "throw" ? 22 : phase === "down" ? 5 : 11));
      ["lean", "twist", "tilt", "nod", "y"].forEach(k => { man[k] = mix(man[k], p[k], q); });
      ["L", "R"].forEach(k => { man[k] = man[k].map((v, i) => mix(v, p[k][i], q)); });
      if (holy) { const up = state === "in" && !calm ? clamp((t - 0.5) / 1.5, 0, 1) : 1; rise = -2.6 * (1 - up) ** 2; }
      if (state === "go" && phase !== "dizzy" && phase !== "hurt") targetX = Math.sin(t * (0.9 + Math.min(2, lv) * 0.35)) * Math.min(0.42, side * 0.4) * (holy ? 0.6 : 1); else if (state === "end") targetX = 0;
      man.x = mix(man.x, targetX, 1 - Math.exp(-dt * 4));
      if (state !== "go") return;
      if (rain.length && t >= rain[0]) {           // 具の雨：左右に散らして、順番に落とす
        rain.shift(); const q = rain.length % 2 ? 1 : -1, to = aim(); to[0] = cam.x + q * (0.03 + Math.random() * W * 0.26 * 0.62 / F);
        launch([q * (0.3 + Math.random() * 0.5), 3, 3], Math.random() < 0.12 ? "chili" : KINDS[Math.floor(Math.random() * KINDS.length)], { to, fly: P.fly * 1.12, bend: 0, arc: 0 });
      }
      if (phase === "idle") {
        mood = "normal"; wait -= dt;
        if (wait <= 0 && holy && ++turn % 4 === 3) {
          mood = "throw";
          if (turn % 8 === 3) { const n = fury ? 7 : 5, gap = fury ? 0.42 : 0.5; rain = Array.from({ length: n }, (_, i) => t + 0.5 + i * gap); go("call", 0.7 + n * gap); pop("具の雨！"); }
          else { hold = { kind: "bowl", hand: "R", r: 0.42, big: true }; go("lift", 0.9); pop("大盛り！"); if (turn < 9) { tip("大盛りは、3回打って返す！"); setTimeout(() => live && state === "go" && tip(""), 2600); } }
        } else if (wait <= 0) {
          const kind = Math.random() < P.chili ? "chili" : lv && Math.random() < 0.18 ? "bowl" : KINDS[Math.floor(Math.random() * KINDS.length)];
          throwSide = Math.random() < 0.5 ? "L" : "R"; hold = { kind, hand: throwSide, r: kind === "bowl" ? 0.2 : 0.15 }; mood = "throw"; go("wind", 0.38 - Math.min(2, lv) * 0.05);
          if (kind === "chili" && !chiliSeen) { chiliSeen = true; tip("赤い唐辛子は、打たずに見送る！"); setTimeout(() => live && state === "go" && tip(""), 2200); }
        }
      } else if (phase === "lift" && phaseT <= 0) {
        hold = null; go("throw", 0.3); launch(handAt, "bowl", { r: 0.36, big: true, hits: 3, fly: 1.3, bend: 0, arc: 0.2, vs: 2 });
      } else if (phase === "wind" && phaseT <= 0) {
        go("throw", 0.24); const h = hold; hold = null;
        launch(handAt, h.kind);
        if (h.kind !== "chili" && Math.random() < P.pair) launch(add(handAt, [0, 0.1, 0]), KINDS[Math.floor(Math.random() * 4)]);
      } else if (phaseT <= 0) { go("idle", 9); wait = P.gap * (0.7 + Math.random() * 0.6) * (foe / P.hp < 0.35 ? 0.8 : 1); }
    }
    function step(dt) {
      t += dt;
      think(dt);
      for (const o of [...items]) {
        o.k += dt / o.fly; o.spin += dt * o.vs;
        if (o.k < 1) continue;
        if (o.dir < 0) {
          if (phase !== "dizzy" && !o.good && !o.big && Math.random() < P.back) { o.dir = 1; o.from = place({ ...o, k: 1 }); o.to = aim(); o.k = 0; o.fly = P.fly * 0.75; o.arc = 0.2; go("throw", 0.25); mood = "throw"; pop("打ち返し！"); sound.wood(); continue; }
          items.splice(items.indexOf(o), 1); hitMan(o); if (state === "end") return;
        } else if (o.kind === "chili") { if (o.k > 1.25) items.splice(items.indexOf(o), 1); }
        else { items.splice(items.indexOf(o), 1); ouch(P.hurt * (o.big ? 2 : o.kind === "bowl" ? 1.3 : 1), { pork: "#b9714f", egg: "#f6931e", chip: "#4a505a", bowl: "#dcb476", naruto: "#ec5f88" }[o.kind]); if (state === "end") return; }
      }
      for (const b of [...bits]) { b.t -= dt; b.v[1] -= 5 * dt; b.p = add(b.p, mul(b.v, dt)); if (b.p[1] < 0.02 && b.p[2] < 2.5) { b.p[1] = 0.02; b.v[1] *= -0.4; } if (b.t <= 0) bits.splice(bits.indexOf(b), 1); }
      splats.forEach(s => { s.t -= dt * 0.9; s.y += dt * 9; }); while (splats[0]?.t <= 0) splats.shift();
      shake = Math.max(0, shake - dt); white = Math.max(0, white - dt); lunge = Math.max(0, lunge - dt * 4);
      // カメラ：店に顔を出す → 構える → 目を回したら乗り出す → 決着で回りこむ
      const c = { x: Math.sin(t * 1.1) * 0.07 + man.x * 0.25, y: 1 + Math.sin(t * 2.2) * 0.012, z: 0, yaw: 0, pitch: 0, roll: 0 };
      if (state === "in" && from && !calm) {         // ふだんの席から、そのまま前のめりになって始まる
        const k = clamp(t / 1.6, 0, 1), e = k * k * (3 - 2 * k);
        F = mix(from.F, F1, e); HY = mix(from.HY, HY1, e); CX = mix(from.CX, CX1, e);
        Object.assign(cam, { x: mix(from.x, c.x, e), y: mix(from.y, c.y, e), z: -Math.sin(e * Math.PI) * 0.35, yaw: 0, pitch: 0, roll: 0 });
      } else if (state === "in" && holy && !calm) {   // 雲の下から見上げて、ゆっくり目の高さへ
        const k = clamp(t / 2.4, 0, 1), e = k * k * (3 - 2 * k); Object.assign(cam, { x: 0, y: mix(0.35, 1, e), z: mix(-0.9, 0, e), yaw: 0, roll: 0, pitch: mix(0.16, 0, e) });
      } else if (state === "in") { const k = clamp(t / 1.5, 0, 1), e = 1 - (1 - k) ** 3; Object.assign(cam, { x: (1 - e) * -0.9, y: 1 + (1 - e) * 0.25, z: -1.9 * (1 - e), yaw: (1 - e) * 0.32, roll: 0, pitch: 0 }); if (calm) Object.assign(cam, c); }
      else {
        if (phase === "dizzy" && !calm) Object.assign(c, { z: 1.02 + lunge * 0.12, y: 1.18, x: man.x });
        if (phase === "down" && holy && !calm) Object.assign(c, { x: 0, y: 1.1, z: 0.45, pitch: tall ? -0.1 : -0.06 });
        else if (phase === "down" && !calm) Object.assign(c, { x: tall ? -0.42 : -0.7, yaw: tall ? 0.18 : 0.3, z: tall ? -0.2 : 0.1, y: 1.12, pitch: tall ? -0.16 : -0.1 });
        if (phase === "win" && state === "end" && !calm) Object.assign(c, { y: 0.45, pitch: 0.13, roll: 0.07, z: -0.1 });
        const q = 1 - Math.exp(-dt * 5); for (const k in c) cam[k] = mix(cam[k], c[k], q);
      }
    }
    // おたま。ふだんは右下で構えて、押した所へふる
    let ladle = [0.3, -0.36, 0.95];
    function drawLadle() {
      const k = clamp((performance.now() - swingAt) / 240, 0, 1), restX = tall ? 0.24 : 0.62, rest = [restX, -0.42 + Math.sin(t * 3) * 0.01, 1], inv = p => { const y = M.at(M.of(M.move(cam.x, cam.y, cam.z), M.ry(cam.yaw), M.rx(-cam.pitch), M.rz(-cam.roll)), p); return y; };
      let tip = rest, tail = [restX + 0.16, -0.95, 0.62];
      if (swing && k < 1) { const e = k < 0.35 ? k / 0.35 : 1 - (k - 0.35) / 0.65; tip = rest.map((v, i) => mix(v, swing[i], e)); tail = [mix(tail[0], swing[0] * 0.4 + 0.24, e), mix(tail[1], swing[1] - 0.5, e), 0.55]; }
      ladle = tip; id = 8;
      const a = inv(tip), b = inv(tail), d = unit(sub(a, b));
      tube(b, a, 0.02, 0.014, STEEL); blob(inv([tail[0], tail[1], tail[2]]), 0.07, SKIN);
      put(CUP, STEEL, M.of(M.move(...add(a, mul(d, 0.05))), M.ry(cam.yaw), M.rx(-0.9), M.size(0.1, 0.085, 0.1)));
    }
    const edge = [];
    function outline() {
      // ふちどり：手前のものと奥のものの境目を暗くする
      for (let y = 0; y < H - 1; y++) for (let x = 0, i = y * W; x < W - 1; x++, i++) {
        const a = who[i];
        for (const j of [i + 1, i + W]) { const b = who[j]; if (a !== b && (a > 1 || b > 1)) { const n = deep[i] > deep[j] ? i : j; if (who[n] > 1) { const c = out[n]; edge.push(n, (255 << 24 | ((c >> 16 & 255) * 0.36 | 0) << 16 | ((c >> 8 & 255) * 0.3 | 0) << 8 | ((c & 255) * 0.36 | 0)) >>> 0); } } }
      }
      for (let i = 0; i < edge.length; i += 2) out[edge[i]] = edge[i + 1];
      edge.length = 0;
    }
    function render() {
      out.fill(0xff0c1a2b); deep.fill(0); who.fill(0);
      if (shake > 0 && !calm) { cam.x += (Math.random() - 0.5) * shake * 0.16; cam.y += (Math.random() - 0.5) * shake * 0.12; }
      look(); if (holy) { heaven(t); goddess(); } else { room(t); staff(); }
      if (phase === "dizzy" || (phase === "down" && !holy)) { const h = phase === "down" ? add(M.at(root(), [0, 1.5, 0]), [0, 0.45, 0]) : M.at(root(), [0, 1.95, 0]); for (let i = 0; i < 5; i++) { const a = t * 5 + i * 1.257; blob([h[0] + Math.cos(a) * 0.42, h[1] + Math.sin(a * 2) * 0.03, h[2] + Math.sin(a) * 0.42], 0.05, YOLK); } }
      for (const o of items) {
        const p = place(o), n = 5 + items.indexOf(o) % 3; id = n;
        things[o.kind](M.of(M.move(...p), M.rz(o.spin * 0.6), M.ry(o.kind === "bowl" ? 0 : Math.sin(o.spin) * 0.7), M.rx(o.kind === "bowl" ? 0.5 : Math.cos(o.spin * 0.8) * 0.4), M.size(o.r)));
        if (p[2] < 2.45 && p[2] > 0.3) shade(p[0], 0.004, p[2], o.r * 0.9, 0.2);
        if (o.kind === "chili" && Math.floor(t * 10) % 2) for (let i = 0; i < 5; i++) dot(add(p, [Math.sin(i * 2 + t * 9) * 0.2, Math.cos(i * 3 + t * 9) * 0.2, 0.05]), 0.035, 0xff3ca0ff);
        if (o.dir < 0) for (let i = 1; i < 6; i++) dot(place({ ...o, k: Math.max(0, o.k - i * 0.07) }), 0.09 - i * 0.012, 0xffd8f4ff);
      }
      if (state !== "end") drawLadle();
      bits.forEach(b => dot(b.p, b.s, b.c));
      outline();
      for (const s of splats) for (let y = -s.r; y <= s.r; y++) { const w = Math.sqrt(Math.max(0, s.r * s.r - y * y)), Y = Math.round(s.y + y); if (Y >= 0 && Y < H) for (let x = Math.max(0, Math.round(s.x - w)); x < Math.min(W, s.x + w); x++) if (BAYER[(Y & 3) * 4 + (x & 3)] + 0.5 < s.t * 1.5) out[Y * W + x] = s.c; }
      if (white > 0 && !calm) for (let i = 0; i < out.length; i++) if (who[i] === 3 && (i + (i / W | 0)) % 2) out[i] = 0xffe6f6ff;
      if (holy && state === "in" && t < 1) { const k = 1 - t; for (let i = 0; i < out.length; i++) if (BAYER[((i / W | 0) & 3) * 4 + (i % W & 3)] + 0.5 < k) out[i] = 0xffd8f4ff; }   // 光の中から現れる
      if (from?.cover && state === "in" && t < 0.45) { const k = 1 - t / 0.45; for (let i = 0; i < out.length; i++) if (BAYER[((i / W | 0) & 3) * 4 + (i % W & 3)] + 0.5 < k) out[i] = from.cover[i]; }   // 前の画面から、点々でとけるように変わる
      ctx.putImageData(img, 0, 0);
    }
    function loop(now) {
      if (!live) return;
      raf = requestAnimationFrame(loop);
      const real = Math.min(0.05, (now - last) / 1000); last = now;
      if (slowFor > 0) { slowFor -= real; slow = 0.22; } else slow = 1;
      step(real * slow); render();
    }
    // ----- ふだんの店員さん：背景なしで、店員さんだけを描く -----
    if (still) {
      const keep = [new Uint32Array(W * H), new Float32Array(W * H), new Uint8Array(W * H)];   // 視点が同じ間は、厨房の絵を使い回す
      let kept = "";
      return {
      man,
      draw(pose, view, dt, time, eye) {            // view：{ F, HY, CX }（元の画面のどこに立たせるか）、eye：視点のずれ（なければ、店員さんだけを描く）
        const alone = !eye; eye = eye || { x: 0, y: 0 };
        ({ F } = view); CX = view.CX + eye.x * F / 2.5; HY = view.HY - eye.y * F / 2.5;                 // のれんの面（z = 2.5）は動かさず、奥と手前だけがずれる
        Object.assign(cam, { x: eye.x, y: 1.05 + eye.y, z: 0 }); look();
        const key = [F, CX, HY].map(v => v.toFixed(2)).join();
        if (alone) { out.fill(0); deep.fill(0); who.fill(0); }
        else if (kept !== key) {
          kept = key; out.fill(0xff0c1a2b); deep.fill(0); who.fill(0);
          kitchen(side, still.shelf); id = 0;
          [-1, 1].forEach(q => put(BOX, WOOD, M.of(M.move(q * (side + 0.1), 1, 2.62), M.size(0.1, 2.6, 0.12)), q < 0 ? 0.5 : 0.3));   // 窓の厚み
          put(BOX, paint2("#8d5533"), M.of(M.move(0, -0.05, 2.57), M.size(side + 0.2, 0.05, 0.07)), 0.75);
          keep[0].set(out); keep[1].set(deep); keep[2].set(who);
        } else { out.set(keep[0]); deep.set(keep[1]); who.set(keep[2]); }
        if (!alone) steam(time, side);
        if (pose) {
          mood = pose.mood; man.x = pose.x;
          const p = { lean: 0, twist: 0, tilt: 0, nod: 0, look: 0, y: 0, ...pose }, q = dt ? 1 - Math.exp(-dt * (pose.quick || 10)) : 1;
          ["lean", "twist", "tilt", "nod", "look", "y"].forEach(k => { man[k] = mix(man[k], p[k], q); });
          ["L", "R"].forEach(k => { man[k] = man[k].map((v, i) => mix(v, p[k][i], q)); });
          staff();
        }
        outline();
        ctx.putImageData(img, 0, 0);
      },
      jolt(n) { man.nod += n; man.lean -= n * 0.4; },
      };
    }
    const F1 = F, HY1 = HY, CX1 = CX;              // 勝負の画面での視野
    if (from) { Object.assign(man, from.man); F = from.F; HY = from.HY; CX = from.CX; }
    report(); step(0); render(); raf = requestAnimationFrame(n => { last = n; loop(n); });

    function swingTo(x, y) { swing = [(x - W / 2) / F * 0.95, -(y - HY) / F * 0.95, 0.95]; swingAt = performance.now(); }
    function tap(x, y) {                           // x, y はドットの座標
      if (state !== "go") return;
      const n = performance.now();
      if (phase === "dizzy") {
        if (n - swingAt < 70) return;
        const h = toScreen(M.at(root(), [0, 1.6, -0.2])) || [W / 2, HY]; swingTo(h[0] + (Math.random() - 0.5) * 14, h[1]); lunge = 1;
        if (dizzyHits++ < 14) { foe = Math.max(0, foe - 1.8); report(); burst(M.at(root(), [0, 1.7, -0.3]), 0xff7fd8ff, 5, 1.2); sound.wood(); man.nod = 0.5; man.y = -0.09; if (!foe) finish(true); }
        return;
      }
      if (n - swingAt < 190) return;               // 連打しても、当たりやすくはならない
      swingTo(x, y);
      let best = null, near = 1e9;
      for (const o of items) { if (o.dir < 0) continue; const s = toScreen(place(o)); if (!s || s[2] > 2.05) continue; const d = Math.hypot(s[0] - x, s[1] - y), r = Math.max(tall ? 17 : 15, o.r * F / s[2] * 1.35); if (d < r && s[2] < near && !(o.kind === "chili" && d > r * 0.7)) { near = s[2]; best = o; } }
      if (best) strike(best); else sound.swing();
    }
    return {
      tap,
      key() {                                      // キーボード：いちばん近い具を打つ
        if (phase === "dizzy") return tap(W / 2, HY);
        const o = items.filter(o => o.dir > 0).sort((a, b) => place(a)[2] - place(b)[2])[0], s = o && toScreen(place(o));
        s ? tap(s[0], s[1]) : tap(W / 2, H * 0.5);
      },
      begin() { state = "go"; F = F1; HY = HY1; CX = CX1; t = 0; wait = 0.3; go("idle", 9); },
      stop() { live = false; cancelAnimationFrame(raf); },
      peek: () => ({ my, foe, phase, state, items: items.filter(o => o.dir > 0).map(o => ({ kind: o.kind, k: o.k, s: toScreen(place(o)) })) }),
    };
  };
})();
