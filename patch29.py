from pathlib import Path
from datetime import datetime
import shutil, sys

p = Path("app/src/main/assets/js/character-library.js")
s = p.read_text()

marker = "HEMANTA_DIRECTOR_IMPORT_PENDING_PATCH_29"
if marker in s:
    sys.exit("Patch 29 already installed.")

start = s.find("function forwardCharacterStudioImportToDirector")
end = s.find("\n  function importFile(file)", start)

if start < 0 or end < 0:
    sys.exit("Director bridge function nahi mila.")

new = r"""function forwardCharacterStudioImportToDirector(file, characterName) {
    if (!file) return false;

    const frame = document.getElementById('originalManualStudioFrame');
    if (!frame) return false;

    const wanted = String(characterName || '').trim().toLowerCase();
    if (!wanted) return false;

    const key = '__hemantaDirector_' + wanted;
    if (window[key] === 'pending' || window[key] === 'done') return true;

    window[key] = 'pending';

    let attempts = 0;
    let importStarted = false;

    function locateHero(studio) {
      const heroes = Array.isArray(studio.heroes) ? studio.heroes : [];
      const index = heroes.findIndex(h =>
        String(h?.name || '').trim().toLowerCase() === wanted
      );

      if (index < 0) return false;

      const hero = heroes[index];

      if (!hero.onMap && typeof studio.addHeroToMap === 'function') {
        studio.addHeroToMap(index);
      }

      window[key] = 'done';
      return true;
    }

    function retry() {
      const studio = frame.contentWindow?.studio;

      if (!studio || typeof studio.importCharacter !== 'function') {
        attempts++;
        if (attempts < 100) setTimeout(retry, 250);
        else {
          window[key] = 'failed';
          console.warn('[Director] Import API unavailable.');
        }
        return;
      }

      if (locateHero(studio)) return;

      if (!importStarted) {
        importStarted = true;
        try {
          const result = studio.importCharacter(file);
          if (result === false) {
            window[key] = 'failed';
            console.warn('[Director] Import rejected.');
            return;
          }
        } catch (error) {
          window[key] = 'failed';
          console.error('[Director] Import failed:', error);
          return;
        }
      }

      attempts++;
      if (attempts < 100) {
        setTimeout(retry, 250);
      } else {
        window[key] = 'failed';
        console.warn('[Director] Character not found:', characterName);
      }
    }

    retry();
    return true;
  }

  // HEMANTA_DIRECTOR_IMPORT_PENDING_PATCH_29
"""

stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
backup = Path(str(p) + ".bak_patch29_" + stamp)
shutil.copy2(p, backup)

s = s[:start] + new + s[end:]
p.write_text(s)

print("SUCCESS: Patch 29 installed.")
print("Backup:", backup)
