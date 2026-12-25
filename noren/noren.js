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

  // ===== 完食の記録（最後まで読んだ記事。見ている人のブラウザーにだけ残る） =====
  const ROUTES = ["作品", "その他"].flatMap(d => FILES[d].map(f => ({ to: (d === "作品" ? "works/" : "others/") + f.name.replace(".pdf", ""), title: f.title })));
  let eaten = [];
  try { eaten = JSON.parse(localStorage.getItem("noren-eaten")) || []; } catch {}
  function finished(route) {
    if (!eaten.includes(route)) eaten.push(route);
    try { localStorage.setItem("noren-eaten", JSON.stringify(eaten)); } catch {}
    return ROUTES.filter(x => eaten.includes(x.to)).length;
  }
  // 記事の終わりに付ける、完食のはんこと「替え玉」（次の記事。まだ読んでいないものを先に出す）
  function ending(route) {
    const i = ROUTES.findIndex(x => x.to === route), rest = [...ROUTES.slice(i + 1), ...ROUTES.slice(0, i)], next = rest.find(x => !eaten.includes(x.to)) || rest[0];
    return `<section class="fin"><p class="stamp" aria-hidden="true">完食</p><div><p role="status"></p><a href="#${next.to}">替え玉：${esc(next.title)}</a></div></section>`;
  }

  // ===== 時刻と季節（店先の空と、あいさつが変わる） =====
  function today() {
    const d = new Date(), h = d.getHours(), m = d.getMonth() + 1, day = d.getDate();
    return {
      sky: h >= 5 && h < 9 ? "morning" : h >= 9 && h < 16 ? "day" : h >= 16 && h < 18 ? "evening" : "night",
      snow: m === 12 || m <= 2, petals: (m === 3 && day >= 20) || (m === 4 && day <= 20), leaves: m === 11,
      lights: m === 12 && day <= 25, newYear: m === 1 && day <= 7,
      hello: m === 1 && day <= 7 ? "今年もよろしくお願いします！" : h >= 5 && h < 11 ? "おはようございます！" : h >= 18 || h < 5 ? "こんばんは、いらっしゃい！" : "いらっしゃいませ！",
    };
  }
  const SKY = {                                   // sky：上から下、far：となりの建物（2色）・上の線・窓、road：道・へり・へりの光・点
    night:   { sky: ["#0b1030", "#11183f", "#19224f", "#232c5c", "#333665"], far: ["#0e1330", "#131939", "#232b57", "#1b2247"], lit: 0.72, road: ["#34364c", "#5c5f7a", "#8d90ab", "#2b2d42", "#43465f"], glow: 1 },
    morning: { sky: ["#6f9fce", "#93b8d6", "#bccfd6", "#e8d9c4", "#f6d7a8"], far: ["#7f8fae", "#8c9ab6", "#c9cfdb", "#a9b7cc"], lit: 0.93, road: ["#77788a", "#a3a4b2", "#d6d5da", "#6b6c7e", "#8b8c9d"], glow: 0.4 },
    day:     { sky: ["#4d94d6", "#66a5de", "#83b8e6", "#a4cdee", "#c6e1f4"], far: ["#8ba3c0", "#9ab0ca", "#d3dfeb", "#c0d2e3"], lit: 2, road: ["#85868f", "#b0b1b8", "#dedee2", "#797a84", "#9a9ba4"], glow: 0.25 },
    evening: { sky: ["#3d3a78", "#74487f", "#b75d74", "#e8835a", "#ffb765"], far: ["#3a2d55", "#463560", "#8a5672", "#57426c"], lit: 0.6, road: ["#524a62", "#7e6c80", "#c08f86", "#463f56", "#675b76"], glow: 0.8 },
  };

  // ===== 記事の中身 =====
  function list(dir) {
    const id = dir === "作品" ? "works" : "others";
    return FILES[dir].map(f => `<a class="nori item" href="#${id}/${f.name.replace(".pdf", "")}">${eaten.includes(id + "/" + f.name.replace(".pdf", "")) ? '<span class="seal">完食</span>' : ""}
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
  let u, W, H, tall, L, R, top0, desk, cx, home, big, rim, hood, bowls = {};
  const px = n => n * u + "px";
  function layout() {
    const w = innerWidth, h = innerHeight;
    tall = h > w;
    u = Math.max(1.5, Math.floor((tall ? Math.min(w / 124, h / 215) : Math.min(w / 400, h / 225)) * 2) / 2);
    W = Math.ceil(w / u); H = Math.ceil(h / u);
    document.documentElement.style.setProperty("--u", u + "px");
    [back, front].forEach(c => { c.width = W; c.height = H; c.style.width = px(W); c.style.height = px(H); });
    const rack = tall ? 27 : 112;                 // 木札の壁の幅
    L = tall ? 4 : Math.round(Math.max(22, (W - rack) * 0.09));
    R = W - rack;
    hood = 32;                                    // 上げたすだれの下の端（のれんの丈と同じ）
    top0 = tall ? 11 : 14;                        // 開口部の上
    desk = Math.round(H * (tall ? 0.65 : 0.69));   // 机の奥の線
    if (tall) {                                   // 縦画面では、すだれを長めに残して、店の人の見える高さをそろえる
      const see = (R - L) * 0.88;
      hood = Math.round(Math.max(34, Math.min(64, desk - top0 - see)));
      const extra = Math.max(0, desk - top0 - hood - see);
      top0 += Math.round(extra * 0.5); desk -= Math.round(extra * 0.5);
    }
    cx = Math.round((L + R) / 2);
    home = tall ? Math.round(W / 2) : cx;          // 出てきた丼の中心（スマホでは画面いっぱいに出す）
    big = Math.round(tall ? W * 0.95 : Math.min((R - L) * 0.86, 250)) & ~1;
    rim = H - Math.round(big * (tall ? 0.36 : 0.27));
    bowls = {};
    scene = null; puppet = null; inside = { F: shape().v * 0.606 * 3.05 };

    document.body.classList.toggle("tall", tall);
    const across = tall ? 20 : 17, gap = tall ? 4 : 4, n = MENU.length;
    const long = tall ? Math.min(44, Math.floor((H - 10) / n) - gap) : 58;
    nav.style.flexDirection = tall ? "column" : "row";
    nav.style.gap = px(gap);
    nav.style.left = px(R + Math.round((rack - (tall ? across : across * n + gap * (n - 1))) / 2) + (tall ? 0 : 1));
    nav.style.top = px(tall ? Math.round((H - (long + gap) * n + gap) / 2) : 34);
    nav.querySelectorAll("button").forEach(b => { b.style.width = px(across); b.style.height = px(long); });

    paper.style.width = tall ? px(R - L - 6) : Math.min(380, (R - L - 60) * u) + "px";
    paper.style.left = (cx * u - parseFloat(paper.style.width) / 2) + "px";
    paper.style.top = px(desk + (tall ? 28 : 14));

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

  function wood(B, x, y, w, h, plank, seed, first = 0) {   // first：はみ出して描くときの、最初の板の番号
    const tone = ["#5e3520", "#5a321e", "#633923"];
    for (let i = first; i * plank < w; i++) {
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
  function bowl(item, w, eat = 0) {                // eat：食べた量（0〜5。6は、空の底に文字が見える）
    w = Math.max(20, Math.round(w / 2) * 2);
    const key = item.id + w + "/" + eat + blessed;
    if (bowls[key]) return bowls[key];
    const s = w / 200, rx = w / 2, ry = Math.round(w * 0.12), deep = Math.round(w * 0.36), edge = Math.max(2, Math.round(3.4 * s));
    const ri = rx - edge, rj = ry - edge * 0.8, foot = Math.max(2, Math.round(5 * s));
    const make = () => { const c = document.createElement("canvas"); c.width = w + 2; c.height = ry + deep + foot + 3; return [c, c.getContext("2d")]; };
    const [a, A] = make(), [b, C] = make(), ox = rx + 1, oy = ry + 1;
    const soup = rgb(item.soup), mix = (c, k) => c.map(v => Math.max(0, Math.min(255, v * k)));
    const inside = (dx, dy, p, q) => (dx / p) ** 2 + (dy / q) ** 2;

    const fill = 1 - 0.115 * Math.min(5, eat), low = 0.05 * eat * rj;   // 食べるほど、スープの面が下がって小さくなる
    const wet = (dx, dy, cut) => eat < 5 && inside(dx, dy - cut - low, (ri - 1.5) * fill, (rj - cut * 0.4) * fill) <= 1;
    const WET = mix(rgb("#e6dcc4"), 1), INNER = ["#efe8d6", "#ddd4c0", "#c6bca6"].map(rgb);
    const inner = (dx, dy, X, Y) => {               // 器の内がわ。スープのあった所は、少し色が付く
      const e = inside(dx, dy - rj * 0.12, ri, rj), n = Math.max(0, Math.min(1.99, (dy < 0 ? 0.9 : 0.1) + e * 0.9 - dx / ri * 0.4)), lo = Math.floor(n);
      return e < 0.3 && eat >= 5 ? WET : INNER[Math.min(2, lo + (n - lo > dither(X, Y) ? 1 : 0))];
    };
    // スープ：ふちほど濃く、左上に照明が映る
    const soupAt = (dx, dy, X, Y) => {
      const e = inside(dx, dy, ri, rj), glow = inside(dx + ri * 0.35, dy + rj * 0.3, ri * 0.5, rj * 0.45);
      const v = e > 0.86 ? 0.74 : e > 0.66 ? 0.88 : 1, up = glow < 1 ? (1 - glow) * 0.3 : 0;
      return mix(soup, v + (dither(X, Y) < up * 3 ? 0.12 : 0));
    };
    const ia = A.createImageData(a.width, a.height), ib = C.createImageData(b.width, b.height);
    const put = (img, x, y, c) => { const i = (y * img.width + x) * 4; img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255; };
    const TONE = (blessed ? ["#ffeaa0", "#f2c750", "#dba52f", "#b57f1d", "#8a5c12"] : ["#fffdf3", "#f1ebdb", "#dcd4c0", "#bfb6a1", "#9a917f"]).map(rgb), RIM = rgb(blessed ? "#fff3c0" : "#fffef8"), WALL = rgb("#cfc7b3"), DARK = rgb("#a59c87");
    for (let Y = 0; Y < a.height; Y++) for (let X = 0; X < a.width; X++) {
      const dx = X - ox + 0.5, dy = Y - oy + 0.5;
      if (inside(dx, dy, rx, ry) <= 1) {
        const drop = 2.5 * s;                             // スープの面は、ふちより少し下にある
        put(ia, X, Y, inside(dx, dy, ri, rj) > 1 ? RIM : wet(dx, dy, drop) ? soupAt(dx / fill, (dy - low) / fill, X, Y) : eat ? inner(dx, dy, X, Y) : dy < 0 ? (dy < -rj * 0.55 ? DARK : WALL) : soupAt(dx, dy, X, Y));
        if (dy > 0) put(ib, X, Y, inside(dx, dy, ri, rj) > 1 ? RIM : !eat ? soupAt(dx, dy, X, Y) : wet(dx, dy, 2.5 * s) ? soupAt(dx / fill, (dy - low) / fill, X, Y) : inner(dx, dy, X, Y));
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
    const q = Math.max(s, Math.min(0.85, w / 140));      // 小さい丼でも、模様がつぶれない大きさにする
    for (let x = -rx + 3; x < rx - 3; x++) {
      const k = (x + 0.5) / rx, yo = ry * Math.sqrt(1 - k * k), yb = deep * Math.pow(1 - Math.abs(k) ** 2.7, 0.6);
      if (yb - yo < 20 * q) continue;
      const m = ((x / q % 48) + 48) % 48, z = m < 32 ? Math.abs((m + 2) % 8 - 4) * 2 - 4 : 0;
      box(C, ox + x, oy + yo + 5 * q, 1, Math.max(1, Math.round(q)), k > 0.45 ? "#8a1d18" : "#b52c23");
      box(C, ox + x, oy + yo + (13 + z) * q, 1, Math.max(1, Math.round(2 * q)), blessed ? (k > 0.45 ? "#8a1d18" : "#b52c23") : k > 0.45 ? "#213a66" : "#31549a");
      box(C, ox + x, oy + yo + 21 * q, 1, Math.max(1, Math.round(q)), k > 0.45 ? "#8a1d18" : "#b52c23");
    }
    // 麺：スープから見えかくれする細い線
    for (let i = 0; i < (eat < 5 ? 11 - eat * 2 : 0); i++) {
      const base = (i / 10 - 0.42) * rj * 1.25;
      for (let x = -ri * 0.8; x < ri * 0.8; x++) {
        const y = low + base * fill + Math.sin(x / (9 * s) + i * 1.7) * 2 * s + Math.sin(x / (23 * s) + i) * 1.6 * s;
        if (inside(x, y - low, ri * 0.84 * fill, rj * 0.8 * fill) > 1 || noise(Math.floor(x / (13 * s)) + i * 50) < 0.42) continue;
        const c = y > 0 ? C : A;
        box(c, ox + x, oy + y + 1, 1, 1, `rgb(${mix(soup, 0.72).map(Math.round)})`);
        box(c, ox + x, oy + y, 1, 1, i % 2 ? "#f7e6ab" : "#ecd48c");
      }
    }
    // 油とねぎ
    for (let i = 0; i < 46 - Math.min(5, eat) * 8; i++) {
      const t = noise(i + 3) * 6.28, r = Math.sqrt(noise(i * 5 + 1)) * 0.84, dx = Math.cos(t) * r * ri * fill, dy = low + Math.sin(t) * r * rj * fill, c = dy > 0 ? C : A, x = ox + dx, y = oy + dy;
      if (i % 3) { box(c, x, y, 3 * s, 1, "rgba(255,240,190,0.6)"); }
      else { oval(c, x, y, 2.2 * s, 1.5 * s, "#3f7d2a"); oval(c, x, y - 0.5, 1.8 * s, 1.1 * s, "#7cbf4a"); box(c, x, y - 0.5, 1, 1, "#d8f0a8"); }
    }
    item.top.forEach((t, i) => { if (eat < [2, 4, 3][i]) TOPS[t](C, ox + [-0.54, 0.02, 0.55][i] * rx * fill, oy + low + [0.38, 0.6, 0.36][i] * ry * fill, s); });
    if (eat === 6 && w > 96) marks("ありがとう").forEach(([x, y]) => box(y < 8 ? A : C, ox - 40 + x, oy - 8 + y, 1, 1, "#b52c23"));   // 飲みほすと、底に見える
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
    const { a, b, ox, oy } = bowl(item, w, now.eat === 5 && sheet.hidden ? 6 : now.eat), px0 = Math.round(x - ox), py = Math.round(y - oy);
    return {
      shade: c => { c.save(); c.globalAlpha = 0.32; oval(c, x + w * 0.03, y + w * 0.355, w * 0.4, w * 0.05, "#1a0b05"); oval(c, x + w * 0.02, y + w * 0.36, w * 0.28, w * 0.035, "#1a0b05"); c.restore(); },
      back: c => c.drawImage(a, px0, py), front: c => c.drawImage(b, px0, py),
    };
  }

  // 今の状態。blind：すだれ（0 下りている、1 上がっている）、staff：店の人（0〜1）、bow：おじぎ、side：丼が奥に来る、push：手前に出てくる、water：コップの水
  // 勝負の相手（弱い順）。強さは battle.js の LEVEL
  const RIVALS = [
    { name: "見習い", cloth: ["#2d3b60", "#222d4b", "#43547f"], hello: "具の投げ合いで勝負だ！",   win: "まいりました…。先輩、お願いします！", lose: "へへ、まだまだですね。" },
    { name: "先輩",   cloth: ["#2f5a45", "#213f31", "#4b8266"], hello: "後輩が世話になったな。",   win: "やるじゃないか…。店長を呼んでくる！", lose: "出直してきな。" },
    { name: "店長",   cloth: ["#3a3438", "#262226", "#5e555b"], hello: "……来なさい。",             win: "見事だ。…ん？丼が光っている！",      lose: "百年早い。" },
    { name: "女神", full: "ラーメンの女神", cloth: ["#fdf3dc", "#e9b53c", "#fff8e8"], hello: "わたしはラーメンの女神。", win: "見事です。金の丼を授けましょう。", lose: "まだ麺が伸びていますよ。" },
  ];
  let jolt = 0, hail = false, mad = 0, visit = false, visitTimer = 0, fight = null, champion = false, blessed = false;   // champion：店長に勝った（金ののれん）、blessed：女神に勝った（金の丼）
  try { champion = !!localStorage.getItem("noren-champion"); blessed = !!localStorage.getItem("noren-goddess"); } catch {}
  const now = { item: null, blind: 0, staff: 0, bow: 0, side: 0, push: 0, water: 0, eat: 0 };
  const puff = [0, 0, 0, 0, 0, 0];                 // のれんの1枚ずつの、ゆれの大きさ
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

  // 照明：真ん中の上から照らし、はしほど暗くする。x0, y0 は、この絵の左上が画面のどこか
  function light(c, w, h, x0, y0) {
    const img = c.getImageData(0, 0, w, h), d = img.data, ly = desk * 0.75;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = i + x0, y = j + y0, far = Math.hypot((x - cx) / (W * 0.62), (y - ly) / (H * 0.8)), n = Math.max(0, (far - 0.35) * 5), lo = Math.floor(n), k = 1.1 - 0.105 * Math.min(6, lo + (n - lo > dither(x, y) ? 1 : 0)), p = (j * w + i) * 4;
      d[p] = Math.min(255, d[p] * k * 1.02); d[p + 1] *= k; d[p + 2] *= k * (k < 1 ? 0.97 : 1);
    }
    c.putImageData(img, 0, 0);
  }
  // 机の絵。視点がずれても足りるように、左右を MORE だけ広く描いておく
  const MORE = 64, DEEP = 24;                      // DEEP：下にも広く描く分
  let top = null;
  function drawDesk() {
    top = document.createElement("canvas"); top.width = W + MORE * 2; top.height = H - desk + DEEP;
    const B = top.getContext("2d", { willReadFrequently: true }), left = y => Math.max(-MORE, L - (y - desk) * 1.9), right = y => tall ? W + MORE : Math.min(W + MORE, R + (y - desk) * 2.2);
    B.translate(MORE, -desk);
    wood(B, 0, 0, L, H + DEEP, 16, 5, -MORE / 16);
    if (!tall) wood(B, R, 0, W - R + MORE, H + DEEP, 28, 50);
    let yy = desk, step = 8, i = 0;                // 板目の1段ごとに少し色を変え、手前ほど板を広くする
    while (yy < H + DEEP) {
      const tone = ["#80492a", "#7a4526", "#874e2e"][Math.floor(noise(i * 11 + 2) * 3)];
      for (let y = yy; y < Math.min(H + DEEP, yy + step); y++) box(B, left(y), y, right(y) - left(y), 1, y === yy ? "#55301b" : y === yy + 1 ? "#a3673f" : tone);
      for (let k = -4; k < W / 16 + 4; k++) {
        const y = yy + 2 + Math.floor(noise(i * 40 + k * 3 + 50) * (step - 3)), x = (k + noise(i * 40 + k + 20)) * 16, len = 8 + noise(k + i * 5 + 9) * 40, a = Math.max(left(y), x);
        if (y < H + DEEP) box(B, a, y, Math.max(0, Math.min(right(y), x + len) - a), 1, k % 2 ? "#6b3b20" : "#98603a");
      }
      yy += step; step += 4; i++;
    }
    for (let y = desk; y < H + DEEP; y++) {               // 壁と机のさかい目の影
      const a = left(y), b = right(y);
      if (a > -MORE) { box(B, a, y, 3, 1, "rgba(30,12,4,0.5)"); box(B, a - 1, y, 1, 1, "#331b10"); }
      if (!tall && b < W + MORE) { box(B, b - 3, y, 3, 1, "rgba(30,12,4,0.5)"); box(B, b, y, 1, 1, "#331b10"); }
    }
    light(B, top.width, top.height, -MORE, desk);
  }
  // 視点。のれんの面は動かさず、奥の厨房と手前の机だけがずれる。机は手前ほど大きく動く
  const SWAY = 0;                                 // 視点を動かす大きさ。酔わないように 0（正面に固定）にしてある。1 にすると、カーソルや指の方へ動く
  const eye = { x: 0, y: 0 }, HIGH = 1.05;
  const shiftX = y => -eye.x * (y - desk) / HIGH, shiftY = y => eye.y * (y - desk) / HIGH;
  const slip = y => { const v = Math.round(shiftX(y)); return tall ? Math.max(-3, Math.min(3, v)) : v; };   // 机の上のもの。スマホでは、木札に重ならない範囲で動かす
  function putDesk() {
    const w = tall ? R : W, k = HIGH / (HIGH + eye.y);
    for (let y = desk; y < H; y++) {
      const from = Math.min(H + DEEP - 1, desk + (y - desk) * k);
      B.drawImage(top, MORE - Math.round(shiftX(from)), Math.floor(from) - desk, w, 1, 0, y, w, 1);
    }
    if (tall) box(B, R - 3, desk, 3, H - desk, "rgba(30,12,4,0.5)");
  }
  // 机に置いたもの（注文用紙、スマホのおまかせボタン）を、机と一緒に動かす。1マス単位で動かす
  function moveDom() {
    const go = (e, y) => { const v = `translate(${px(slip(y))}, ${px(Math.round(shiftY(y)))})`; if (e.style.transform !== v) e.style.transform = v; };
    go(paper, desk + (tall ? 45 : 32)); if (tall) go(call, callAt()[1] + 18);
  }
  function drawRoom() {
    box(B, 0, 0, W, top0, "#4a2817"); box(B, 0, 0, W, 1, "#6d3f25");
    for (let i = 0; i < W / 14; i++) box(B, noise(i) * W, 2 + noise(i + 40) * (top0 - 6), 10 + noise(i + 9) * 24, 1, i % 2 ? "#3c1f12" : "#573020");
    box(B, 0, top0 - 3, W, 1, "#7d4a2c"); box(B, 0, top0 - 2, W, 2, "#24120a");
    wood(B, 0, 0, L, H, 16, 5);
    wood(B, R, 0, W - R, H, tall ? 18 : 28, 50);
    // 開口部の柱
    [L - 4, R].forEach(x => { box(B, x, top0 - 2, 4, desk - top0 + 2, "#7d4a2c"); box(B, x, top0 - 2, 1, desk - top0 + 2, "#a3673f"); box(B, x + 3, top0 - 2, 1, desk - top0 + 2, "#301a0f"); });
    if (!tall) {                                  // 木札をかける横木、給水の蛇口
      box(B, R + 5, 27, W - R - 5, 6, "#3f2314"); box(B, R + 5, 27, W - R - 5, 1, "#8f5937"); box(B, R + 5, 33, W - R - 5, 2, "rgba(20,8,2,0.5)");
      const x = R + 18, y = desk - 62;
      box(B, x + 2, y + 2, 30, 26, "rgba(20,8,2,0.5)"); box(B, x, y, 30, 26, "#8b949c"); box(B, x, y, 30, 1, "#eef2f4"); box(B, x, y, 1, 26, "#c5ccd2"); box(B, x + 29, y, 1, 26, "#5f676e"); box(B, x, y + 25, 30, 1, "#5f676e");
      [[2, 2], [26, 2], [2, 22], [26, 22]].forEach(([a, b]) => box(B, x + a, y + b, 2, 2, "#5f676e"));
      box(B, x + 9, y + 6, 12, 7, "#3b4146"); box(B, x + 9, y + 6, 12, 1, "#7d848a"); box(B, x + 12, y + 13, 6, 9, "#3b4146"); box(B, x + 12, y + 13, 1, 9, "#7d848a"); box(B, x + 11, y + 22, 8, 2, "#20252a");
    }
    light(B, W, H, 0, 0);
    drawDesk();
  }

  // 店の人の体つき。のれんの下から机までの高さに合わせて、肩幅などを決める
  function shape() {
    const v = desk - top0 - hood, half = Math.min(v * 0.41, (R - L) * 0.37);
    return { v, half, chin: top0 + hood + v * 0.17, neck: top0 + hood + v * 0.23, arm: half * 0.2 };
  }
  // 店の人は battle.js の立体モデル。今の動き（おじぎ、丼を持つ、呼ばれた、怒った）から姿勢を決める
  let puppet = null, posed = 0, gaze = [0, 0], gazeAt = -1e9, mouse = false;
  let inside = null;                              // 窓の中（厨房と店の人）の視野
  function drawInside(slide, small) {
    const w = R - L, h = desk - top0, { v } = shape(), F = v * 0.606 * 3.05, view = inside = { F, HY: h - F * HIGH / 2.5, CX: cx - L };
    if (!puppet) {
      const c = document.createElement("canvas"), shelf = HIGH - (hood + 16 - view.HY) * 4.7 / F;
      puppet = { c, ...Battle({ canvas: c, W: w, H: h, lv: 0, rival: RIVALS[0], still: { half: w / 2 / F * 2.5, shelf } }) };
    }
    if (slide > 0) return drawStaff(slide, small, view);
    puppet.draw(null, view, 0, performance.now() / 1000, eye);
    B.drawImage(puppet.c, L, top0);
  }
  function drawStaff(slide, small, view) {
    const w = R - L, h = desk - top0, { v } = shape(), F = v * 0.606 * 3.05, t = performance.now(), dt = calm ? 0 : Math.min(0.1, (t - posed) / 1000), fresh = t - posed > 500;
    posed = t;
    const { bow, side, push } = now, T = calm ? 0 : t / 1000, sway = Math.sin(T * 1.8), talking = !say.hidden, walk = 1 - slide;
    const near = t - gazeAt < 4000, look = near ? Math.max(-0.7, Math.min(0.7, (gaze[0] - cx) / (w * 0.75))) : Math.sin(T * 0.7) * Math.max(0, Math.sin(T * 0.31)) * 0.45;   // 触った方を見る。何もなければ、ときどき見回す
    const p = {
      x: (slide - 1) * (w * 0.5 / F * 3.05 + 1), L: [-0.52, 0.1 + sway * 0.01, -0.5], R: [0.52, 0.1 + sway * 0.01, -0.5],
      lean: 0.05 + sway * 0.012, twist: look * 0.25, look: look * 0.6, nod: near ? 0.06 : 0, y: sway * 0.01,
      mood: talking ? "talk" : T % 3.7 < 0.13 && T ? "blink" : "smile",
    };
    if (walk > 0.02) { p.twist = -0.7 * Math.min(1, walk * 2); p.y = Math.abs(Math.sin(slide * 12)) * 0.05; }   // 横から歩いてくる
    if (side > 0) {                                // 両手で丼を持ってきて、前へ差し出す
      const out = Math.sin(Math.min(1, push * 1.4) * Math.PI), hx = small / 2 * 2.5 / F * (1 - push * 0.3);
      if (push < 0.75) { p.L = [-hx, 0.2, -0.62 - out * 0.3]; p.R = [hx, 0.2, -0.62 - out * 0.3]; }
      p.lean = 0.08 + out * 0.3; p.look = 0; p.twist *= 0.5; p.quick = 18;
    }
    if (bow > 0) { p.lean = 0.5 * bow; p.nod = 0.3 * bow; p.look = p.twist = 0; p.L = [-0.3, 0.12, -0.32]; p.R = [0.3, 0.12, -0.32]; p.quick = 16; }
    else if (hail) { p.R = [tall ? 0.56 : 0.72, 1.12 + Math.sin(T * 13) * 0.05, -0.32]; p.tilt = -0.05; }                         // 手を挙げてあいさつ
    if (visit || mad > 4) {
      if (mad < 3) { p.R = [tall ? 0.52 : 0.66, 0.98, -0.45]; p.lean = 0.12; }
      else if (mad < 5) { p.tilt = 0.13; p.nod = 0.1; p.mood = talking ? "normal" : "smile"; }                       // 首をかしげる
      else {                                       // のれんの下から、のぞき込む
        const hot = mad > 7;
        Object.assign(p, { y: -0.4, lean: 0.3, nod: -0.28, twist: look * 0.2, look: look * 0.5, tilt: hot ? Math.sin(T * 40) * 0.02 : 0.05, L: [-0.62, 0.52, -0.42], R: [0.62, 0.52, -0.42], mood: hot ? "throw" : "normal" });
      }
    }
    if (t < jolt) p.x += Math.floor(t / 40) % 2 ? 0.02 : -0.02;
    puppet.draw(p, view, fresh ? 0 : dt, t / 1000, eye);
    B.drawImage(puppet.c, L, top0);
    if (mad > 7) drawMad(cx + v * 0.36, top0 + hood + 12);
  }
  function drawMad(x, y) {                        // 怒りマーク
    const k = Math.floor(tick / 2) % 2;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { box(B, x + a * (3 + k) - 1, y + b * (6 + k) - 1, 3, 3, "#e23b2e"); box(B, x + a * (6 + k) - 1, y + b * (3 + k) - 1, 3, 3, "#e23b2e"); box(B, x + a * (4 + k) - 1, y + b * (4 + k) - 1, 3, 3, "#e23b2e"); });
  }
  function drawBlind() {
    const { blind } = now, w = R - L, low = Math.round(top0 + hood + (desk - top0 - hood) * (1 - blind)), roll = 6 + Math.round(blind * 7), end = low - roll;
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
    const cloth = Math.min(24, Math.floor((R - L) / 6)), cols = 6, x0 = Math.round(cx - cloth * 3), near = Math.round(-eye.x * inside.F * 0.05), side = Math.floor((cloth - 16) / 2) + (cloth < 24 ? 1 : -1), long = 30, wind = now.blind > 0 && now.blind < 1 ? 2.6 : 0.9;
    box(B, x0 + 2, top0 + 4, cloth * cols, long + 1, "rgba(30,12,4,0.45)");
    for (let i = 0; i < cols; i++) for (let y = 0; y < long; y++) {
      const sway = y > 7 ? Math.round(Math.sin(tick / 5 + i * 0.9) * (y / long) * (wind + puff[i] * 3)) : 0, x = x0 + near + i * cloth + sway, Y = top0 + 2 + y;
      box(B, x, Y, cloth - 1, 1, y >= long - 2 ? N[1] : N[0]); box(B, x, Y, 1, 1, N[2]); box(B, x + cloth - 6, Y, 2, 1, N[3]); box(B, x + cloth - 3, Y, 2, 1, N[1]);
      if (glyphs) glyphs[i].forEach(([gx, gy]) => { if (gy === y - 6) box(B, x + side + gx, Y, 1, 1, N[4]); });
    }
    box(B, L, top0, R - L, 3, "#8a5630"); box(B, L, top0, R - L, 1, "#c08350"); box(B, L, top0 + 3, R - L, 1, "rgba(20,8,2,0.5)");
  }
  function drawThings() {                         // 机の上のもの：箸立て、コップ、おまかせボタン
    if (!tall) {
      const x = L + 12 + Math.round(shiftX(desk + 28)), y = desk + 9 + Math.round(shiftY(desk + 28));
      box(B, x + 3, y + 17, 18, 3, "rgba(30,12,4,0.5)");
      [2, 5, 7, 10, 12].forEach((d, i) => { box(B, x + d, y - 17 - i * 7 % 5, 2, 20, "#e6c085"); box(B, x + d + 1, y - 17 - i * 7 % 5, 1, 20, "#b58a4c"); });
      box(B, x, y, 17, 19, "#23262b"); box(B, x, y, 17, 1, "#6b727d"); box(B, x, y, 2, 19, "#454b55"); box(B, x, y + 6, 17, 6, "#a3241d"); box(B, x, y + 6, 2, 6, "#cf4a3b"); box(B, x + 13, y, 4, 19, "rgba(0,0,0,0.3)");
      const gx = R + 27 + Math.round(shiftX(desk + 22)), gy = desk + 6 + Math.round(shiftY(desk + 22));           // コップと水
      box(B, gx + 2, gy + 16, 15, 3, "rgba(30,12,4,0.5)");
      box(B, gx, gy, 13, 17, "rgba(214,232,240,0.28)");
      const h = Math.round(13 * now.water); if (h) { box(B, gx + 1, gy + 16 - h, 11, h, "rgba(128,196,224,0.75)"); box(B, gx + 1, gy + 16 - h, 11, 1, "#d8f2fb"); }
      box(B, gx, gy, 1, 17, "#e4eff4"); box(B, gx + 12, gy, 1, 17, "#a9bcc5"); box(B, gx, gy + 16, 13, 1, "#c9d9e0"); box(B, gx + 2, gy + 2, 1, 11, "rgba(255,255,255,0.8)"); box(B, gx, gy, 13, 1, "rgba(255,255,255,0.7)");
      if (pouring) { const top = desk - 38, len = gy + 16 - h - top; box(B, gx + 5, top, 3, len, "#9ad4ea"); box(B, gx + 5, top, 1, len, "#e6f8ff"); for (let i = 0; i < 3; i++) box(B, gx + 3 + noise(tick + i) * 7, gy + 13 - h - noise(tick * 3 + i) * 3, 1, 1, "#e6f8ff"); }
    }
    else {                                         // スマホでは、小さい箸立てだけ置く
      const x = L + 5 + slip(desk + 20), y = desk + 5 + Math.round(shiftY(desk + 20));
      box(B, x + 2, y + 14, 15, 3, "rgba(30,12,4,0.5)");
      [2, 5, 8, 10].forEach((d, i) => { const up = 9 + i * 5 % 4; box(B, x + d, y - up, 2, up + 3, "#e6c085"); box(B, x + d + 1, y - up, 1, up + 3, "#b58a4c"); });
      box(B, x, y, 14, 16, "#23262b"); box(B, x, y, 14, 1, "#6b727d"); box(B, x, y, 2, 16, "#454b55"); box(B, x, y + 5, 14, 5, "#a3241d"); box(B, x, y + 5, 2, 5, "#cf4a3b"); box(B, x + 11, y, 3, 16, "rgba(0,0,0,0.3)");
    }
    const [ax, ay] = callAt(), bx = ax + (tall ? slip(ay + 18) : 0), by = ay + (tall ? Math.round(shiftY(ay + 18)) : 0), d = pressed ? 2 : 0;  // おまかせボタン
    box(B, bx + 2, by + 3, 26, 21, "rgba(20,8,2,0.5)"); box(B, bx, by, 26, 21, "#2b2f36"); box(B, bx, by, 26, 1, "#6b727d"); box(B, bx, by, 1, 21, "#4a505a");
    oval(B, bx + 13, by + 12, 9, 7, "#5c0f0b"); oval(B, bx + 13, by + 9 + d, 9, 7, "#d6402f"); oval(B, bx + 12, by + 8 + d, 7, 4, "#ee6350"); oval(B, bx + 10, by + 6 + d, 3, 1.4, "#ffc1b4");
  }
  const callAt = () => tall ? [R - 29, desk + 5] : [R + 66, desk - 60];

  function draw() {
    if (!scene) {
      drawRoom();
      scene = document.createElement("canvas"); scene.width = W; scene.height = H;
      scene.getContext("2d").drawImage(back, 0, 0);
    }
    B.drawImage(scene, 0, 0);
    putDesk(); moveDom();
    F.clearRect(0, 0, W, H);
    const { item, blind, staff, side, push } = now, small = big * (tall ? 0.52 : 0.42);
    let dish = null;
    if (item && side > 0) {
      const y0 = desk - small * 0.2;
      dish = putBowl(item, L - small + (cx - L + small) * side + (home - cx) * push, y0 + (rim - y0) * push * push, small + (big - small) * push);
    }
    if (blind > 0) {
      B.save(); B.beginPath(); B.rect(L, top0, R - L, desk - top0); B.clip();
      drawInside(staff, small);
      if (dish && push === 0) { dish.back(B); dish.front(B); }
      B.restore();
    }
    drawBlind();
    drawThings();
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
    swing() { hit(520, 0.07, 0.16, 0, "sine"); },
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
  function talk(text) {
    say.textContent = text; say.hidden = !text;
    if (tall) say.style.top = px(shape().neck + shape().v * (visit && mad > 4 ? 0.42 : 0.1));   // のぞき込んだ顔にかからないようにする
  }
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
    if (deep) body.querySelector(".nori").insertAdjacentHTML("beforeend", ending(route));
    now.eat = 0;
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
    eatUp();
  }
  // 読み進めた分だけ、丼の中身が減る。最後まで読むと、完食のはんこを押す
  function eatUp() {
    const fin = body.querySelector(".fin"), max = body.scrollHeight - body.clientHeight;
    if (!fin || sheet.hidden || now.eat === 5) return;
    const end = body.scrollTop >= max - 24, n = end ? 5 : Math.min(4, Math.floor(body.scrollTop / max * 5));
    if (n <= now.eat) return;
    now.eat = n;
    if (end) {
      const count = finished(wanted());
      fin.classList.add("done");
      fin.querySelector("[role=status]").textContent = count === ROUTES.length ? `ごちそうさまでした。全${count}品、完食です！` : `ごちそうさまでした。${count}／${ROUTES.length}品 完食`;
      SOUND.wood(); SOUND.bowl();
    }
    draw();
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
          if (!item) { talk(now.eat === 5 ? "完食、ありがとうございます！" : "ありがとうございました！"); await move({ bow: 1 }, 200); await pause(420); }
          await move({ side: 0, staff: 0, bow: 0 }, 280);
        }
        now.item = item || null; now.eat = 0;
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

  // ===== 店の人を何度もタップすると、3Dの勝負（battle.js）になる =====
  const LINES = { 1: "はい、ご用ですか？", 3: "…なんでしょう？", 5: "あの、仕事中なんですが。", 8: "いいかげんにしてください！" };
  const LIMIT = 11;                                // この回数で勝負になる
  async function poke() {
    if (now.item || fight) return;
    mad++;
    jolt = performance.now() + 120; puppet?.jolt(0.16);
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
    ring.querySelector(".big").classList.remove("pop");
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
    // 今の画面と視点を渡して、そのまま勝負に入る
    const from = !lv && !fight && puppet?.man ? { ...inside, HY: inside.HY + top0 - eye.y * inside.F / 2.5, CX: inside.CX + L + eye.x * inside.F / 2.5, x: eye.x, y: HIGH + eye.y, man: structuredClone(puppet.man), cover: new Uint32Array(B.getImageData(0, 0, W, H).data.buffer) } : null;
    clearTimeout(visitTimer);
    fight?.game?.stop();
    busy = true;
    const me = fight = { lv, state: "ready" }, word = ring.querySelector(".big");
    document.body.classList.add("fighting");
    ring.hidden = false;
    ring.querySelector(".name").textContent = RIVALS[lv].name;
    show("", "");
    talk(RIVALS[lv].hello);
    SOUND.call();
    let popTimer = 0;
    me.game = Battle({
      canvas: $("arena"), W, H, lv, from, rival: RIVALS[lv], gold: champion, calm, sound: SOUND,
      tip(text) { ring.querySelector(".note").textContent = text; },
      hud(a, b) { ring.querySelector(".mine span").style.width = a * 100 + "%"; ring.querySelector(".foe span").style.width = b * 100 + "%"; },
      pop(text) { clearTimeout(popTimer); word.textContent = text; word.classList.remove("pop"); word.offsetWidth; word.classList.add("pop"); popTimer = setTimeout(() => { if (me.state === "go") word.textContent = ""; }, 700); },
      end(won) { clearTimeout(popTimer); finish(me, won); },
    });
    const beat = async (ms, title, text) => { if (fight !== me) return; show(title, text); SOUND.wood(); await new Promise(r => setTimeout(r, ms)); };
    const how = matchMedia("(hover: hover)").matches ? "飛んでくる具をクリック！（Space でも）" : "飛んでくる具をタップ！";
    if (champion && !lv && from) {                 // 店長に勝ったことがある人は、女神からも始められる
      const pick = await new Promise(done => { show("", "", ["見習いから", () => done(1)], ["女神に挑む", () => done(2)]); });
      if (fight !== me) return;
      if (pick === 2) return challenge(3);
    }
    await beat(1700, "", how);
    if (fight === me) talk("");
    await beat(650, "3", how); await beat(650, "2", how); await beat(650, "1", how);
    if (fight !== me) return;
    show("はじめ！", ""); SOUND.call();
    setTimeout(() => { if (me.state === "go" && word.textContent === "はじめ！") word.textContent = ""; }, 700);
    me.state = "go";
    me.game.begin();
  }
  function finish(me, won) {
    if (fight !== me) return;
    const foe = RIVALS[me.lv], boss = me.lv === RIVALS.length - 1, title = won ? (boss ? "全勝！" : "勝ち！") : "負け…";
    me.state = "end";
    SOUND.bowl(); if (won) SOUND.win();
    if (won && me.lv === 2) { champion = true; try { localStorage.setItem("noren-champion", "1"); } catch {} }
    if (won && boss) { blessed = true; try { localStorage.setItem("noren-goddess", "1"); } catch {} }
    talk(won ? foe.win : foe.lose);
    show(title, "");
    setTimeout(() => {                             // 連打の勢いでボタンを押さないように、少し待つ
      if (fight !== me) return;
      const quit = ["やめる", stopFight];
      show(title, "", ...(won && boss ? [["席に戻る", stopFight]] : won ? [[`${RIVALS[me.lv + 1].full || RIVALS[me.lv + 1].name}と勝負`, () => challenge(me.lv + 1)], quit] : [["もう一度", () => challenge(me.lv)], quit]));
    }, 1500);
  }
  function stopFight() {
    fight?.game?.stop();
    fight = null; busy = false; visit = true;
    ring.hidden = true;
    document.body.classList.remove("fighting");
    leave();
    staffHit.focus({ preventScroll: true });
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
    const day = today(), P = SKY[day.sky], dark = day.sky === "night", SNOW = "#eef4fb", NIGHT = P.sky.map(rgb), img = S.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {      // 夜空
      const n = Math.min(3.99, y / ground * 4), lo = Math.floor(n), k = NIGHT[Math.min(4, lo + (n - lo > dither(x, y) ? 1 : 0))], i = (y * W + x) * 4;
      img.data[i] = k[0]; img.data[i + 1] = k[1]; img.data[i + 2] = k[2]; img.data[i + 3] = 255;
    }
    S.putImageData(img, 0, 0);
    if (dark) for (let i = 0; i < 46; i++) box(S, noise(i) * W, noise(i + 60) * eave * 0.9, 1, 1, i % 3 ? "#8f9ad0" : "#ffffff");
    const mx = W * (tall ? 0.8 : 0.86), my = Math.max(16, eave * 0.3); 
    if (dark) { oval(S, mx, my, 9, 9, "#fff3c9"); oval(S, mx + 4, my - 2, 8, 8, "#10173b"); }
    else {
      const sy = day.sky === "day" ? my : Math.max(my, eave * 0.62), low = day.sky === "evening";      // 太陽と雲
      S.globalAlpha = 0.2; oval(S, mx, sy, 15, 15, "#fff3c9"); S.globalAlpha = 1; oval(S, mx, sy, 9, 9, low ? "#ffdf8a" : "#fff8dc");
      [[0.2, 0.34, 1], [0.56, 0.18, 0.7], [0.93, 0.6, 0.9]].forEach(([a, b, z]) => { const x = W * a, y = eave * b + 6, c = low ? ["#d9808a", "#f2a88c"] : ["#d5e4f0", "#ffffff"]; oval(S, x, y + 2, 17 * z, 4 * z, c[0]); oval(S, x, y, 16 * z, 4 * z, c[1]); oval(S, x - 5 * z, y - 3 * z, 7 * z, 4 * z, c[1]); oval(S, x + 5 * z, y - 4 * z, 6 * z, 5 * z, c[1]); });
    }
    for (let i = 0, x = -6; x < W; i++) {          // となりの建物
      const bw = 26 + noise(i + 5) * 30, bh = (ground - eave) * (0.5 + noise(i + 9) * 0.65);
      box(S, x, ground - bh, bw, bh, P.far[i % 2 ? 0 : 1]); box(S, x, ground - bh, bw, 1, P.far[2]); if (day.snow) box(S, x, ground - bh - 1, bw, 2, dark ? "#aab6d6" : SNOW);
      for (let a = 5; a < bw - 6; a += 9) for (let b = 7; b < bh - 8; b += 12) box(S, x + a, ground - bh + b, 4, 5, noise(i * 40 + a * 3 + b) > P.lit ? "#e8b659" : P.far[3]);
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
    if (day.snow) {                                 // 屋根に積もった雪
      for (let x = Math.round(mid - ew + 13); x < mid + ew - 13; x++) box(S, x, eave - 29, 1, 5 + Math.round(noise(Math.floor(x / 4)) * 3), SNOW);
      for (let q = 0; q < 5; q++) { const w = ew - (4 - q) * 4, y = eave - 22 + q * 5; for (let x = Math.round(mid - w); x < mid + w; x += 7) if (noise(x + q * 30) > 0.25) box(S, x, y, Math.min(7, mid + w - x), noise(x * 3 + q) > 0.5 ? 3 : 2, q < 2 ? SNOW : "#cddbee"); }
      for (let x = Math.round(mid - ew); x < mid + ew; x += 5) box(S, x, eave + 5, 1, 1 + noise(x) * 4, "#d9e8f7");   // つらら
    }
    // 看板
    const sw = 112, sx = Math.round(mid - sw / 2), sy = eave + 9;
    box(S, sx + 2, sy + 2, sw, 24, "rgba(30,12,4,0.5)"); box(S, sx, sy, sw, 24, "#7a4526"); box(S, sx, sy, sw, 1, "#c08350"); box(S, sx, sy + 23, sw, 1, "#3a1f12"); [6, 12, 18].forEach(y => box(S, sx + 2, sy + y, sw - 4, 1, "#6b3b20"));
    marks("れらっちょま").forEach(([x, y]) => { box(S, sx + 9 + x, sy + 5 + y, 1, 1, "#2a120a"); box(S, sx + 8 + x, sy + 4 + y, 1, 1, "#ffe9b5"); });
    // 道
    box(S, 0, ground, W, H - ground, P.road[0]); box(S, 0, ground, W, 4, P.road[1]); box(S, 0, ground, W, 1, P.road[2]); box(S, 0, ground + 4, W, 1, "#1d1f30");
    for (let i = 0; i < W * (H - ground) / 60; i++) box(S, noise(i + 11) * W, ground + 6 + noise(i + 300) * (H - ground - 6), 1 + noise(i) * 3, 1, P.road[i % 2 ? 3 : 4]);
    if (day.snow) for (let x = 0; x < W; x++) if (Math.abs(x - mid) > dw / 2 + 5) { const n = 2 + Math.round(noise(Math.floor(x / 5)) * 3); box(S, x, ground - n, 1, n + 3, SNOW); box(S, x, ground + 3, 1, 1, "#b9c8e0"); if (noise(x + 7) > 0.45) box(S, x, ground + 6 + noise(x + 70) * (H - ground), 2 + noise(x) * 5, 1, dark ? "#8f9cc0" : SNOW); }
    if (day.newYear) {                              // しめ縄
      for (let x = -dw / 2; x < dw / 2; x++) { const k = Math.round(2 + 2.5 * (1 - Math.abs(x) / (dw / 2))); box(S, mid + x, dy - 10 - k / 2, 1, k + 1, (Math.floor(x) + 99) % 4 < 2 ? "#e6cf8c" : "#b8984e"); }
      [-0.32, 0, 0.32].forEach(k => [0, 1, 2].forEach(j => box(S, mid + dw * k - 2 + (j % 2) * 2, dy - 8 + j * 3, 4, 3, "#fffdf6")));
    }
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
    const ground = Math.round(H * (tall ? 0.8 : 0.85)), dw = tall ? 64 : 104, dh = Math.min(tall ? 96 : 108, ground - 74), dx = Math.round(W / 2 - dw / 2), dy = ground - dh;
    const day = today(), glow = SKY[day.sky].glow, still = street(dw, dh, dx, dy, ground), word = [..."らーめん"].map(marks), men = marks("丼");
    const K = Math.max(W / dw, H / dh) * 1.25, r0 = Math.max(dw / W, dh / H), px0 = W / 2, py0 = dy + dh * 0.5, half = Math.min(W / 2 - 4, dw / 2 + (tall ? 30 : 74));
    const ease = k => k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, part = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
    let quit = false, drawn = -99; const skip = () => { quit = true; };
    gate.addEventListener("pointerdown", skip); addEventListener("keydown", skip); addEventListener("resize", skip);
    const t0 = performance.now();
    await new Promise(done => (function frame() {
      const t = performance.now() - t0, open = ease(part(t, 1100, 1750)), u = ease(part(t, 1550, 3100)), n = Math.floor(t / 110);
      if (quit || t > 3100) return done();
      if (t - drawn > 40) { drawn = t; tick = n; eye.x = -0.42 * (1 - u) * SWAY; eye.y = 0.12 * (1 - u) * SWAY; draw(); }   // 歩いて近づく間、奥行きがずれて見える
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
        if (y < H) box(V, W / 2 - w / 2, y, w, 1, `rgba(255,196,96,${(0.5 * (0.3 + glow * 0.7) * (1 - k / 26)).toFixed(2)})`);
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
        V.globalAlpha = (0.13 + 0.03 * Math.sin(n / 3)) * glow; oval(V, x, y, 23, 25, "#ff8a3c"); V.globalAlpha = 1;
        box(V, x, y - 22, 1, 8, "#2a160c"); box(V, x - 5, y - 15, 11, 3, "#1c1014"); oval(V, x, y, 11, 13, "#d8352a"); oval(V, x - 3, y - 2, 6, 9, "#f2604a"); [-8, -3, 2, 7].forEach(k => box(V, x - 9, y + k, 18, 1, "#a8221a")); box(V, x - 5, y + 13, 11, 3, "#1c1014"); box(V, x, y + 16, 1, 5, "#ffd58a");
        men.forEach(([a, b]) => box(V, x - 8 + a, y - 8 + b, 1, 1, "#fff3d6"));
      });
      for (let i = 0; i < 7; i++) { const k = (n / 24 + i / 7) % 1; box(V, W / 2 + half * 0.6 + Math.sin(n / 5 + i) * 4 + k * 6, dy - 72 - k * 38, 4 + k * 7, 4 + k * 3, `rgba(220,224,245,${(0.28 * (1 - k)).toFixed(2)})`); }   // 換気の湯気
      if (day.lights) for (let x = -half + 4, i = 0; x < half - 2; x += 8, i++) {   // 12月は軒先に電飾
        const y = dy - 38 + Math.round(Math.sin((x + half) / (half * 2) * Math.PI * 4) ** 2 * 3), on = (i + Math.floor(n / 4)) % 4 !== 0, c = ["#ff5b4a", "#ffd23e", "#58d68d", "#5fb4ff"][i % 4];
        box(V, W / 2 + x - 3, y, 8, 1, "#20303a"); if (on) { V.globalAlpha = 0.3; box(V, W / 2 + x - 1, y, 4, 5, c); V.globalAlpha = 1; } box(V, W / 2 + x, y + 1, 2, 3, on ? c : "#51606a");
      }
      if (day.snow || day.petals || day.leaves) for (let i = 0; i < W * H / 420; i++) {   // 雪、桜、落ち葉
        const q = 0.6 + noise(i + 400), y = (noise(i + 200) * H + t * 0.02 * q) % H, x = (noise(i + 500) * W + Math.sin(t / 700 + i) * 5 + t * 0.006 * q) % W;
        if (day.snow) box(V, x, y, q > 1.15 ? 2 : 1, q > 1.15 ? 2 : 1, "#ffffff");
        else if (i % 3 === 0) box(V, x, y, 2 + (Math.floor(t / 220 + i) % 2), 2, day.petals ? (i % 2 ? "#ffd3e0" : "#ffb3cb") : i % 2 ? "#d9622b" : "#e6a13a");
      }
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
    talk(today().hello);
    hail = true; await pause(900); hail = false;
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
    else if (fight?.state === "go" && (e.key === " " || e.key === "Enter")) { e.preventDefault(); if (!e.repeat) fight.game.key(); }
  });
  staffHit.addEventListener("click", poke);
  ring.addEventListener("pointerdown", e => {
    if (e.target.closest("button") || fight?.state !== "go") return;
    const a = $("arena").getBoundingClientRect();
    fight.game.tap((e.clientX - a.left) / a.width * $("arena").width, (e.clientY - a.top) / a.height * $("arena").height);
  });
  ring.querySelector(".quit").addEventListener("click", stopFight);
  addEventListener("hashchange", () => fight ? stopFight() : go());
  addEventListener("resize", layout);
  body.addEventListener("scroll", eatUp, { passive: true });
  ["pointermove", "pointerdown"].forEach(n => addEventListener(n, e => { gaze = [e.clientX / u, e.clientY / u]; gazeAt = performance.now(); mouse = e.pointerType === "mouse"; }, { passive: true }));
  addEventListener("pointermove", e => {           // のれんに触れると、その1枚がゆれる
    const y = e.clientY / u - top0, x = e.clientX / u - cx, cloth = Math.min(24, Math.floor((R - L) / 6)), i = Math.floor(x / cloth + 3);
    if (y > 0 && y < 34 && i >= 0 && i < 6 && sheet.hidden) { puff[i] = 1; if (i) puff[i - 1] = Math.max(puff[i - 1], 0.5); if (i < 5) puff[i + 1] = Math.max(puff[i + 1], 0.5); }
  }, { passive: true });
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
  layout();
  welcome().then(go);
  document.fonts.load('16px "Dot"', "れらっちょま").then(() => { letters(); draw(); });
  // 視点は、カーソルや触った所へゆっくり寄る。丼が出ている間は正面に戻す
  function follow() {
    if (!SWAY) return false;
    const t = performance.now(), open = now.blind > 0, on = (mouse || t - gazeAt < 2500) && !now.item && !fight, idle = open && !now.item ? 0.07 : 0;
    const x = on ? Math.max(-1, Math.min(1, (gaze[0] / W - 0.5) * 2)) * (tall ? 0.22 : 0.3) : Math.sin(t / 1900) * idle, y = on ? -Math.max(-1, Math.min(1, (gaze[1] / H - 0.5) * 2)) * 0.1 : 0;
    const dx = x * SWAY - eye.x, dy = y * SWAY - eye.y;
    if (Math.abs(dx) < 0.003 && Math.abs(dy) < 0.003) return false;
    eye.x += dx * 0.16; eye.y += dy * 0.16;
    return true;
  }
  // 厨房が見えている間と、視点が動いている間は、細かく描き直す
  if (!calm) setInterval(() => { if (document.hidden || fight || !gate.hidden || !sheet.hidden) return; if (follow() || now.blind > 0) draw(); }, 40);
  if (!calm) setInterval(() => { if (!document.hidden) { tick++; puff.forEach((v, i) => { puff[i] = v < 0.05 ? 0 : v * 0.88; }); if (!busy) draw(); } }, 120);
})();
