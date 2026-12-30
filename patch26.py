from pathlib import Path
from datetime import datetime
import shutil, sys

p = Path("app/src/main/assets/js/character-library.js")
s = p.read_text()

marker = "HEMANTA_DIRECTOR_IMPORT_WAIT_PATCH_26"
if marker in s:
    sys.exit("Patch 26 already installed.")

start = s.find("// HEMANTA_DIRECTOR_AUTO_MAP_PATCH_25")
if start < 0:
    sys.exit("Patch 25 marker nahi mila.")

a = s.find("const addImportedHero = () => {", start)
b = s.find("addImportedHero();", a)

if a < 0 or b < 0:
    sys.exit("Auto-map block nahi mila.")

b += len("addImportedHero();")

replacement = r"""// HEMANTA_DIRECTOR_IMPORT_WAIT_PATCH_26
        let mapAttempts = 0;

        const addImportedHeroWhenReady = () => {
          try {
            const list = Array.isArray(studio.heroes) ? studio.heroes : [];
            const importedHero = list.find(h =>
              String(h?.name || '').trim().toLowerCase() === wanted
            );

            if (importedHero) {
              const index = list.indexOf(importedHero);
              if (typeof studio.addHeroToMap === 'function') {
                studio.addHeroToMap(index);
              }
              return;
            }

            mapAttempts++;
            if (mapAttempts < 100) {
              setTimeout(addImportedHeroWhenReady, 250);
            } else {
              console.warn('[Director] Imported character not found after waiting.');
            }
          } catch (error) {
            console.warn('[Director] Auto-map failed:', error);
          }
        };

        addImportedHeroWhenReady();"""

stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
backup = Path(str(p) + ".bak_patch26_" + stamp)
shutil.copy2(p, backup)

s = s[:a] + replacement + s[b:]
p.write_text(s)

print("SUCCESS: Patch 26 installed.")
print("Backup:", backup)
