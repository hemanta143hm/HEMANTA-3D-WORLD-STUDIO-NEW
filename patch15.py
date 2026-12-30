from pathlib import Path
from datetime import datetime
import shutil

p=Path('app/src/main/assets/styles.css')
c=p.read_text()

if 'PATCH 15 - PREMIUM POSE LIBRARY' in c:
 raise SystemExit('Patch 15 already installed.')

addition='''
/* PATCH 15 - PREMIUM POSE LIBRARY */
.cl-pose-library{
 width:100%;
 box-sizing:border-box;
 background:rgba(120,130,170,.055);
 border:1px solid rgba(150,160,200,.17);
 border-radius:12px;
 padding:12px;
 gap:10px;
}
.cl-pose-heading strong{
 font-size:12px;
 letter-spacing:1.2px;
}
.cl-pose-heading button{
 border-radius:8px;
 padding:7px 12px;
}
.cl-pose-library input,
.cl-pose-library select{
 min-height:37px;
 padding:8px 10px;
 border-radius:8px;
 border:1px solid rgba(150,160,200,.2);
 background:rgba(100,110,145,.09);
 color:inherit;
}
.cl-pose-list{
 max-height:340px;
 overflow-y:auto;
 overscroll-behavior:contain;
 padding:2px;
}
.cl-pose-row{
 display:grid;
 grid-template-columns:minmax(0,1fr) auto auto;
 align-items:center;
 gap:5px;
 padding:7px;
 border:1px solid rgba(150,160,200,.15);
 border-radius:9px;
 background:rgba(120,130,170,.07);
}
.cl-pose-row span{
 font-size:11px;
 font-weight:600;
 line-height:1.4;
 overflow-wrap:anywhere;
}
.cl-pose-row button{
 min-height:29px;
 padding:5px 8px;
 border-radius:7px;
 white-space:nowrap;
}
.cl-pose-row button:nth-last-child(2){
 grid-column:auto;
}
.cl-pose-row button:last-child{
 color:#ff8585;
}
.cl-pose-manage button,
.cl-keyframe-editor button,
.cl-pose-animation-controls button{
 border-radius:8px;
}
.cl-keyframe-track{
 scrollbar-width:thin;
}
.cl-keyframe-item{
 flex:0 0 48px;
}
@media(max-width:420px){
 .cl-pose-row{
  grid-template-columns:minmax(0,1fr) auto auto;
 }
 .cl-pose-row button{
  font-size:9px;
  padding:4px 6px;
 }
 .cl-pose-heading{
  flex-wrap:wrap;
 }
}
'''

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
shutil.copy2(p,Path(str(p)+'.bak_patch15_'+stamp))
p.write_text(c+addition)

print('SUCCESS: Patch 15 installed.')
print('Backup:',stamp)
print('Premium responsive Pose Library styling added.')
