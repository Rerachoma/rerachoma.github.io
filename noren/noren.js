// ===== のれんの版 =====
// 木札を押す → すだれが上がる → 丼が出てくる → すだれが下りる → 丼から海苔（記事）が立ち上がる。
// 文章は content.js、作品の記事は works/ のページをそのまま読みこむ。
(() => {
  // ----- 木札（増やすときは1行足す）。soup はスープの色、top は具 -----
  const MENU = [
    { id: "works",   name: "作品",     soup: "#dcb476", top: ["chip", "egg", "resistor"], html: () => list("作品") },
    { id: "others",  name: "その他",   soup: "#c98a45", top: ["naruto", "egg", "pork"],   html: () => list("その他") },
    { id: "log",     name: "製作記録", soup: "#a8642f", top: ["egg", "resistor", "pork"], html: log },
    { id: "about",   name: "自己紹介", soup: "#e2c98c", top: ["pork", "naruto", "egg"],   html: about },
    { id: "contact", name: "連絡先",   soup: "#c4482a", top: ["led", "naruto", "egg"],   html: contact },
  ];

  const $ = id => document.getElementById(id);
  const back = $("back"), front = $("front"), paper = $("paper"), nav = $("fuda"), serve = $("serve"), sheet = $("sheet"), body = $("body"), say = $("say"), tap = $("tap"), call = $("call"), staffHit = $("staff"), ring = $("fight");
  const B = back.getContext("2d"), F = front.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const local = window.NOREN_LOCAL || {};         // お試し用の1ファイル版だけで使う

  // ===== 記事の中身 =====
  function list(dir) {
    const id = dir === "作品" ? "works" : "others";
    return FILES[dir].map(f => `<a class="nori item" href="#${id}/${f.name.replace(".pdf", "")}">
      <img src="${pic(f.img)}" alt=""><h2>${esc(f.title)}</h2><p>${esc(f.text)}</p><span class="go">読む</span></a>`).join("");
  }
  function pic(path) { return local[path.split("?")[0]] || path; }
  function log() {
    const n = WIP.steps.filter(s => s.done).length, p = Math.round(n / WIP.steps.length * 100);
    return `<div class="nori"><section><h2>製作中：${esc(WIP.title)} ${p}%</h2><div class="gauge"><span style="width:${p}%"></span></div>
      <ul class="steps">${WIP.steps.map(s => s.done ? `<li class="ok"><b>済</b> ${esc(s.name)}</li>` : `<li>・ ${esc(s.name)}</li>`).join("")}</ul><p>${esc(WIP.text)}</p></section>
      <section><h2>製作記録</h2><dl>${LOG.map(([d, t, x]) => `<dt><span class="date">${d}</span><br>${esc(t)}</dt><dd>${esc(x)}</dd>`).join("")}</dl></section></div>`;
  }
  function about() {
    return `<div class="nori"><section><h2>自己紹介</h2>${ABOUT.filter(s => s).map(s => `<p>${s}</p>`).join("")}</section>
      <section><h2>使える道具</h2><p>${SKILLS.map(esc).join("<br>")}</p></section>
      <section class="dim"><p>このサイトの制作と文章の作成には、AI（Claude）を使っています。作品の設計・製作と謎解きは、自分で行っています。</p><p>&copy; 2026 れらっちょま</p></section></div>`;
  }
  function contact() {
    return `<div class="nori"><h2>連絡先</h2><ul class="links">${CONTACT.map(([n, u]) => `<li><a href="${u}">${n}<br><span class="dim">${u.replace("https://", "")}</span></a></li>`).join("")}</ul></div>`;
  }
  // works/ のページから本文だけを取り出す。取れないとき（ファイルを直接開いたときなど）は、そのページへ移る
  async function article(name) {
    const file = [...FILES["作品"], ...FILES["その他"]].find(f => f.name === name + ".pdf");
    if (!file) return null;
    try {
      const text = local[file.url] || await get(file.url);
      const page = new DOMParser().parseFromString(text, "text/html");
      // works/ から見た場所（../images/ など）を、このページから見た場所に直す
      return `<div class="nori">${page.querySelector("main").innerHTML.replace(/(src|href|poster)="\.\.\//g, '$1="')}</div>`;
    } catch { location.href = file.url; return null; }
  }
  async function get(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url);
    return r.text();
  }
  // 謎解きの答え合わせと波形のグラフは、今のサイトの script.js をそのまま使う
  async function liven() {
    if (!body.querySelector(".quiz, svg.wave")) return;
    new Function(local["script.js"] || await get("script.js"))();
  }

  // ===== 画面の大きさから、置き場所を決める =====
  let u, W, H, tall, L, R, top0, desk, cx, home, big, rim, bowls = {};
  const px = n => n * u + "px";
  function layout() {
    const w = innerWidth, h = innerHeight;
    tall = h > w;
    u = Math.max(1.5, Math.floor((tall ? Math.min(w / 180, h / 290) : Math.min(w / 400, h / 225)) * 2) / 2);
    W = Math.ceil(w / u); H = Math.ceil(h / u);
    document.documentElement.style.setProperty("--u", u + "px");
    [back, front].forEach(c => { c.width = W; c.height = H; c.style.width = px(W); c.style.height = px(H); });
    const rack = tall ? 36 : 112;                 // 木札の壁の幅
    L = tall ? 5 : Math.round(Math.max(22, (W - rack) * 0.09));
    R = W - rack;
    top0 = tall ? 12 : 14;                        // 開口部の上
    desk = Math.round(H * (tall ? 0.6 : 0.69));   // 机の奥の線
    cx = Math.round((L + R) / 2);
    home = tall ? Math.round(W / 2) : cx;          // 出てきた丼の中心（スマホでは画面いっぱいに出す）
    big = Math.round(tall ? W * 0.95 : Math.min((R - L) * 0.86, 250)) & ~1;
    rim = H - Math.round(big * (tall ? 0.36 : 0.27));
    bowls = {};
    scene = null;

    document.body.classList.toggle("tall", tall);
    const across = tall ? 26 : 17, gap = tall ? 5 : 4, n = MENU.length;
    const long = tall ? Math.min(52, Math.floor((H - 24) / n) - gap) : 58;
    nav.style.flexDirection = tall ? "column" : "row";
    nav.style.gap = px(gap);
    nav.style.left = px(R + Math.round((rack - (tall ? across : across * n + gap * (n - 1))) / 2) + (tall ? 0 : 1));
    nav.style.top = px(tall ? Math.round((H - (long + gap) * n + gap) / 2) : 34);
    nav.querySelectorAll("button").forEach(b => { b.style.width = px(across); b.style.height = px(long); });

    paper.style.width = tall ? px(R - L - 16) : Math.min(380, (R - L - 60) * u) + "px";
    paper.style.left = (cx * u - parseFloat(paper.style.width) / 2) + "px";
    paper.style.top = px(desk + (tall ? 34 : 14));

    const [bx, by] = callAt(), put = (e, x, y, w, h) => { e.style.left = px(x); e.style.top = px(y); e.style.width = px(w); e.style.height = px(h); };
    put(call, bx, by, 26, 21);
    put(staffHit, L, top0, R - L, desk - top0);
    put(tap, R + 14, desk - 64, 38, 88);
    tap.hidden = tall;
    say.style.left = px(cx + (tall ? 0 : 34));
    say.style.top = px(tall ? shape().neck + shape().v * 0.1 : top0 + 38);

    const sw = tall ? W * u - 16 : Math.min((big - 14) * u, 960);
    serve.style.width = sw + "px";
    serve.style.left = (tall ? 8 : cx * u - sw / 2) + "px";
    serve.style.top = px(tall ? 4 : 5);
    serve.style.height = px(rim + 3 - (tall ? 4 : 5));
    draw();
  }

  // ===== ドット絵 =====
  const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  function oval(c, x, y, rx, ry, color) {
    c.fillStyle = color;
    for (let dy = -Math.floor(ry); dy <= ry; dy++) {
      const hw = Math.round(rx * Math.sqrt(1 - (dy / (ry + 0.5)) ** 2));
      if (hw > 0) c.fillRect(Math.round(x) - hw, Math.round(y) + dy, hw * 2, 1);
    }
  }
  // 決まった並びの乱数（描き直しても木目が変わらないように）
  const noise = n => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s); };
  // 2色の間を市松のような点でつなぐための表
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const dither = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

  function wood(x, y, w, h, plank, seed) {
    const tone = ["#5e3520", "#5a321e", "#633923"];
    for (let i = 0; i * plank < w; i++) {
      const x0 = x + i * plank, pw = Math.min(plank, w - i * plank);
      box(B, x0, y, pw, h, tone[Math.floor(noise(seed + i * 3) * 3)]);
      box(B, x0, y, 1, h, "#331b10"); box(B, x0 + 1, y, 1, h, "#754730");
      for (let k = 0; k < h / 10; k++) {
        const len = 8 + noise(seed + i * 9 + k) * 34, gy = noise(seed + i * 31 + k * 7) * (h - len), gx = 3 + Math.floor(noise(seed + i + k * 13) * (plank - 5));
        if (gx < pw - 1) box(B, x0 + gx, y + gy, 1, len, k % 3 ? "#4d2a19" : "#6d4029");
      }
      if (noise(seed + i * 5) > 0.45 && pw > 14) {        // 木の節
        const ky = y + noise(seed + i * 17) * h, kx = x0 + pw / 2;
        oval(B, kx, ky, 4, 6, "#4d2a19"); oval(B, kx, ky, 3, 4, "#6d4029"); oval(B, kx, ky, 1.5, 2, "#3a1f12");
      }
    }
  }

  // 丼。奥（器のふちとスープ）と手前（スープ・具・器）に分けて描き、大きさごとに取っておく
  function bowl(item, w) {
    w = Math.max(20, Math.round(w / 2) * 2);
    const key = item.id + w;
    if (bowls[key]) return bowls[key];
    const s = w / 200, rx = w / 2, ry = Math.round(w * 0.12), deep = Math.round(w * 0.36), edge = Math.max(2, Math.round(3.4 * s));
    const ri = rx - edge, rj = ry - edge * 0.8, foot = Math.max(2, Math.round(5 * s));
    const make = () => { const c = document.createElement("canvas"); c.width = w + 2; c.height = ry + deep + foot + 3; return [c, c.getContext("2d")]; };
    const [a, A] = make(), [b, C] = make(), ox = rx + 1, oy = ry + 1;
    const soup = rgb(item.soup), mix = (c, k) => c.map(v => Math.max(0, Math.min(255, v * k)));
    const inside = (dx, dy, p, q) => (dx / p) ** 2 + (dy / q) ** 2;

    // スープ：ふちほど濃く、左上に照明が映る
    const soupAt = (dx, dy, X, Y) => {
      const e = inside(dx, dy, ri, rj), glow = inside(dx + ri * 0.35, dy + rj * 0.3, ri * 0.5, rj * 0.45);
      const v = e > 0.86 ? 0.74 : e > 0.66 ? 0.88 : 1, up = glow < 1 ? (1 - glow) * 0.3 : 0;
      return mix(soup, v + (dither(X, Y) < up * 3 ? 0.12 : 0));
    };
    const ia = A.createImageData(a.width, a.height), ib = C.createImageData(b.width, b.height);
    const put = (img, x, y, c) => { const i = (y * img.width + x) * 4; img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255; };
    const TONE = ["#fffdf3", "#f1ebdb", "#dcd4c0", "#bfb6a1", "#9a917f"].map(rgb), RIM = rgb("#fffef8"), WALL = rgb("#cfc7b3"), DARK = rgb("#a59c87");
    for (let Y = 0; Y < a.height; Y++) for (let X = 0; X < a.width; X++) {
      const dx = X - ox + 0.5, dy = Y - oy + 0.5;
      if (inside(dx, dy, rx, ry) <= 1) {
        const drop = 2.5 * s;                             // スープの面は、ふちより少し下にある
        put(ia, X, Y, inside(dx, dy, ri, rj) > 1 ? RIM : inside(dx, dy - drop, ri - 1.5, rj - drop * 0.4) <= 1 ? soupAt(dx, dy, X, Y) : dy < 0 ? (dy < -rj * 0.55 ? DARK : WALL) : soupAt(dx, dy, X, Y));
        if (dy > 0) put(ib, X, Y, inside(dx, dy, ri, rj) > 1 ? RIM : soupAt(dx, dy, X, Y));
      } else if (dy > 0 && Math.abs(dx) < rx) {
        const k = dx / rx, yo = ry * Math.sqrt(1 - k * k), yb = deep * Math.pow(1 - Math.abs(k) ** 2.7, 0.6);
        const isFoot = Math.abs(dx) < rx * 0.34 && dy < deep + foot - 1 + (1 - Math.abs(dx) / (rx * 0.34)) * 1.5;
        if (dy > yb && !isFoot) continue;
        if (dy > deep - 0.5) { put(ib, X, Y, TONE[k > 0.12 ? 4 : 3]); continue; }
        const d = dy - yo;
        let v = 0.6 + Math.max(0, k + 0.35) * 2 + Math.max(0, -k - 0.6) * 3 + (dy / deep) * 1.3;   // 左上から光が当たる
        if (d < 2.2 * s) v += 1.3;                        // ふちの下の影
        const n = Math.max(0, Math.min(4, v)), lo = Math.floor(n);
        put(ib, X, Y, TONE[Math.min(4, lo + (n - lo > dither(X, Y) ? 1 : 0))]);
      }
    }
    A.putImageData(ia, 0, 0); C.putImageData(ib, 0, 0);

    // 器の模様：赤い線と、抵抗の回路記号（ギザギザ）
    for (let x = -rx + 3; x < rx - 3; x++) {
      const k = (x + 0.5) / rx, yo = ry * Math.sqrt(1 - k * k), yb = deep * Math.pow(1 - Math.abs(k) ** 2.7, 0.6);
      if (yb - yo < 20 * s) continue;
      const m = ((x / s % 48) + 48) % 48, z = m < 32 ? Math.abs((m + 2) % 8 - 4) * 2 - 4 : 0;
      box(C, ox + x, oy + yo + 5 * s, 1, Math.max(1, s), k > 0.45 ? "#8a1d18" : "#b52c23");
      box(C, ox + x, oy + yo + (13 + z) * s, 1, Math.max(1, 2 * s), k > 0.45 ? "#213a66" : "#31549a");
      box(C, ox + x, oy + yo + 21 * s, 1, Math.max(1, s), k > 0.45 ? "#8a1d18" : "#b52c23");
    }
    // 麺：スープから見えかくれする細い線
    for (let i = 0; i < 11; i++) {
      const base = (i / 10 - 0.42) * rj * 1.25;
      for (let x = -ri * 0.8; x < ri * 0.8; x++) {
        const y = base + Math.sin(x / (9 * s) + i * 1.7) * 2 * s + Math.sin(x / (23 * s) + i) * 1.6 * s;
        if (inside(x, y, ri * 0.84, rj * 0.8) > 1 || noise(Math.floor(x / (13 * s)) + i * 50) < 0.42) continue;
        const c = y > 0 ? C : A;
        box(c, ox + x, oy + y + 1, 1, 1, `rgb(${mix(soup, 0.72).map(Math.round)})`);
        box(c, ox + x, oy + y, 1, 1, i % 2 ? "#f7e6ab" : "#ecd48c");
      }
    }
    // 油とねぎ
    for (let i = 0; i < 46; i++) {
      const t = noise(i + 3) * 6.28, r = Math.sqrt(noise(i * 5 + 1)) * 0.84, dx = Math.cos(t) * r * ri, dy = Math.sin(t) * r * rj, c = dy > 0 ? C : A, x = ox + dx, y = oy + dy;
      if (i % 3) { box(c, x, y, 3 * s, 1, "rgba(255,240,190,0.6)"); }
      else { oval(c, x, y, 2.2 * s, 1.5 * s, "#3f7d2a"); oval(c, x, y - 0.5, 1.8 * s, 1.1 * s, "#7cbf4a"); box(c, x, y - 0.5, 1, 1, "#d8f0a8"); }
    }
    item.top.forEach((t, i) => TOPS[t](C, ox + [-0.54, 0.02, 0.55][i] * rx, oy + [0.38, 0.6, 0.36][i] * ry, s));
    return bowls[key] = { a, b, ox, oy };
  }
  const TOPS = {
    egg(c, x, y, s) {
      oval(c, x, y + 2 * s, 16 * s, 7.4 * s, "#7a4a22"); oval(c, x, y + s, 15 * s, 6.8 * s, "#d8c3a0"); oval(c, x, y, 15 * s, 6 * s, "#fffaf0");
      oval(c, x + s, y + 0.4 * s, 9 * s, 3.9 * s, "#d96a12"); oval(c, x + s, y, 8.4 * s, 3.4 * s, "#f6931e"); oval(c, x - 1.5 * s, y - s, 4 * s, 1.3 * s, "#ffc863"); box(c, x - 3 * s, y - 1.6 * s, 2 * s, 1, "#fff3cf");
    },
    pork(c, x, y, s) {
      oval(c, x, y + 2 * s, 22 * s, 8.4 * s, "#4f2715"); oval(c, x, y + s, 21.5 * s, 7.8 * s, "#7c4228"); oval(c, x, y, 21 * s, 7 * s, "#b9714f");
      oval(c, x - s, y, 17 * s, 5.4 * s, "#f0cfae"); oval(c, x, y, 14 * s, 4.4 * s, "#c98562"); oval(c, x + 2 * s, y, 9 * s, 2.8 * s, "#f0cfae"); oval(c, x + 3 * s, y, 6 * s, 1.7 * s, "#b9714f");
      box(c, x - 14 * s, y - 3 * s, 7 * s, 1, "#ffe6cc"); box(c, x + 8 * s, y + 3 * s, 6 * s, 1, "#8d4d30");
    },
    naruto(c, x, y, s) {
      oval(c, x, y + 2 * s, 15 * s, 7 * s, "#8b7a63");
      for (let i = 0; i < 14; i++) oval(c, x + Math.cos(i / 14 * 6.28) * 13 * s, y + Math.sin(i / 14 * 6.28) * 5.6 * s, 2.4 * s, 1.6 * s, i > 0 && i < 7 ? "#ddd3c0" : "#fffdf6");
      oval(c, x, y, 13 * s, 5.6 * s, "#fffdf6");
      for (let t = 0; t < 11; t += 0.08) box(c, x + Math.cos(t) * t * 0.78 * s, y + Math.sin(t) * t * 0.34 * s, Math.max(1, 1.8 * s), Math.max(1, s), "#ec5f88");
    },
    chip(c, x, y, s) {
      const w = 38 * s, h = 10 * s, L0 = x - w / 2, T = y - h / 2;
      for (let i = 0; i < 7; i++) { const lx = L0 + (3 + i * 5.1) * s; box(c, lx, T - 2 * s, Math.max(1, 2 * s), 3 * s, "#8f969c"); box(c, lx, T + h, Math.max(1, 2 * s), 4 * s, "#d5dade"); box(c, lx, T + h + 3 * s, Math.max(1, 2 * s), 1, "#7d848a"); }
      box(c, L0, T, w, h + 2 * s, "#111317"); box(c, L0, T, w, h, "#2b2f36"); box(c, L0, T, w, 1, "#6b727d"); box(c, L0, T, 1, h, "#4a505a");
      oval(c, L0 + 2 * s, y, 2 * s, 1.6 * s, "#111317"); for (let i = 0; i < 6; i++) box(c, L0 + (11 + i * 3.6) * s, y - s, 2 * s, Math.max(1, 1.4 * s), "#aab2bb");
    },
    resistor(c, x, y, s) {
      box(c, x - 23 * s, y, 46 * s, Math.max(1, s), "#d5dade"); box(c, x - 23 * s, y + s, 46 * s, Math.max(1, 0.6 * s), "#7d848a");
      oval(c, x, y + 2.4 * s, 16 * s, 4 * s, "#6b4a28"); box(c, x - 11 * s, y - 3 * s, 22 * s, 7 * s, "#dcbf90");
      [-1, 1].forEach(k => { oval(c, x + k * 11 * s, y + 0.5 * s, 4 * s, 4 * s, "#dcbf90"); });
      box(c, x - 13 * s, y - 3 * s, 26 * s, 1, "#f7e4bf"); box(c, x - 13 * s, y + 3 * s, 26 * s, Math.max(1, s), "#a4814f");
      ["#7a4a24", "#1d1d1d", "#c0392b", "#d4a017"].forEach((k, i) => box(c, x + (-9 + i * 5.4) * s, y - 3 * s, Math.max(1, 2.4 * s), 7 * s, k));
    },
    led(c, x, y, s) {
      oval(c, x + 2 * s, y + 2 * s, 14 * s, 5 * s, "#7a1c10");
      box(c, x - 26 * s, y - 2 * s, 18 * s, Math.max(1, s), "#d5dade"); box(c, x - 22 * s, y + 2 * s, 14 * s, Math.max(1, s), "#d5dade");
      box(c, x - 9 * s, y - 5 * s, 3 * s, 11 * s, "#a31912"); box(c, x - 6 * s, y - 4 * s, 13 * s, 9 * s, "#f0392b"); oval(c, x + 7 * s, y + 0.5 * s, 6 * s, 4.6 * s, "#f0392b");
      box(c, x - 4 * s, y - 3 * s, 12 * s, Math.max(1, 1.5 * s), "#ffb3a6"); oval(c, x + 5 * s, y + s, 3 * s, 2 * s, "#ffe9b0");
    },
  };
  function putBowl(item, x, y, w) {
    const { a, b, ox, oy } = bowl(item, w), px0 = Math.round(x - ox), py = Math.round(y - oy);
    return {
      shade: c => { c.save(); c.globalAlpha = 0.32; oval(c, x + w * 0.03, y + w * 0.355, w * 0.4, w * 0.05, "#1a0b05"); oval(c, x + w * 0.02, y + w * 0.36, w * 0.28, w * 0.035, "#1a0b05"); c.restore(); },
      back: c => c.drawImage(a, px0, py), front: c => c.drawImage(b, px0, py),
    };
  }

  // 今の状態。blind：すだれ（0 下りている、1 上がっている）、staff：店の人（0〜1）、bow：おじぎ、side：丼が奥に来る、push：手前に出てくる、water：コップの水
  // 腕相撲の相手（弱い順）。power は押してくる強さ。1秒に power ÷ PUSH 回より速く連打すると勝てる
  const PUSH = 0.085;
  const RIVALS = [
    { name: "見習い", power: 0.34, cloth: ["#2d3b60", "#222d4b", "#43547f"], hello: "腕相撲で勝負だ！",       win: "ま、まいりました…。先輩、お願いします！", lose: "へへ、まだまだですね。" },
    { name: "先輩",   power: 0.46, cloth: ["#2f5a45", "#213f31", "#4b8266"], hello: "後輩が世話になったな。", win: "やるじゃないか…。店長を呼んでくる！",     lose: "出直してきな。" },
    { name: "店長",   power: 0.58, cloth: ["#3a3438", "#262226", "#5e555b"], beard: "#d9d4cc", hello: "……来なさい。",           win: "見事だ。のれんを金色にしておこう。",       lose: "百年早い。" },
  ];
  let jolt = 0, mad = 0, visit = false, visitTimer = 0, fight = null, champion = false;
  try { champion = !!localStorage.getItem("noren-champion"); } catch {}
  const now = { item: null, blind: 0, staff: 0, bow: 0, side: 0, push: 0, water: 0 };
  let tick = 0, glyphs = null, pouring = false, pressed = false;

  // のれんの文字：文字をマス目に直してから置く
  function letters() {
    const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
    c.width = 96; c.height = 16;
    g.font = '16px "Dot"'; g.textBaseline = "alphabetic"; g.fillStyle = "#fff";
    [..."れらっちょま"].forEach((t, i) => g.fillText(t, i * 16, 14));
    const d = g.getImageData(0, 0, 96, 16).data;
    glyphs = Array.from({ length: 6 }, () => []);
    for (let i = 0; i < 96 * 16; i++) if (d[i * 4 + 3] > 110) glyphs[Math.floor(i % 96 / 16)].push([i % 16, Math.floor(i / 96)]);
  }

  let scene = null;                               // 動かない部分は1回だけ描いて取っておく
  // 机は手前ほど広がって見える。y の高さでの、机の左端と右端
  const deskL = y => Math.max(0, L - (y - desk) * 1.9), deskR = y => tall ? R : Math.min(W, R + (y - desk) * 2.2);

  function kitchen() {
    const w = R - L, base = desk - 24;
    box(B, L, top0, w, desk - top0, "#5b3a22");
    for (let y = top0, j = 0; y < base; y += 8, j++) for (let x = L - (j % 2) * 8, i = 0; x < R; x += 16, i++) {   // タイルの壁
      const x0 = Math.max(L, x), x1 = Math.min(R, x + 15);
      if (x1 > x0) { box(B, x0, y, x1 - x0, 7, ["#8a6a45", "#83633f", "#92714b"][Math.floor(noise(i * 7 + j * 31) * 3)]); box(B, x0, y, x1 - x0, 1, "#a98a60"); }
    }
    const shelf = top0 + 48;                      // 棚と丼の山
    box(B, L, shelf, w, 3, "#3a2113"); box(B, L, shelf, w, 1, "#7d5233"); box(B, L, shelf + 3, w, 2, "rgba(20,8,2,0.45)");
    for (let i = 0, x = L + 8; x < R - 18; i++, x += 22 + (i % 3) * 6) {
      const n = 1 + Math.floor(noise(i * 3 + 2) * 3);
      if (i % 4 === 3) { box(B, x + 3, shelf - 13, 8, 13, "#a3241d"); box(B, x + 3, shelf - 13, 2, 13, "#cf4a3b"); box(B, x + 5, shelf - 16, 4, 3, "#2b1509"); }
      else for (let k = 0; k < n; k++) { box(B, x + 1, shelf - 4 - k * 4, 14, 2, "#f1ebdb"); box(B, x + 3, shelf - 2 - k * 4, 10, 2, "#bfb6a1"); }
    }
    for (let i = 0; i < 4; i++) { const x = R - 16 - i * 9; box(B, x, shelf + 4, 1, 12, "#c5ccd2"); oval(B, x + 0.5, shelf + 18, 3, 3, i % 2 ? "#8b949c" : "#aab2b9"); }    // おたま
    box(B, L, base, w, 24, "#6b4a30"); box(B, L, base, w, 2, "#c9ced2"); box(B, L, base + 2, w, 2, "#7d848a"); box(B, L, base + 4, w, 20, "#545b61");   // 調理台
    for (let x = L + 20; x < R; x += 46) box(B, x, base + 5, 1, 19, "#3b4146");
    [[L + 16, 34, 30], [R - 50, 30, 24]].forEach(([x, pw, ph]) => {       // 寸胴なべ
      box(B, x, base - ph, pw, ph + 1, "#8b949c"); box(B, x, base - ph, 5, ph, "#c5ccd2"); box(B, x + pw - 8, base - ph, 8, ph, "#5f676e"); box(B, x - 2, base - ph, pw + 4, 3, "#dfe5e9"); box(B, x - 3, base - ph + 8, 3, 6, "#5f676e"); box(B, x + pw, base - ph + 8, 3, 6, "#5f676e");
    });
  }
  function drawRoom() {
    kitchen();
    box(B, 0, 0, W, top0, "#4a2817"); box(B, 0, 0, W, 1, "#6d3f25");
    for (let i = 0; i < W / 14; i++) box(B, noise(i) * W, 2 + noise(i + 40) * (top0 - 6), 10 + noise(i + 9) * 24, 1, i % 2 ? "#3c1f12" : "#573020");
    box(B, 0, top0 - 3, W, 1, "#7d4a2c"); box(B, 0, top0 - 2, W, 2, "#24120a");
    wood(0, 0, L, H, 16, 5);
    wood(R, 0, W - R, H, tall ? 18 : 28, 50);
    // 机：板目の1段ごとに少し色を変え、手前ほど板を広くする
    let yy = desk, step = 8, i = 0;
    while (yy < H) {
      const tone = ["#80492a", "#7a4526", "#874e2e"][Math.floor(noise(i * 11 + 2) * 3)];
      for (let y = yy; y < Math.min(H, yy + step); y++) box(B, deskL(y), y, deskR(y) - deskL(y), 1, y === yy ? "#55301b" : y === yy + 1 ? "#a3673f" : tone);
      for (let k = 0; k < W / 16; k++) {
        const y = yy + 2 + Math.floor(noise(i * 40 + k * 3) * (step - 3)), x = noise(i * 40 + k) * W, len = 8 + noise(k + i * 5) * 40;
        if (y < H) box(B, Math.max(deskL(y), x), y, Math.max(0, Math.min(deskR(y), x + len) - Math.max(deskL(y), x)), 1, k % 2 ? "#6b3b20" : "#98603a");
      }
      yy += step; step += 4; i++;
    }
    for (let y = desk; y < H; y++) {              // 壁と机のさかい目の影
      box(B, deskL(y), y, 3, 1, "rgba(30,12,4,0.5)"); if (deskR(y) < W) box(B, deskR(y) - 3, y, 3, 1, "rgba(30,12,4,0.5)");
      if (deskL(y) > 0) box(B, deskL(y) - 1, y, 1, 1, "#331b10"); if (deskR(y) < W) box(B, deskR(y), y, 1, 1, "#331b10");
    }
    // 開口部の柱
    [L - 4, R].forEach(x => { box(B, x, top0 - 2, 4, desk - top0 + 2, "#7d4a2c"); box(B, x, top0 - 2, 1, desk - top0 + 2, "#a3673f"); box(B, x + 3, top0 - 2, 1, desk - top0 + 2, "#301a0f"); });
    if (!tall) {                                  // 木札をかける横木、給水の蛇口
      box(B, R + 5, 27, W - R - 5, 6, "#3f2314"); box(B, R + 5, 27, W - R - 5, 1, "#8f5937"); box(B, R + 5, 33, W - R - 5, 2, "rgba(20,8,2,0.5)");
      const x = R + 18, y = desk - 62;
      box(B, x + 2, y + 2, 30, 26, "rgba(20,8,2,0.5)"); box(B, x, y, 30, 26, "#8b949c"); box(B, x, y, 30, 1, "#eef2f4"); box(B, x, y, 1, 26, "#c5ccd2"); box(B, x + 29, y, 1, 26, "#5f676e"); box(B, x, y + 25, 30, 1, "#5f676e");
      [[2, 2], [26, 2], [2, 22], [26, 22]].forEach(([a, b]) => box(B, x + a, y + b, 2, 2, "#5f676e"));
      box(B, x + 9, y + 6, 12, 7, "#3b4146"); box(B, x + 9, y + 6, 12, 1, "#7d848a"); box(B, x + 12, y + 13, 6, 9, "#3b4146"); box(B, x + 12, y + 13, 1, 9, "#7d848a"); box(B, x + 11, y + 22, 8, 2, "#20252a");
    }
    // 照明：真ん中の上から照らし、はしほど暗くする
    const img = B.getImageData(0, 0, W, H), d = img.data, ly = desk * 0.75;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const far = Math.hypot((x - cx) / (W * 0.62), (y - ly) / (H * 0.8)), n = Math.max(0, (far - 0.35) * 5), lo = Math.floor(n), k = 1.1 - 0.105 * Math.min(6, lo + (n - lo > dither(x, y) ? 1 : 0)), p = (y * W + x) * 4;
      d[p] = Math.min(255, d[p] * k * 1.02); d[p + 1] *= k; d[p + 2] *= k * (k < 1 ? 0.97 : 1);
    }
    B.putImageData(img, 0, 0);
  }

  // 店の人の体つき。のれんの下から机までの高さに合わせて、肩幅などを決める
  function shape() {
    const v = desk - top0 - 32, half = Math.min(v * 0.41, (R - L) * 0.37);
    return { v, half, chin: top0 + 32 + v * 0.17, neck: top0 + 32 + v * 0.23, arm: half * 0.2 };
  }
  function drawStaff(x, small) {                  // 目はのれんでかくれて、口元だけ見える
    const { bow, side, push } = now, who = RIVALS[fight ? fight.lv : 0], [C1, C2, C3] = who.cloth, { v, half: S, chin, neck, arm } = shape();
    const dy = Math.round(bow * 8), ny = neck + dy, cy = chin + dy, SKIN = ["#e9b78f", "#c08660", "#f8d3b1"];
    // 首と体（なで肩から胴へ）
    box(B, x - S * 0.2, cy - 6, S * 0.4, ny - cy + 16, SKIN[1]);
    for (let y = Math.round(ny); y < desk; y++) {
      const k = (y - ny) / (v * 0.17), w = Math.round(k < 1 ? S * (0.24 + 0.6 * Math.sqrt(1 - (1 - k) ** 2)) : S * (0.84 - 0.1 * Math.min(1, (y - ny - v * 0.17) / (v * 0.4))));
      box(B, x - w, y, w * 2, 1, C1); box(B, x - w, y, 2, 1, C3); box(B, x + w - S * 0.2, y, S * 0.2, 1, C2);
    }
    for (let k = 0; k < S * 0.42; k++) {          // えり
      box(B, x - S * 0.24 + k * 0.56, ny + k, S * 0.48 - k * 1.12, 1, SKIN[0]);
      box(B, x - S * 0.3 + k * 0.56, ny + k, 4, 2, "#efe6d0"); box(B, x + S * 0.3 - k * 0.56 - 4, ny + k, 4, 2, "#d6ccb4");
    }
    // 前かけ
    const top = ny + v * 0.25, belt = ny + v * 0.5, aw = Math.round(S * 0.47);
    [-1, 1].forEach(q => { for (let y = ny + v * 0.03; y < top + 1; y++) box(B, x + q * (S * 0.36 + (y - ny) * 0.12) - 2, y, 4, 1, q < 0 ? "#efe6d0" : "#d6ccb4"); });
    box(B, x - aw, top, aw * 2, desk, "#efe6d0"); box(B, x + aw * 0.62, top, aw * 0.38, desk, "#d3c8ae"); box(B, x - aw, top, aw * 2, 1, "#fffaf0");
    box(B, x - S * 0.76, belt, S * 1.52, 5, "#a3241d"); box(B, x - S * 0.76, belt, S * 1.52, 1, "#cf4a3b"); box(B, x - S * 0.76, belt + 5, S * 1.52, 1, "#7a6d55");
    [-0.45, 0.1, 0.5].forEach(k => box(B, x + aw * k, belt + 7, 1, desk, "#d3c8ae"));
    for (let k = 0; k < 24; k++) box(B, x - 12 + k, top + v * 0.11 + (k < 4 || k > 19 ? 0 : Math.abs((k + 2) % 8 - 4) - 2), 1, 2, "#31549a");   // 胸の抵抗マーク
    // 顔（あごから口元）
    const fw = Math.round(S * 0.36);
    for (let y = top0; y < cy; y++) {
      const k = Math.max(0, 1 - (cy - y) / (fw * 0.85)), w = Math.round(fw * Math.sqrt(1 - k * k * 0.75));
      box(B, x - w, y, w * 2, 1, SKIN[0]); box(B, x - w, y, 2, 1, SKIN[2]); box(B, x + w - 4, y, 4, 1, SKIN[1]);
    }
    const my = Math.round(cy - 8), go = fight?.state === "go", angry = go || (!fight && mad > 4), sad = fight?.state === "end" && fight.pos > 0;
    box(B, x - 1, my - 8, 4, 3, SKIN[1]); box(B, x - 2, my - 9, 3, 3, SKIN[2]);
    if (who.beard) { box(B, x - 9, my - 4, 18, 4, who.beard); box(B, x - 7, cy - 3, 14, 5, who.beard); box(B, x - 4, cy + 2, 8, 3, who.beard); }
    if (go) { box(B, x - 7, my - 2, 14, 5, "#5c2416"); box(B, x - 6, my - 1, 12, 3, "#fffdf3"); [-3, 0, 3].forEach(k => box(B, x + k, my - 1, 1, 3, "#bfb6a1")); }
    else if (angry || sad) { box(B, x - 5, my, 10, 2, "#7a3420"); box(B, x - 7, my + 1, 2, 2, "#7a3420"); box(B, x + 5, my + 1, 2, 2, "#7a3420"); }
    else if (!say.hidden) { box(B, x - 6, my - 1, 12, 2, "#5c2416"); box(B, x - 5, my + 1, 10, 2, "#c4483a"); box(B, x - 3, my + 3, 6, 1, "#5c2416"); }
    else { box(B, x - 5, my + 1, 10, 2, "#7a3420"); box(B, x - 7, my, 2, 2, "#7a3420"); box(B, x + 5, my, 2, 2, "#7a3420"); }
    if (!angry && !who.beard) [-1, 1].forEach(q => box(B, x + q * (fw - 6) - 2, my - 3, 5, 2, "#e89a7c"));
    if (mad > 6 && !fight) drawMad(x + S * 0.62, top0 + 42);
    // 腕：そでをまくって、ひじから先は素肌。勝負のときの利き腕は drawArms が描く
    const hold = side * (1 - push), reach = S * 0.86 + (small / 2 - S * 0.86) * hold;
    (fight ? [1] : [-1, 1]).forEach(q => {
      const sx = x + q * (S * 0.78), sy = ny + v * 0.14, ex = x + q * S * 0.98, ey = ny + v * 0.44, hx = x + q * reach, hy = desk - 12;
      limb(ex, ey, hx, hy, arm * 0.78, arm * 0.62, q < 0 ? SKIN : [SKIN[0], SKIN[1], SKIN[0]]);
      limb(sx, sy, ex, ey, arm * 1.12, arm, [C1, C2, C3]);
      limb(ex + (hx - ex) * 0.12, ey + (hy - ey) * 0.12, ex + (hx - ex) * 0.2, ey + (hy - ey) * 0.2, arm * 0.9, arm * 0.86, ["#efe6d0", "#d3c8ae", "#fffaf0"]);
      box(B, hx - 6, hy - 1, 12, 11, SKIN[0]); box(B, hx - 6, hy - 1, 2, 11, SKIN[2]); box(B, hx - 6, hy + 9, 12, 2, SKIN[1]);
      [-2, 1, 4].forEach(f => box(B, hx + f, hy + 4, 1, 6, SKIN[1]));
    });
  }
  function drawMad(x, y) {                        // 怒りマーク
    const k = Math.floor(tick / 2) % 2;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { box(B, x + a * (3 + k) - 1, y + b * (6 + k) - 1, 3, 3, "#e23b2e"); box(B, x + a * (6 + k) - 1, y + b * (3 + k) - 1, 3, 3, "#e23b2e"); box(B, x + a * (4 + k) - 1, y + b * (4 + k) - 1, 3, 3, "#e23b2e"); });
  }
  // 腕相撲の腕。相手は奥の左から、自分は手前の右から出す
  function limb(x1, y1, x2, y2, r1, r2, [mid, dark, light]) {
    const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1));
    [[1.5, 1.5, 0, dark], [0, 0, 0, mid], [-0.35, -0.35, 0.55, light]].forEach(([ox, oy, cut, color]) => {
      for (let i = 0; i <= n; i++) { const k = i / n, q = (r1 + (r2 - r1) * k) * (1 - cut); oval(B, x1 + (x2 - x1) * k + ox * (cut ? q * 2 : 1), y1 + (y2 - y1) * k + oy * (cut ? q * 2 : 1), q, q, color); }
    });
  }
  function drawArms() {
    const { pos, state } = fight, a = Math.max(-1, Math.min(1, pos)) * 1.3, low = H - desk, oy = desk + Math.min(46, low * 0.5), len = 50;
    const shake = state === "go" ? Math.round((Math.random() - 0.5) * 2) : 0;
    const hx = cx - Math.sin(a) * len * 1.05 + shake, hy = oy - Math.cos(a) * len, SKIN = ["#e9b78f", "#b97c56", "#fbdcbd"], MINE = ["#f0c39c", "#c08660", "#ffe5cb"];
    const cloth = RIVALS[fight.lv].cloth, my = [cx + 22, oy + 26], { v, half, neck, arm } = shape(), his = [cx - 28, oy - 12];
    oval(B, cx + 4, oy + 24, 46, 8, "rgba(30,12,4,0.35)"); oval(B, his[0], his[1] + 8, 18, 5, "rgba(30,12,4,0.35)");
    limb(cx - half * 0.78, neck + v * 0.14, ...his, arm * 1.15, arm, cloth);
    limb(...his, his[0] + (hx - his[0]) * 0.4, his[1] + (hy - his[1]) * 0.4, arm, arm * 0.95, cloth);
    limb(his[0] + (hx - his[0]) * 0.4, his[1] + (hy - his[1]) * 0.4, hx - 2, hy, arm * 0.78, 6, SKIN);
    oval(B, hx - 3, hy - 1, 10, 9, SKIN[1]); oval(B, hx - 4, hy - 2, 9, 8, SKIN[0]);
    limb(cx + 74, H + 14, ...my, 13, 11, ["#a3241d", "#6e1512", "#cf4a3b"]);
    limb(...my, my[0] + (hx - my[0]) * 0.55, my[1] + (hy - my[1]) * 0.55, 11, 9, ["#a3241d", "#6e1512", "#cf4a3b"]);
    limb(my[0] + (hx - my[0]) * 0.6, my[1] + (hy - my[1]) * 0.6, hx + 3, hy + 2, 7, 6.5, MINE);
    oval(B, hx + 3, hy + 2, 11, 9, MINE[1]); oval(B, hx + 2, hy + 1, 10, 8, MINE[0]); oval(B, hx, hy - 3, 6, 2.4, MINE[2]);
    for (let i = 0; i < 4; i++) { box(B, hx - 8, hy - 5 + i * 4, 9, 3, MINE[0]); box(B, hx - 8, hy - 5 + i * 4, 9, 1, MINE[2]); box(B, hx - 8, hy - 2 + i * 4, 9, 1, MINE[1]); }
    if (fight.mood > 0 && state === "go") drawMad(cx + half * 0.62, top0 + 42);
    if (fight.mood < 0 && state === "go") [0, 1, 2].forEach(i => { const t = (tick / 6 + i / 3) % 1; box(B, cx + half * 0.45 + i * 6, top0 + 36 + t * 18, 2, 4, "#9ad4ea"); });
    if (performance.now() - fight.hit < 90) for (let i = 0; i < 6; i++) { const t = i / 6 * 6.28 + tick; box(B, hx + Math.cos(t) * 17, hy + Math.sin(t) * 15, 3, 3, "#ffd58a"); }
  }
  function drawBlind() {
    const { blind } = now, w = R - L, low = Math.round(top0 + 32 + (desk - top0 - 32) * (1 - blind)), roll = 6 + Math.round(blind * 7), end = low - roll;
    const SL = [["#d9b368", "#c1954c"], ["#cfa65a", "#b58a43"], ["#e2bd74", "#c79d55"], ["#c89f54", "#ad823d"]];
    for (let y = top0, i = 0; y < end; y += 3, i++) {
      const [hi, lo] = SL[Math.floor(noise(i * 1.7 + 4) * 4)];
      box(B, L, y, w, 1, hi); box(B, L, y + 1, w, 1, lo); box(B, L, y + 2, w, 1, "#5f3f1b");
      box(B, L + noise(i + 77) * w, y, 3, 2, "#94692f");   // 竹の節
    }
    box(B, L, top0, 6, end - top0, "#6e1512"); box(B, L, top0, 1, end - top0, "#a3241d"); box(B, R - 6, top0, 6, end - top0, "#6e1512"); box(B, R - 6, top0, 1, end - top0, "#a3241d");
    const n = tall ? 2 : 4;
    for (let k = 1; k <= n; k++) for (let y = top0; y < end; y += 3) { const x = L + w * k / (n + 1); box(B, x - 1, y, 1, 3, "#6e4d20"); box(B, x + 1 + (Math.floor((y - top0) / 3) % 2), y + 1, 1, 2, "#8a6328"); }
    // はしほど暗くする
    [[0, 0.3], [0.07, 0.2], [0.15, 0.1]].forEach(([p, a]) => { B.fillStyle = `rgba(35,14,4,${a})`; const q = Math.round(w * 0.075); B.fillRect(Math.round(L + w * p), top0, q, end - top0); B.fillRect(Math.round(R - w * p) - q, top0, q, end - top0); });
    box(B, L, end, w, roll, "#a87a38"); box(B, L, end, w, 1, "#ecd08f"); box(B, L, end + 1, w, 1, "#d0a45a");
    for (let y = end + 3; y < low; y += 2) box(B, L, y, w, 1, "#8a6328");
    box(B, L, low - 1, w, 1, "#4f3514");
    if (blind > 0.02) box(B, L, low, w, 3, "rgba(20,8,2,0.4)");
    else box(B, L, desk, w, 3, "rgba(30,12,4,0.4)");
  }
  function drawNoren() {
    const N = champion ? ["#d9a52e", "#8f6312", "#ffe28a", "#b98620", "#4a1a10"] : ["#2a4080", "#18244a", "#4460ab", "#223469", "#fbf3dc"];   // 店長に勝つと金色
    const cloth = 24, x0 = cx - cloth * 3, long = tall ? 27 : 30, wind = now.blind > 0 && now.blind < 1 ? 2.6 : 0.9;
    box(B, x0 + 2, top0 + 4, cloth * 6, long + 1, "rgba(30,12,4,0.45)");
    for (let i = 0; i < 6; i++) for (let y = 0; y < long; y++) {
      const sway = y > 7 ? Math.round(Math.sin(tick / 5 + i * 0.9) * (y / long) * wind) : 0, x = x0 + i * cloth + sway, Y = top0 + 2 + y;
      box(B, x, Y, cloth - 1, 1, y >= long - 2 ? N[1] : N[0]); box(B, x, Y, 1, 1, N[2]); box(B, x + cloth - 6, Y, 2, 1, N[3]); box(B, x + cloth - 3, Y, 2, 1, N[1]);
      if (glyphs) glyphs[i].forEach(([gx, gy]) => { if (gy === y - 6) box(B, x + 3 + gx, Y, 1, 1, N[4]); });
    }
    box(B, L, top0, R - L, 3, "#8a5630"); box(B, L, top0, R - L, 1, "#c08350"); box(B, L, top0 + 3, R - L, 1, "rgba(20,8,2,0.5)");
  }
  function drawThings() {                         // 机の上のもの：箸立て、コップ、おまかせボタン
    if (!tall) {
      const x = L + 12, y = desk + 9;
      box(B, x + 3, y + 17, 18, 3, "rgba(30,12,4,0.5)");
      [2, 5, 7, 10, 12].forEach((d, i) => { box(B, x + d, y - 17 - i * 7 % 5, 2, 20, "#e6c085"); box(B, x + d + 1, y - 17 - i * 7 % 5, 1, 20, "#b58a4c"); });
      box(B, x, y, 17, 19, "#23262b"); box(B, x, y, 17, 1, "#6b727d"); box(B, x, y, 2, 19, "#454b55"); box(B, x, y + 6, 17, 6, "#a3241d"); box(B, x, y + 6, 2, 6, "#cf4a3b"); box(B, x + 13, y, 4, 19, "rgba(0,0,0,0.3)");
      const gx = R + 27, gy = desk + 6;           // コップと水
      box(B, gx + 2, gy + 16, 15, 3, "rgba(30,12,4,0.5)");
      box(B, gx, gy, 13, 17, "rgba(214,232,240,0.28)");
      const h = Math.round(13 * now.water); if (h) { box(B, gx + 1, gy + 16 - h, 11, h, "rgba(128,196,224,0.75)"); box(B, gx + 1, gy + 16 - h, 11, 1, "#d8f2fb"); }
      box(B, gx, gy, 1, 17, "#e4eff4"); box(B, gx + 12, gy, 1, 17, "#a9bcc5"); box(B, gx, gy + 16, 13, 1, "#c9d9e0"); box(B, gx + 2, gy + 2, 1, 11, "rgba(255,255,255,0.8)"); box(B, gx, gy, 13, 1, "rgba(255,255,255,0.7)");
      if (pouring) { const top = desk - 38, len = gy + 16 - h - top; box(B, gx + 5, top, 3, len, "#9ad4ea"); box(B, gx + 5, top, 1, len, "#e6f8ff"); for (let i = 0; i < 3; i++) box(B, gx + 3 + noise(tick + i) * 7, gy + 13 - h - noise(tick * 3 + i) * 3, 1, 1, "#e6f8ff"); }
    }
    const [bx, by] = callAt(), d = pressed ? 2 : 0;  // おまかせボタン
    box(B, bx + 2, by + 3, 26, 21, "rgba(20,8,2,0.5)"); box(B, bx, by, 26, 21, "#2b2f36"); box(B, bx, by, 26, 1, "#6b727d"); box(B, bx, by, 1, 21, "#4a505a");
    oval(B, bx + 13, by + 12, 9, 7, "#5c0f0b"); oval(B, bx + 13, by + 9 + d, 9, 7, "#d6402f"); oval(B, bx + 12, by + 8 + d, 7, 4, "#ee6350"); oval(B, bx + 10, by + 6 + d, 3, 1.4, "#ffc1b4");
  }
  const callAt = () => tall ? [R - 34, desk + 6] : [R + 66, desk - 60];

  function draw() {
    if (!scene) {
      drawRoom();
      scene = document.createElement("canvas"); scene.width = W; scene.height = H;
      scene.getContext("2d").drawImage(back, 0, 0);
    }
    B.drawImage(scene, 0, 0);
    F.clearRect(0, 0, W, H);
    const { item, blind, staff, side, push } = now, small = big * (tall ? 0.52 : 0.42);
    let dish = null;
    if (item && side > 0) {
      const y0 = desk - small * 0.2;
      dish = putBowl(item, L - small + (cx - L + small) * side + (home - cx) * push, y0 + (rim - y0) * push * push, small + (big - small) * push);
    }
    if (blind > 0) {
      B.save(); B.beginPath(); B.rect(L, top0, R - L, desk - top0); B.clip();
      for (let i = 0; i < 8; i++) {               // なべの湯気
        const t = (tick / 22 + i / 8) % 1, x = (i % 2 ? L + 33 : R - 35) + Math.sin(tick / 5 + i) * 4;
        box(B, x - 3, desk - 54 - t * 40, 5 + t * 6, 4, `rgba(255,250,235,${(0.3 * (1 - t)).toFixed(2)})`);
      }
      if (staff > 0) drawStaff(Math.round(L - small + (cx - L + small) * staff) + (performance.now() < jolt ? (tick % 2 ? 2 : -2) : 0), small);
      if (dish && push === 0) { dish.back(B); dish.front(B); }
      B.restore();
    }
    drawBlind();
    drawThings();
    if (fight) drawArms();
    if (dish && push > 0) { dish.shade(B); dish.back(B); }
    drawNoren();
    if (dish && push > 0) {
      dish.front(F);
      if (sheet.hidden) for (let i = 0; i < 12; i++) {   // 湯気
        const t = (tick / 26 + i / 12) % 1, x = home + ((i * 5) % 12 - 5.5) * big * 0.07 + Math.sin(tick / 6 + i * 2) * 4;
        box(F, x, rim - 2 - t * 46, 3 + t * 6, 3 + t * 3, `rgba(255,250,235,${(0.38 * (1 - t)).toFixed(2)})`);
      }
    }
  }

  // ===== 音（最初は切ってある。注文用紙の「音」で入れる） =====
  let audio = null;
  const SOUND = {
    wood() { hit(900, 0.05, 0.5); hit(420, 0.08, 0.4, 0.02); },
    blind() { for (let i = 0; i < 9; i++) hit(1700 + i * 90, 0.02, 0.14, i * 0.036); },
    bowl() { hit(210, 0.14, 0.7); hit(1250, 0.12, 0.12, 0.01, "sine"); },
    call() { tone(784, 0.5, 0); tone(622, 0.8, 0.32); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 0.15 + i * 0.12, 0.12, "square")); },
    water() { for (let i = 0; i < 16; i++) hit(700 + noise(i) * 900 + i * 40, 0.05, 0.1, i * 0.055, "sine"); },
  };
  function hit(freq, len, vol, at = 0, type = "square") { tone(freq, len, at, vol * 0.35, type, freq * 0.5); }
  function tone(freq, len, at, vol = 0.18, type = "sine", to = freq) {
    if (!audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
  }

  // ===== 動き =====
  function move(changes, ms) {
    const from = { ...now }, t0 = performance.now();
    if (calm) ms = 0;
    return new Promise(done => (function step() {
      const k = ms ? Math.min(1, (performance.now() - t0) / ms) : 1, e = 1 - (1 - k) ** 2;
      for (const n in changes) now[n] = k === 1 ? changes[n] : from[n] + (changes[n] - from[n]) * e;
      draw();
      k === 1 ? done() : setTimeout(step, 24);
    })());
  }
  const pause = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
  function talk(text) { say.textContent = text; say.hidden = !text; }
  function slide(up) {
    sheet.style.transform = up ? "none" : "translateY(100%)";
    if (calm) return;
    return sheet.animate({ transform: up ? ["translateY(100%)", "none"] : ["none", "translateY(100%)"] }, { duration: up ? 480 : 260, easing: "steps(16)" }).finished;
  }

  let shown = "", busy = false, opener = null;
  const wanted = () => decodeURIComponent(location.hash.slice(1));
  const find = r => MENU.find(m => m.id === r.split("/")[0]);

  async function hideSheet() {
    if (sheet.hidden) return;
    await slide(false);
    body.innerHTML = "";
    sheet.hidden = true;
  }
  async function showSheet(route, item, html) {
    const deep = route.includes("/");
    body.innerHTML = html;
    body.className = body.querySelector(".item") ? "many" : "one";
    if (window.NOREN_LOCAL) body.querySelectorAll("[src], [poster], a[href^='images/']").forEach(e => ["src", "poster", "href"].forEach(n => {
      const v = e.getAttribute(n), d = v && local[v.split("?")[0]];
      if (d) e.setAttribute(n, d);
    }));
    const up = sheet.querySelector(".up");
    up.textContent = deep ? `← ${item.name}` : "";
    up.href = "#" + item.id;
    layout();
    sheet.hidden = false;
    body.scrollTop = 0;
    liven();
    await slide(true);
    sheet.focus({ preventScroll: true });
  }

  // 今の表示が、URL の # のあとと同じになるまで動かす
  async function go() {
    if (busy || shown === wanted()) return;
    busy = true;
    clearTimeout(visitTimer); visit = false; mad = 0;   // 注文が入ったら、呼び出しは終わり
    while (shown !== wanted()) {
      const route = wanted(), item = find(route), before = now.item;
      if (route && !item) { history.replaceState(null, "", location.pathname + location.search); continue; }
      nav.querySelectorAll("button").forEach(b => {
        const on = !!item && b.dataset.id === item.id;
        if (on !== (b.getAttribute("aria-pressed") === "true")) { b.classList.remove("flip"); b.offsetWidth; b.classList.add("flip"); }
        b.setAttribute("aria-pressed", on);
      });
      const ready = !item ? null : route.includes("/") ? article(route.split("/")[1]) : item.html();
      await hideSheet();
      if (before !== (item || null)) {
        SOUND.blind();
        await move({ blind: 1 }, 380);
        if (before) {                             // 前の丼を下げる
          now.staff = 1;
          await move({ push: 0 }, 380);
          document.body.classList.remove("served");
          if (!item) { talk("ありがとうございました！"); await move({ bow: 1 }, 200); await pause(420); }
          await move({ side: 0, staff: 0, bow: 0 }, 280);
        }
        now.item = item || null;
        if (item) {                               // 新しい丼を出す
          await move({ side: 1, staff: 1 }, 420);
          talk("お待たせしました！");
          document.body.classList.add("served");
          await move({ push: 1 }, 560);
          SOUND.bowl();
          await pause(260);
        }
        SOUND.blind();
        const closing = move({ blind: 0 }, 360);
        await (item ? pause(300) : closing);
        talk("");
      }
      const html = await ready;
      shown = route;
      if (wanted() !== route) continue;
      if (item && !html) { location.hash = item.id; continue; }
      if (item) await showSheet(route, item, html);
      else opener?.focus({ preventScroll: true });
    }
    busy = false;
  }

  // ===== 店の人を何度もタップすると、腕相撲の勝負になる =====
  const LINES = { 1: "はい、ご用ですか？", 3: "…なんでしょう？", 5: "あの、仕事中なんですが。", 8: "いいかげんにしてください！" };
  const LIMIT = 11;                                // この回数で勝負になる
  async function poke() {
    if (now.item || fight) return;
    mad++;
    jolt = performance.now() + 120;
    SOUND.wood();
    clearTimeout(visitTimer);
    visitTimer = setTimeout(leave, 3200);
    if (busy) return;                              // 動いている間も、回数だけは数える
    if (!visit) {                                  // すだれを叩くと、店の人が出てくる
      busy = visit = true;
      now.staff = 1;
      SOUND.blind();
      await move({ blind: 1 }, 380);
      busy = false;
      if (wanted() !== shown) return go();
    }
    const line = LINES[Math.max(...Object.keys(LINES).map(Number).filter(n => n <= mad))];
    if (say.textContent !== line) talk(line);
    draw();
    if (mad >= LIMIT) challenge(0);
  }
  async function leave() {
    if (busy || fight || !visit) { if (!visit) mad = 0; return; }
    busy = true; visit = false; mad = 0;
    talk("");
    SOUND.blind();
    await move({ blind: 0 }, 360);
    now.staff = 0;
    busy = false;
    go();
  }
  const show = (title, text, ...buttons) => {      // 勝負の画面の文字とボタン
    ring.querySelector(".big").textContent = title;
    ring.querySelector(".note").textContent = text;
    ring.querySelector(".choice").replaceChildren(...buttons.map(([label, fn]) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = label;
      b.addEventListener("click", e => { e.stopPropagation(); fn(); });
      return b;
    }));
    ring.querySelector(".choice button")?.focus({ preventScroll: true });
  };
  async function challenge(lv) {
    clearTimeout(visitTimer);
    busy = true;
    const me = fight = { lv, pos: 0, state: "ready", mood: 0, hit: 0 };
    document.body.classList.add("fighting");
    ring.hidden = false;
    ring.querySelector(".foe").textContent = RIVALS[lv].name;
    ring.querySelector(".pull span").style.width = "50%";
    show("", "");
    talk("");
    if (lv) { now.staff = 0; await move({ staff: 1 }, 420); }
    if (fight !== me) return;
    talk(RIVALS[lv].hello);
    draw();
    const beat = async (ms, title, text) => { if (fight === me) { show(title, text); SOUND.wood(); } for (let i = 0; i < ms / 50 && fight === me; i++) { draw(); await new Promise(r => setTimeout(r, 50)); } };
    await beat(1500, "", "画面を連打！（キーボードは Space）");
    talk(fight === me ? "" : say.textContent);
    await beat(700, "3", "画面を連打！"); await beat(700, "2", "画面を連打！"); await beat(700, "1", "画面を連打！");
    if (fight !== me) return;
    show("はじめ！", ""); SOUND.call();
    me.state = "go";
    let last = performance.now(), t = 0, next = 1.6;
    (function step() {
      if (fight !== me) return;
      const n = performance.now(), dt = Math.min(0.05, (n - last) / 1000);
      last = n; t += dt;
      if (t > 0.7 && ring.querySelector(".big").textContent) show("", "");
      if (t > next) {                              // ときどき本気になったり、すきを見せたりする
        me.mood = me.mood ? 0 : Math.random() < 0.5 ? 1 : -1;
        next = t + (me.mood ? 0.9 : 1.1 + Math.random());
        talk(me.mood > 0 ? "うおおお！" : me.mood < 0 ? "うっ、手が…" : "");
      }
      me.pos -= RIVALS[lv].power * [0.4, 1, 1.6][me.mood + 1] * dt;
      ring.querySelector(".pull span").style.width = Math.max(0, Math.min(100, (me.pos + 1) * 50)) + "%";
      if (Math.abs(me.pos) >= 1) finish(me); else setTimeout(step, 24);
      draw();
    })();
  }
  function finish(me) {
    const won = me.pos > 0, foe = RIVALS[me.lv], boss = me.lv === RIVALS.length - 1;
    me.state = "end"; me.pos = won ? 1 : -1; me.mood = 0;
    SOUND.bowl(); if (won) SOUND.win();
    if (won && boss) { champion = true; try { localStorage.setItem("noren-champion", "1"); } catch {} }
    talk(won ? foe.win : foe.lose);
    draw();
    show(won ? (boss ? "全勝！" : "勝ち！") : "負け…", "");
    setTimeout(() => {                             // 連打の勢いでボタンを押さないように、少し待つ
      if (fight !== me) return;
      const quit = ["やめる", stopFight];
      show(won ? (boss ? "全勝！" : "勝ち！") : "負け…", "", ...(won && boss ? [["席に戻る", stopFight]] : won ? [[`${RIVALS[me.lv + 1].name}と勝負`, () => challenge(me.lv + 1)], quit] : [["もう一度", () => challenge(me.lv)], quit]));
    }, 900);
  }
  function stopFight() {
    fight = null; busy = false; visit = true;
    ring.hidden = true;
    document.body.classList.remove("fighting");
    leave();
    staffHit.focus({ preventScroll: true });
  }
  function shove() {                               // 1回の連打。速すぎる入力は数えない
    if (!fight || fight.state !== "go") return;
    const n = performance.now();
    if (n - fight.hit < 45) return;
    fight.hit = n; fight.pos += PUSH;
    hit(300 + fight.pos * 160, 0.04, 0.35);
  }

  // ===== 店に入る演出（最初の1回だけ。画面を押すと飛ばせる） =====
  // 夜の店先を描き、戸が開いて、のれんをくぐり、カウンターの席に着く
  const gate = $("enter");
  function marks(text) {                           // 文字をマス目に直す（16×16）
    const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
    c.width = text.length * 16; c.height = 16;
    g.font = '16px "Dot"'; g.fillStyle = "#fff"; g.fillText(text, 0, 14);
    const d = g.getImageData(0, 0, c.width, 16).data, out = [];
    for (let i = 0; i < c.width * 16; i++) if (d[i * 4 + 3] > 110) out.push([i % c.width, Math.floor(i / c.width)]);
    return out;
  }
  function street(dw, dh, dx, dy, ground) {        // 店先の、動かない部分。戸の所は穴をあけておく
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const S = c.getContext("2d"), mid = W / 2, half = Math.min(W / 2 - 4, dw / 2 + (tall ? 30 : 74)), eave = dy - 44;
    const NIGHT = ["#0b1030", "#11183f", "#19224f", "#232c5c", "#333665"].map(rgb), img = S.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {      // 夜空
      const n = Math.min(3.99, y / ground * 4), lo = Math.floor(n), k = NIGHT[Math.min(4, lo + (n - lo > dither(x, y) ? 1 : 0))], i = (y * W + x) * 4;
      img.data[i] = k[0]; img.data[i + 1] = k[1]; img.data[i + 2] = k[2]; img.data[i + 3] = 255;
    }
    S.putImageData(img, 0, 0);
    for (let i = 0; i < 46; i++) box(S, noise(i) * W, noise(i + 60) * eave * 0.9, 1, 1, i % 3 ? "#8f9ad0" : "#ffffff");
    const mx = W * (tall ? 0.8 : 0.86), my = Math.max(16, eave * 0.3); oval(S, mx, my, 9, 9, "#fff3c9"); oval(S, mx + 4, my - 2, 8, 8, "#10173b");
    for (let i = 0, x = -6; x < W; i++) {          // となりの建物
      const bw = 26 + noise(i + 5) * 30, bh = (ground - eave) * (0.75 + noise(i + 9) * 0.75);
      box(S, x, ground - bh, bw, bh, i % 2 ? "#0e1330" : "#131939"); box(S, x, ground - bh, bw, 1, "#232b57");
      for (let a = 5; a < bw - 6; a += 9) for (let b = 7; b < bh - 8; b += 12) box(S, x + a, ground - bh + b, 4, 5, noise(i * 40 + a * 3 + b) > 0.72 ? "#e8b659" : "#1b2247");
      x += bw + 2;
    }
    const px0 = mid - half - (tall ? 2 : 26);      // 電柱と電線
    if (px0 > 6) { box(S, px0, 10, 5, ground - 10, "#2a2c3f"); box(S, px0, 10, 1, ground - 10, "#474a66"); [18, 28].forEach(y => { box(S, px0 - 13, y, 31, 2, "#2a2c3f"); [-11, -4, 8, 15].forEach(k => box(S, px0 + k, y - 3, 2, 3, "#8d94b5")); }); box(S, px0 + 5, 36, 9, 14, "#3b3e57"); box(S, px0 + 5, 36, 9, 1, "#666b8d"); }
    for (let k = 0; k < 3; k++) for (let x = 0; x < W; x++) { const t = x / W; box(S, x, 17 + k * 9 + Math.sin(Math.PI * ((t * 2) % 1)) * (7 + k * 2), 1, 1, "#070a1e"); }
    // 店のかべ
    box(S, mid - half, eave, half * 2, ground - eave, "#d8c29a");
    for (let i = 0; i < half * 2; i++) if (noise(i) > 0.6) box(S, mid - half + i, eave + 14 + noise(i + 90) * (ground - eave - 50), 2, 1, "#c7ae84");
    for (let x = mid - half; x < mid + half; x += 8) { box(S, x, ground - 34, 8, 34, "#5e3520"); box(S, x, ground - 34, 1, 34, "#3a1f12"); box(S, x + 1, ground - 34, 1, 34, "#7d4a2c"); }
    box(S, mid - half, ground - 36, half * 2, 3, "#3f2314"); box(S, mid - half, ground - 36, half * 2, 1, "#8f5937");
    [mid - half, mid + half - 5].forEach(x => { box(S, x, eave, 5, ground - eave, "#4a2817"); box(S, x, eave, 1, ground - eave, "#8f5937"); });
    if (!tall) [-1, 1].forEach(q => {              // 明かりのついた格子窓
      const ww = 38, wx = mid + q * (dw / 2 + 40) - ww / 2, wy = dy + 22, wh = 36;
      box(S, wx - 3, wy - 3, ww + 6, wh + 6, "#4a2817"); box(S, wx, wy, ww, wh, "#ffc766"); box(S, wx, wy, ww, wh * 0.4, "#ffdf9a");
      if (q > 0) { box(S, wx + 12, wy + 13, 12, wh - 13, "#d18a3c"); oval(S, wx + 18, wy + 10, 5, 5, "#d18a3c"); }   // 客の影
      for (let k = 6; k < ww; k += 7) box(S, wx + k, wy, 2, wh, "#5e3520"); box(S, wx, wy + wh * 0.55, ww, 2, "#5e3520");
    });
    // かわら屋根
    const ew = half + (tall ? 3 : 12);
    for (let r = 0; r < 5; r++) { const w = ew - (4 - r) * 4, y = eave - 22 + r * 5; for (let x = mid - w; x < mid + w; x += 7) { const q = Math.min(7, mid + w - x); box(S, x, y, q, 5, "#39415c"); box(S, x, y, q, 1, "#69749a"); box(S, x, y, 1, 5, "#1e2438"); } }
    box(S, mid - ew + 14, eave - 26, (ew - 14) * 2, 4, "#2b3249"); box(S, mid - ew + 14, eave - 26, (ew - 14) * 2, 1, "#7a86ad"); box(S, mid - ew, eave + 3, ew * 2, 3, "#2a160c"); box(S, mid - half, eave + 6, half * 2, 4, "rgba(30,12,4,0.45)");
    // 看板
    const sw = 112, sx = Math.round(mid - sw / 2), sy = eave + 9;
    box(S, sx + 2, sy + 2, sw, 24, "rgba(30,12,4,0.5)"); box(S, sx, sy, sw, 24, "#7a4526"); box(S, sx, sy, sw, 1, "#c08350"); box(S, sx, sy + 23, sw, 1, "#3a1f12"); [6, 12, 18].forEach(y => box(S, sx + 2, sy + y, sw - 4, 1, "#6b3b20"));
    marks("れらっちょま").forEach(([x, y]) => { box(S, sx + 9 + x, sy + 5 + y, 1, 1, "#2a120a"); box(S, sx + 8 + x, sy + 4 + y, 1, 1, "#ffe9b5"); });
    // 道
    box(S, 0, ground, W, H - ground, "#34364c"); box(S, 0, ground, W, 4, "#5c5f7a"); box(S, 0, ground, W, 1, "#8d90ab"); box(S, 0, ground + 4, W, 1, "#1d1f30");
    for (let i = 0; i < W * (H - ground) / 60; i++) box(S, noise(i + 11) * W, ground + 6 + noise(i + 300) * (H - ground - 6), 1 + noise(i) * 3, 1, i % 2 ? "#2b2d42" : "#43465f");
    // 戸のわくと、敷居。中は穴にする
    box(S, dx - 4, dy - 4, dw + 8, ground - dy + 4, "#4a2817"); box(S, dx - 4, dy - 4, dw + 8, 1, "#8f5937"); box(S, dx - 4, dy - 4, 1, dh + 4, "#8f5937");
    S.clearRect(dx, dy, dw, dh); box(S, dx - 6, ground - 1, dw + 12, 3, "#8d90ab");
    return c;
  }
  async function enter() {
    await Promise.race([document.fonts.load('16px "Dot"', "れらっちょまーめん丼"), new Promise(r => setTimeout(r, 1500))]);
    if (gate.hidden) return;
    letters(); draw();
    const G = gate.getContext("2d"), view = document.createElement("canvas"), V = view.getContext("2d");
    gate.width = view.width = W; gate.height = view.height = H; gate.style.width = px(W); gate.style.height = px(H);
    const ground = Math.round(H * (tall ? 0.8 : 0.85)), dw = tall ? 92 : 104, dh = Math.min(tall ? 122 : 108, ground - 74), dx = Math.round(W / 2 - dw / 2), dy = ground - dh;
    const still = street(dw, dh, dx, dy, ground), word = [..."らーめん"].map(marks), men = marks("丼");
    const K = Math.max(W / dw, H / dh) * 1.25, r0 = Math.max(dw / W, dh / H), px0 = W / 2, py0 = dy + dh * 0.5, half = Math.min(W / 2 - 4, dw / 2 + (tall ? 30 : 74));
    const ease = k => k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, part = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
    let quit = false; const skip = () => { quit = true; };
    gate.addEventListener("pointerdown", skip); addEventListener("keydown", skip); addEventListener("resize", skip);
    const t0 = performance.now();
    await new Promise(done => (function frame() {
      const t = performance.now() - t0, open = ease(part(t, 1100, 1750)), u = ease(part(t, 1550, 3100)), n = Math.floor(t / 110);
      if (quit || t > 3100) return done();
      if (n % 3 === 0) { tick = n; draw(); }
      // 店先（戸・のれん・ちょうちん）
      V.clearRect(0, 0, W, H);
      V.save(); V.beginPath(); V.rect(dx, dy, dw, dh); V.clip();
      [0, 1].forEach(q => {                        // 引き戸
        const w = dw / 2, x = Math.round(dx + q * w + (q ? 1 : -1) * open * (w - 5));
        box(V, x, dy, w, dh, "#5e3520"); box(V, x + 4, dy + 4, w - 8, dh * 0.7, "#ffd07a"); box(V, x + 4, dy + 4, w - 8, dh * 0.3, "#ffe3a6");
        for (let k = 11; k < w - 6; k += 8) box(V, x + k, dy + 4, 2, dh * 0.7, "#5e3520"); box(V, x + 4, dy + dh * 0.38, w - 8, 2, "#5e3520");
        box(V, x, dy, 1, dh, "#8f5937"); box(V, x + w - 1, dy, 1, dh, "#301a0f"); box(V, x + 4, dy + dh * 0.78, w - 8, dh * 0.16, "#4a2817"); box(V, q ? x + 5 : x + w - 8, dy + dh * 0.5, 3, 9, "#2a160c");
      });
      V.restore();
      V.drawImage(still, 0, 0);
      for (let k = 0; k < 26; k++) {               // 戸から道にもれる明かり
        const w = (dw * (0.25 + open * 0.75)) + k * 2.2, y = ground + 5 + k;
        if (y < H) box(V, W / 2 - w / 2, y, w, 1, `rgba(255,196,96,${(0.5 * (1 - k / 26)).toFixed(2)})`);
      }
      const away = part(u, 0.12, 0.6), cw = Math.round((dw + 8) / 4);    // のれん（くぐるときは左右に分かれる）
      box(V, dx - 6, dy - 3, dw + 12, 2, "#c08350");
      for (let i = 0; i < 4; i++) for (let y = 0; y < 34 * (1 - away * 0.35) * (1 - part(u, 0.45, 0.72)); y++) {
        const sway = Math.round(Math.sin(n / 5 + i) * (y / 34) * 1.4 + (i - 1.5) * away * 24 * (y / 34)), x = dx - 4 + i * cw + sway, Y = dy - 1 + y;
        box(V, x, Y, cw - 1, 1, y > 31 ? "#6e1512" : "#b52c23"); box(V, x, Y, 1, 1, "#e0594a"); box(V, x + cw - 6, Y, 2, 1, "#8f1d18");
        word[i].forEach(([a, b]) => { if (b === y - 8) box(V, x + Math.round(cw / 2) - 9 + a, Y, 1, 1, "#fff3d6"); });
      }
      [-1, 1].forEach(q => {                       // 赤ちょうちん
        const x = W / 2 + q * (dw / 2 + (tall ? 17 : 16)) + Math.round(Math.sin(n / 6 + q)), y = dy + 14;
        if (W / 2 + dw / 2 + 28 > W) return;
        V.globalAlpha = 0.13 + 0.03 * Math.sin(n / 3); oval(V, x, y, 23, 25, "#ff8a3c"); V.globalAlpha = 1;
        box(V, x, y - 22, 1, 8, "#2a160c"); box(V, x - 5, y - 15, 11, 3, "#1c1014"); oval(V, x, y, 11, 13, "#d8352a"); oval(V, x - 3, y - 2, 6, 9, "#f2604a"); [-8, -3, 2, 7].forEach(k => box(V, x - 9, y + k, 18, 1, "#a8221a")); box(V, x - 5, y + 13, 11, 3, "#1c1014"); box(V, x, y + 16, 1, 5, "#ffd58a");
        men.forEach(([a, b]) => box(V, x - 8 + a, y - 8 + b, 1, 1, "#fff3d6"));
      });
      for (let i = 0; i < 7; i++) { const k = (n / 24 + i / 7) % 1; box(V, W / 2 + half * 0.6 + Math.sin(n / 5 + i) * 4 + k * 6, dy - 72 - k * 38, 4 + k * 7, 4 + k * 3, `rgba(220,224,245,${(0.28 * (1 - k)).toFixed(2)})`); }   // 換気の湯気
      // 近づいていく
      const k = K ** u * (1 + 0.05 * part(t, 0, 1550)), r = Math.min(1, r0 * k), ox = px0, oy = py0 + (H / 2 - py0) * u;
      G.imageSmoothingEnabled = false;
      G.fillStyle = "#3b2114"; G.fillRect(0, 0, W, H);
      G.drawImage(back, Math.round(ox - W * r / 2), Math.round(oy - H * r / 2), Math.ceil(W * r), Math.ceil(H * r));
      G.fillStyle = `rgba(30,12,4,${(0.35 * (1 - u)).toFixed(2)})`; G.fillRect(0, 0, W, H);
      G.drawImage(view, Math.round(ox - px0 * k), Math.round(oy - py0 * k), Math.ceil(W * k), Math.ceil(H * k));
      requestAnimationFrame(frame);
    })());
    gate.removeEventListener("pointerdown", skip); removeEventListener("keydown", skip); removeEventListener("resize", skip);
    document.body.classList.add("arrived");
  }

  // 最初の1回だけ、店に入って、あいさつを受ける
  async function welcome() {
    let seen = false;
    try { seen = sessionStorage.getItem("noren"); sessionStorage.setItem("noren", "1"); } catch {}
    if (seen || calm || wanted()) { gate.hidden = true; return; }
    busy = true;
    now.blind = now.staff = 1;
    draw();
    try { await enter(); } finally { gate.hidden = true; }
    await pause(200);
    talk("いらっしゃいませ！");
    await move({ bow: 1 }, 220);
    await pause(650);
    await move({ bow: 0 }, 220);
    if (!wanted()) await move({ blind: 0 }, 420);
    talk("");
    if (now.blind) await move({ staff: 0 }, 200);
    now.staff = 0;
    busy = false;
  }

  // ===== はじめ =====
  MENU.forEach(m => {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.id = m.id; b.textContent = m.name;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => { opener = b; SOUND.wood(); location.hash = wanted() === m.id ? "" : m.id; });
    nav.append(b);
  });
  sheet.querySelector(".down").addEventListener("click", e => { e.preventDefault(); location.hash = ""; });
  addEventListener("keydown", e => { 
    if (e.key === "Escape") { if (fight) stopFight(); else if (wanted()) location.hash = ""; }
    else if (fight?.state === "go" && (e.key === " " || e.key === "Enter")) { e.preventDefault(); if (!e.repeat) shove(); }
  });
  staffHit.addEventListener("click", poke);
  ring.addEventListener("pointerdown", e => { if (!e.target.closest("button")) shove(); });
  ring.querySelector(".quit").addEventListener("click", stopFight);
  addEventListener("hashchange", () => fight ? stopFight() : go());
  addEventListener("resize", layout);
  // おまかせボタン：作品とその他から、どれか1つを出す
  call.addEventListener("click", () => {
    const all = ["作品", "その他"].flatMap(d => FILES[d].map(f => (d === "作品" ? "works/" : "others/") + f.name.replace(".pdf", ""))).filter(r => r !== wanted());
    opener = call; pressed = true; SOUND.call(); draw();
    setTimeout(() => { pressed = false; draw(); }, 180);
    location.hash = all[Math.floor(Math.random() * all.length)];
  });
  // 給水：コップに水を入れる。いっぱいのときに押すと飲む
  tap.addEventListener("click", async () => {
    if (pouring) return;
    if (now.water > 0.9) { now.water = 0; draw(); return; }
    pouring = true; SOUND.water();
    const t0 = performance.now(), from = now.water;
    (function fill() {
      const k = calm ? 1 : Math.min(1, (performance.now() - t0) / 900);
      now.water = from + (1 - from) * k;
      if (k === 1) pouring = false;
      draw();
      if (k < 1) setTimeout(fill, 40);
    })();
  });
  $("sound").addEventListener("click", e => {
    audio = audio ? (audio.close(), null) : new (window.AudioContext || window.webkitAudioContext)();
    e.target.textContent = audio ? "音：あり" : "音：なし";
    e.target.setAttribute("aria-pressed", !!audio);
    SOUND.wood();
  });
  try { sessionStorage.removeItem("home"); } catch {}   // 記事のページの「戻る」を、この版に向ける
  layout();
  welcome().then(go);
  document.fonts.load('16px "Dot"', "れらっちょま").then(() => { letters(); draw(); });
  if (!calm) setInterval(() => { if (!document.hidden) { tick++; if (!busy) draw(); } }, 120);
})();
