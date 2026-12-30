from pathlib import Path
from datetime import datetime
import shutil

html=Path('app/src/main/assets/index.html')
js=Path('app/src/main/assets/js/character-library.js')
css=Path('app/src/main/assets/styles.css')

h=html.read_text()
j=js.read_text()
c=css.read_text()

if 'clPoseLibraryStats' in h or 'PATCH 16 - POSE STATISTICS' in j:
 raise SystemExit('Patch 16 already installed.')

anchor='id="clPoseList"'
if anchor not in h:
 raise SystemExit('Pose list anchor missing. No files changed.')

# Add statistics panel before the pose list.
pos=h.index(anchor)
start=h.rfind('<',0,pos)
stats='''<div id="clPoseLibraryStats" class="cl-pose-stats">
 <span><strong id="clPoseTotal">0</strong> Saved Poses</span>
 <span><strong id="clPoseCategories">0</strong> Categories</span>
</div>
'''
h=h[:start]+stats+h[start:]

# Add statistics updater and safely wrap existing renderer.
if 'function clRenderPoseLibrary()' not in j:
 raise SystemExit('Pose renderer function missing. No files changed.')
if 'function bindUI()' not in j:
 raise SystemExit('UI binding anchor missing. No files changed.')

wrapper='''
// PATCH 16 - POSE STATISTICS
function clUpdatePoseLibraryStats(){
 const poses=clReadPoses();
 const total=document.getElementById('clPoseTotal');
 const categories=document.getElementById('clPoseCategories');
 if(total) total.textContent=String(poses.length);
 if(categories){
  const names=new Set(poses.map(p=>String(p.category||'Custom')));
  categories.textContent=String(names.size);
 }
}
const clRenderPoseLibraryOriginal=clRenderPoseLibrary;
clRenderPoseLibrary=function(){
 clRenderPoseLibraryOriginal();
 clUpdatePoseLibraryStats();
};
'''

j=j.replace('function bindUI()',wrapper+'\nfunction bindUI()',1)

style='''
/* PATCH 16 - POSE STATISTICS */
.cl-pose-stats{
 display:flex;
 flex-wrap:wrap;
 align-items:center;
 gap:8px;
 margin:7px 0;
}
.cl-pose-stats span{
 display:inline-flex;
 align-items:center;
 gap:5px;
 padding:6px 10px;
 border-radius:8px;
 background:rgba(100,130,190,.12);
 border:1px solid rgba(130,155,210,.18);
 color:inherit;
 font-size:10px;
}
.cl-pose-stats strong{
 font-size:13px;
 font-weight:800;
}
'''

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
for p in (html,js,css):
 shutil.copy2(p,Path(str(p)+'.bak_patch16_'+stamp))

html.write_text(h)
js.write_text(j)
css.write_text(c+style)

print('SUCCESS: Patch 16 installed.')
print('Backup:',stamp)
print('Pose totals and category statistics added.')
