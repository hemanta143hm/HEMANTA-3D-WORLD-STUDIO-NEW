from pathlib import Path
from datetime import datetime
import shutil

p=Path('app/src/main/assets/styles.css')
c=p.read_text()

if 'PATCH 17 - EASY POSE LIBRARY UI' in c:
    raise SystemExit('Patch 17 already installed.')

addition='''

/* PATCH 17 - EASY POSE LIBRARY UI */
.cl-pose-library{
 width:100%;
 box-sizing:border-box;
 min-width:0;
}

.cl-pose-heading{
 display:flex;
 align-items:center;
 justify-content:space-between;
 flex-wrap:wrap;
 gap:8px;
}

.cl-pose-stats{
 display:flex;
 flex-wrap:wrap;
 gap:7px;
}

.cl-pose-list{
 display:flex;
 flex-direction:column;
 gap:8px;
 max-height:360px;
 overflow-y:auto;
}

.cl-pose-row{
 display:flex;
 flex-wrap:wrap;
 align-items:center;
 gap:7px;
 width:100%;
 box-sizing:border-box;
 padding:9px;
 border-radius:10px;
}

.cl-pose-row span{
 flex:1 1 100%;
 min-width:0;
 font-size:12px;
 font-weight:700;
 overflow-wrap:anywhere;
}

.cl-pose-row button{
 flex:1 1 auto;
 min-width:55px;
 min-height:34px;
 padding:7px 9px;
 border-radius:8px;
 font-size:11px;
 cursor:pointer;
}

.cl-pose-library input,
.cl-pose-library select{
 width:100%;
 max-width:100%;
 min-width:0;
 box-sizing:border-box;
 min-height:40px;
 border-radius:9px;
}

.cl-pose-manage,
.cl-pose-animation-controls,
.cl-keyframe-editor{
 display:flex;
 flex-wrap:wrap;
 gap:7px;
}

.cl-pose-manage button,
.cl-pose-animation-controls button,
.cl-keyframe-editor button{
 min-height:36px;
 border-radius:8px;
}

@media(max-width:480px){
 .cl-pose-library{padding:9px}
 .cl-pose-heading{align-items:flex-start}
 .cl-pose-row{padding:8px}
 .cl-pose-row button{font-size:10px;min-height:36px}
 .cl-pose-stats span{font-size:9px}
}
'''

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
shutil.copy2(p,Path(str(p)+'.bak_patch17_'+stamp))
p.write_text(c+addition)

print('SUCCESS: Patch 17 installed.')
print('Backup:',stamp)
print('Easy responsive Pose Library UI added.')
