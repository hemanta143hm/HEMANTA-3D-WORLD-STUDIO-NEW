from pathlib import Path
from datetime import datetime
import shutil, sys

p = Path("app/src/main/assets/js/character-library.js")
s = p.read_text()

marker = "HEMANTA_DIRECTOR_BRIDGE_DIAGNOSTICS_PATCH_30"
if marker in s:
    sys.exit("Patch 30 already installed.")

anchor = "function forwardCharacterStudioImportToDirector(file, characterName)"
start = s.find(anchor)
end = s.find("\n  function importFile(file)", start)

if start < 0 or end < 0:
    sys.exit("Director bridge nahi mila.")

part = s[start:end]
part = part.replace(
    "const frame = document.getElementById('originalManualStudioFrame');",
    """const frame = document.getElementById('originalManualStudioFrame');
    console.info('[HM Director Bridge] Import requested:', {
      file: file.name,
      character: characterName,
      frameFound: !!frame
    });""",
    1
)

part = part.replace(
    "window[key] = 'done';",
    """window[key] = 'done';
      console.info('[HM Director Bridge] Character ready on Director map:', characterName);""",
    1
)

part = part.replace(
    "window[key] = 'failed';\n        console.warn('[Director] Character not found:', characterName);",
    """window[key] = 'failed';
        console.error('[HM Director Bridge] Character not found:', characterName,
          'Check Director importCharacter() result and hero naming.');""",
    1
)

s = s[:start] + part + s[end:]
s += "\n// " + marker + "\n"

stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
backup = Path(str(p) + ".bak_patch30_" + stamp)
shutil.copy2(p, backup)
p.write_text(s)

print("SUCCESS: Patch 30 installed.")
print("Backup:", backup)
