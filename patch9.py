from pathlib import Path
from datetime import datetime
import shutil

p=Path('app/src/main/assets/index.html')
s=p.read_text()

start='    <div class="cl-pose-animation-controls">'
end='    </div>\n'

blocks=[]
pos=0
while True:
    a=s.find(start,pos)
    if a<0: break
    b=s.find(end,a)
    if b<0: raise SystemExit('HTML block incomplete.')
    b+=len(end)
    blocks.append((a,b,s[a:b]))
    pos=b

if len(blocks)==1:
    print('Already fixed: only one animation control block.')
elif len(blocks)<1:
    raise SystemExit('Animation controls not found.')
else:
    stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
    shutil.copy2(p,Path(str(p)+'.bak_patch9_'+stamp))
    for a,b,_ in reversed(blocks[1:]):
        s=s[:a]+s[b:]
    p.write_text(s)
    print('SUCCESS: Duplicate controls removed.')
    print('Backup:',stamp)

