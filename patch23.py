from pathlib import Path
from datetime import datetime
import re, shutil, sys

p = Path("app/src/main/assets/js/character-library.js")
if not p.exists():
    sys.exit("ERROR: character-library.js nahi mila.")

s = p.read_text()
marker = "HEMANTA_CHARACTER_IMPORT_DIRECTOR_PATCH_23"

if marker in s:
    print("Patch 23 pehle se installed hai.")
    sys.exit(0)

start = s.find("function importFile(file)")
if start < 0:
    sys.exit("ERROR: importFile(file) function nahi mila. Koi change nahi hua.")

# Function ke opening ke baad safe forwarding helper add karo.
helper = r"""
  // HEMANTA_CHARACTER_IMPORT_DIRECTOR_PATCH_23
  function forwardCharacterStudioImportToDirector(file, characterName) {
    try {
      const frame = document.getElementById('originalManualStudioFrame');
      const studio = frame?.contentWindow?.studio;

      if (!file || !studio || typeof studio.importCharacter !== 'function') {
        console.warn('[Character Studio] Director import API not ready.');
        return false;
      }

      const heroes = Array.isArray(studio.heroes) ? studio.heroes : [];
      const exists = heroes.some(h =>
        String(h?.name || '').trim().toLowerCase() ===
        String(characterName || '').trim().toLowerCase()
      );

      if (exists) {
        console.info('[Character Studio] Character already exists in Director:', characterName);
        return true;
      }

      studio.importCharacter(file);
      console.info('[Character Studio] Sent imported model to Director:', file.name);
      return true;
    } catch (error) {
      console.error('[Character Studio] Director import failed:', error);
      return false;
    }
  }
"""

# Helper ko IIFE ke andar importFile se pehle insert karo.
s = s[:start] + helper + "\n" + s[start:]

# importFile function ke successful import ke baad forwarding call add karo.
# Is point par original function ka local character variable available hota hai.
start = s.find("function importFile(file)")
end_candidates = [
    s.find("\n  function ", start + 1),
    s.find("\n function ", start + 1),
    s.find("\n}\n", start + 1)
]
end = min([x for x in end_candidates if x > start], default=-1)
if end < 0:
    sys.exit("ERROR: importFile function boundary safely identify nahi hui.")

part = s[start:end]
needle = "setStatus('Imported: '+character.name);"
if needle not in part:
    sys.exit("ERROR: import success anchor nahi mila. Koi change nahi hua.")

part = part.replace(
    needle,
    needle + "\n    forwardCharacterStudioImportToDirector(file, character.name);",
    1
)
s = s[:start] + part + s[end:]

stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
backup = Path(str(p) + ".bak_patch23_" + stamp)
shutil.copy2(p, backup)
p.write_text(s)

print("SUCCESS: Patch 23 installed.")
print("Backup:", backup)
print("Character Studio GLB/GLTF Director forwarding added.")
