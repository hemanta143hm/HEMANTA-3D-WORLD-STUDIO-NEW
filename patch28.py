from pathlib import Path
from datetime import datetime
import shutil, sys

p = Path("app/src/main/assets/js/character-library.js")
s = p.read_text()

marker = "HEMANTA_DIRECTOR_AUTO_ADD_PATCH_28"
if marker in s:
    sys.exit("Patch 28 already installed.")

start = s.find("function forwardCharacterStudioImportToDirector")
end = s.find("\n  function importFile(file)", start)

if start < 0 or end < 0:
    sys.exit("Director import helper nahi mila.")

new = r"""function forwardCharacterStudioImportToDirector(file, characterName) {
    if (!file) return false;

    const frame = document.getElementById('originalManualStudioFrame');
    if (!frame) return false;

    const wanted = String(characterName || '').trim().toLowerCase();
    if (!wanted) return false;

    const guardKey = '__hemantaDirectorImport_' + wanted;
    let attempts = 0;
    let importRequested = false;

    function findAndAdd(studio) {
      const heroes = Array.isArray(studio.heroes) ? studio.heroes : [];
      const index = heroes.findIndex(h =>
        String(h?.name || '').trim().toLowerCase() === wanted
      );

      if (index < 0) return false;

      const hero = heroes[index];
      if (!hero.onMap && typeof studio.addHeroToMap === 'function') {
        studio.addHeroToMap(index);
      }
      window[guardKey] = true;
      return true;
    }

    function tryForward() {
      const studio = frame.contentWindow?.studio;

      if (!studio || typeof studio.importCharacter !== 'function') {
        attempts++;
        if (attempts < 40) setTimeout(tryForward, 300);
        else console.warn('[Director] Import API unavailable.');
        return;
      }

      if (findAndAdd(studio)) return;

      if (!importRequested) {
        importRequested = true;
        try {
          const result = studio.importCharacter(file);
          if (result === false) {
            console.warn('[Director] Import rejected.');
            return;
          }
        } catch (error) {
          console.error('[Director] Import failed:', error);
          return;
        }
      }

      attempts++;
      if (attempts < 100) {
        setTimeout(tryForward, 250);
      } else {
        console.warn('[Director] Imported character not found:', characterName);
      }
    }

    tryForward();
    return true;
  }

  // HEMANTA_DIRECTOR_AUTO_ADD_PATCH_28
"""

stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
backup = Path(str(p) + ".bak_patch28_" + stamp)
shutil.copy2(p, backup)

s = s[:start] + new + s[end:]
p.write_text(s)

print("SUCCESS: Patch 28 installed.")
print("Backup:", backup)
