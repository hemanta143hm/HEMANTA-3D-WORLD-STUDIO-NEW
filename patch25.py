from pathlib import Path
from datetime import datetime
import shutil, sys

p = Path("app/src/main/assets/js/character-library.js")
s = p.read_text()

marker = "HEMANTA_DIRECTOR_AUTO_MAP_PATCH_25"
if marker in s:
    print("Patch 25 already installed.")
    sys.exit(0)

anchor = "function forwardCharacterStudioImportToDirector(file, characterName)"
start = s.find(anchor)
if start < 0:
    sys.exit("ERROR: Patch 24 helper nahi mila.")

end = s.find("\n  function importFile(file)", start)
if end < 0:
    sys.exit("ERROR: importFile boundary nahi mili.")

part = s[start:end]
old = """const result = studio.importCharacter(file);
        sent = true;
        console.info('[Character Studio] Model forwarded to Director:', file.name);"""

new = """const result = studio.importCharacter(file);
        if (result === false) {
          console.warn('[Character Studio] Director rejected the model.');
          return;
        }

        sent = true;

        // HEMANTA_DIRECTOR_AUTO_MAP_PATCH_25
        const addImportedHero = () => {
          try {
            const list = Array.isArray(studio.heroes) ? studio.heroes : [];
            const importedHero = list.find(h =>
              String(h?.name || '').trim().toLowerCase() === wanted
            );

            if (importedHero && typeof studio.addHeroToMap === 'function') {
              const index = list.indexOf(importedHero);
              studio.addHeroToMap(index);
            }
          } catch (error) {
            console.warn('[Director] Auto-map unavailable:', error);
          }
        };

        addImportedHero();
        console.info('[Character Studio] Model forwarded to Director:', file.name);"""

if old not in part:
    sys.exit("ERROR: Import success code match nahi hua.")

part = part.replace(old, new, 1)
s = s[:start] + part + s[end:]

stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
backup = Path(str(p) + ".bak_patch25_" + stamp)
shutil.copy2(p, backup)
p.write_text(s)

print("SUCCESS: Patch 25 installed.")
print("Backup:", backup)
