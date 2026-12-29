from pathlib import Path

root = Path("app/src/main")
files = {
    "ai": root / "assets/manual-studio/js/ai.js",
    "film": root / "assets/manual-studio/js/film.js",
    "main": root / "assets/manual-studio/js/main.js",
    "kotlin": root / "java/com/hemanta/worldstudio/MainActivity.kt",
}

for key, path in files.items():
    if not path.exists():
        raise SystemExit("STOP: File missing: " + str(path))

def backup(path):
    b = Path(str(path) + ".before_manual_ai_bridge_fix")
    if not b.exists():
        b.write_text(path.read_text())

# Correct Android bridge references
for key in ("ai", "film", "main"):
    p = files[key]
    s = p.read_text()
    if "window.Android" in s:
        backup(p)
        p.write_text(s.replace("window.Android", "window.HemantaNative"))

# Inspect Kotlin structure before modifying it
p = files["kotlin"]
s = p.read_text()
print("KOTLIN IMPORTS:")
print("\n".join(s.splitlines()[:35]))
print("\nBRIDGE DECLARATIONS:")
for i, line in enumerate(s.splitlines(), 1):
    if "class GeminiBridge" in line or "fun getGeminiKey" in line or "webView" in line:
        print(f"{i}: {line}")

print("\nJS BRIDGE REFERENCES:")
for key in ("ai", "film", "main"):
    p = files[key]
    for i, line in enumerate(p.read_text().splitlines(), 1):
        if "HemantaNative" in line or "setAudio(" in line or ".gemini(" in line:
            print(f"{p}:{i}: {line.strip()}")
