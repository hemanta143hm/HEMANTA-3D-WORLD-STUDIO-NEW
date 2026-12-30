from pathlib import Path
from datetime import datetime
import shutil

p=Path('app/src/main/assets/js/character-library.js')
j=p.read_text()

bad='function bindUI(){\n clBindStudioNavigation();\n{'
good='function bindUI(){\n clBindStudioNavigation();\n'

if bad not in j:
    if good in j:
        print('Extra brace already repaired.')
    else:
        raise SystemExit('Expected Patch 18 location not found. File unchanged.')
else:
    stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
    shutil.copy2(p,Path(str(p)+'.bak_repair18_'+stamp))
    j=j.replace(bad,good,1)
    p.write_text(j)
    print('SUCCESS: Extra brace repaired.')
    print('Backup:',stamp)
