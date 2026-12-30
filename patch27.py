from pathlib import Path
from datetime import datetime
import shutil, sys

p = Path("app/src/main/assets/js/character-library.js")
s = p.read_text()

marker = "HEMANTA_DIRECTOR_IMPORT_GUARD_PATCH_27"
if marker in s:
    sys.exit("Patch 27 already installed.")

start = s.find("function forwardCharacterStudioImportToDirector")
end = s.find("\n  function importFile(file)", start)

if start < 0 or end < 0:
    sys.exit("Director bridge function nahi mila.")

old = s[start:end]

new = r"""function forwardCharacterStudioImportToDirector(file, characterName) {
    if (!file) return false;

    const frame = document.getElementById('originalManualStudioFrame');
    if (!frame) return false;

    const wanted = String(characterName || '').trim().toLowerCase();
    if (!wanted) return false;

    const guardKey = '__hemantaDirectorImport_' + wanted;
    if (window[guardKey]) {
      console.info('[Director] Duplicate import prevented:', characterName);
      return true;
    }

    let attempts = 0;

    function tryForward() {
      const studio = frame.contentWindow?.studio;

      if (!studio || typeof studio.importCharacter !== 'function') {
        attempts++;
        if (attempts < 30) {
          setTimeout(tryForward, 300);
        } else {
          console.warn('[Director] Import API unavailable.');
        }
        return;
      }

      try {
        const heroes = Array.isArray(studio.heroes) ? studio.heroes : [];
        const existing = heroes.some(h =>
          String(h?.name || '').trim().toLowerCase() === wanted
        );

        if (existing) {
          window[guardKey] = true;
          return;
        }

        window[guardKey] = true;
        const result = studio.importCharacter(file);

        if (result === false) {
          delete window[guardKey];
          console.warn('[Director] Import rejected.');
          return;
        }

        console.info('[Director] Character import requested:', characterName);
      } catch (error) {
        delete window[guardKey];
        console.error('[Director] Import failed:', error);
      }
    }

    tryForward();
    return true;
  }
"""

stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
backup = Path(str(p) + ".bak_patch27_" + stamp)
shutil.copy2(p, backup)

s = s[:start] + new + s[end:]
p.write_text(s)

print("SUCCESS: Patch 27 installed.")
print("Backup:", backup)
