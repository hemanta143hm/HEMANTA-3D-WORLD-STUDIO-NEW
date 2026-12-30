from pathlib import Path
from datetime import datetime
import shutil, sys

p = Path("app/src/main/assets/js/character-library.js")
s = p.read_text()

start_marker = "// HEMANTA_CHARACTER_IMPORT_DIRECTOR_PATCH_23"
start = s.find(start_marker)
end = s.find("function importFile(file)", start)

if start < 0 or end < 0:
    sys.exit("ERROR: Patch 23 bridge nahi mila.")

new_helper = r"""// HEMANTA_CHARACTER_IMPORT_DIRECTOR_PATCH_23
  function forwardCharacterStudioImportToDirector(file, characterName) {
    if (!file) return false;

    const frame = document.getElementById('originalManualStudioFrame');
    if (!frame) return false;

    let attempts = 0;
    let sent = false;

    function tryForward() {
      if (sent) return;

      const studio = frame.contentWindow?.studio;
      if (!studio || typeof studio.importCharacter !== 'function') {
        attempts++;
        if (attempts < 30) setTimeout(tryForward, 300);
        else console.warn('[Character Studio] Director import API unavailable.');
        return;
      }

      const heroes = Array.isArray(studio.heroes) ? studio.heroes : [];
      const wanted = String(characterName || '').trim().toLowerCase();

      const exists = heroes.some(h =>
        String(h?.name || '').trim().toLowerCase() === wanted
      );

      if (exists) {
        sent = true;
        console.info('[Character Studio] Character already present in Director.');
        return;
      }

      try {
        const result = studio.importCharacter(file);
        sent = true;
        console.info('[Character Studio] Model forwarded to Director:', file.name);
        if (result === false) {
          console.warn('[Character Studio] Director rejected the model.');
        }
      } catch (error) {
        console.error('[Character Studio] Import error:', error);
      }
    }

    tryForward();
    return true;
  }

  """

s = s[:start] + new_helper + s[end:]

stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
backup = Path(str(p) + ".bak_patch24_" + stamp)
shutil.copy2(p, backup)
p.write_text(s)

print("SUCCESS: Patch 24 installed.")
print("Backup:", backup)
