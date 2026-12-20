"""Assemble a self-contained copy for desktop downloads."""
from pathlib import Path

web = Path("web")
page = (web / "index.html").read_text(encoding="utf-8")
style = (web / "style.css").read_text(encoding="utf-8")
page = page.replace('<link rel="stylesheet" href="style.css">', f"<style>{style}</style>")
for name in ["core.js", "app.js"]:
    page = page.replace(f'<script defer src="{name}"></script>', "")
    source = (web / name).read_text(encoding="utf-8")
    page = page.replace("</body>", f"<script>{source}</script>\n</body>")
Path("dist").mkdir(exist_ok=True)
Path("dist/TXT-Splitter.html").write_text(page, encoding="utf-8")
