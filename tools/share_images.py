"""共有カードの画像（Xなどに出る絵。今の店から）と、サイトのアイコンを、まとめて作り直す。

使い方：このフォルダの1つ上で  python tools/share_images.py
必要なもの：pip install playwright  →  playwright install chromium
  images/ogp-shop.png … 共有カード（1200×630）
  images/icon-64.png、images/icon-180.png … アイコン（ブラウザーのタブ、スマホのホーム画面）。元の絵は images/icon-source.png（Twitterと同じ絵）
作ったあと、全ページの og:image とアイコンの指定に、絵の中身から決まる番号（?v=）を付ける。
"""
import functools, glob, hashlib, http.server, re, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://rerachoma.github.io/"

# カード用の姿勢：のれんの下から顔を出して、手を挙げる
POSE = ('if (window.CARD) Object.assign(p, { y: -0.36, lean: 0.24, nod: -0.24, twist: 0.12, look: 0.06, tilt: 0.04,'
        ' L: [-0.62, 0.5, -0.42], R: [0.86, 1.28, -0.4], mood: "talk" });\n    else if (visit || mad > 4) {')
ICON = """async src => {
  const img = new Image(); img.src = src; await img.decode();
  const out = (size, cut, fill) => {               // cut：まわりを切り落とす割合、fill：四隅の色
    const c = document.createElement("canvas"), g = c.getContext("2d"), k = img.width; c.width = c.height = size;
    if (fill) { g.fillStyle = fill; g.fillRect(0, 0, size, size); }
    g.imageSmoothingQuality = "high"; g.drawImage(img, k * cut, k * cut, k * (1 - cut * 2), k * (1 - cut * 2), 0, 0, size, size);
    return c.toDataURL().split(",")[1]; };
  return [out(64, 0), out(180, 0.03, "#3b2114")];
}"""


def main():
    import base64
    quiet = type("Quiet", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None})
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    code = (ROOT / "noren/noren.js").read_text(encoding="utf-8")
    assert code.count("if (visit || mad > 4) {") == 1, "noren.js の姿勢を決める行が変わっています"
    code = code.replace("if (visit || mad > 4) {", POSE)
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page(viewport={"width": 1600, "height": 900})
        page.add_init_script("window.CARD = true; try { sessionStorage.setItem('noren', '1') } catch {}")
        page.route("**/noren/noren.js*", lambda r: r.fulfill(body=code, content_type="text/javascript"))
        page.goto(f"http://127.0.0.1:{server.server_port}/")
        page.wait_for_timeout(800)
        page.click("#staff")
        page.wait_for_timeout(900)
        page.evaluate("document.getElementById('say').textContent = 'いらっしゃいませ！'")
        page.add_style_tag(content="#fuda, #paper, #call { visibility: hidden } #say { font-size: 36px; left: 770px !important; top: 440px !important; padding: 10px 24px }")
        page.wait_for_timeout(200)
        page.screenshot(path=str(ROOT / "images/ogp-shop.png"), clip={"x": 28, "y": 50, "width": 1200, "height": 630})
        for name, data in zip(("icon-64.png", "icon-180.png"), page.evaluate(ICON, "images/icon-source.png")):
            (ROOT / "images" / name).write_bytes(base64.b64decode(data))
        b.close()
    server.shutdown()

    ver = {n: hashlib.md5((ROOT / "images" / n).read_bytes()).hexdigest()[:8] for n in ("ogp-shop.png", "icon-64.png", "icon-180.png")}
    for f in [ROOT / "index.html", *map(Path, glob.glob(str(ROOT / "works/*.html")))]:
        up = "" if f.parent == ROOT else "../"
        s = f.read_bytes().decode("utf-8")
        s, a = re.subn(r'(property="og:image" content=")[^"]*', rf'\g<1>{SITE}images/ogp-shop.png?v={ver["ogp-shop.png"]}', s)
        s = re.sub(r'\s*<link rel="apple-touch-icon"[^>]*>', "", s)
        s, c = re.subn(r'<link rel="icon"[^>]*>', f'<link rel="icon" href="{up}images/icon-64.png?v={ver["icon-64.png"]}" type="image/png" sizes="64x64">\n  <link rel="apple-touch-icon" href="{up}images/icon-180.png?v={ver["icon-180.png"]}">', s)
        assert a == 1 and c == 1, f
        f.write_bytes(s.encode("utf-8"))
    print("カードとアイコンを更新しました。Xに貼るとき：", f"{SITE}?v={ver['ogp-shop.png'][:4]}")


if __name__ == "__main__":
    main()
