from pathlib import Path
from datetime import datetime
import shutil

html=Path('app/src/main/assets/index.html')
css=Path('app/src/main/assets/styles.css')
js=Path('app/src/main/assets/js/character-library.js')

h=html.read_text()
c=css.read_text()
j=js.read_text()

if 'clStudioNavigation' in h:
    raise SystemExit('Patch 18 already installed.')

anchor='id="clQuickActions"'
if anchor not in h:
    raise SystemExit('Quick Actions section not found. No files changed.')

pos=h.index(anchor)
start=h.rfind('<',0,pos)

nav='''<div id="clStudioNavigation" class="cl-studio-navigation">
 <button type="button" data-cl-target="clQuickActions">Home</button>
 <button type="button" data-cl-target="clAppearanceTools">Appearance</button>
 <button type="button" data-cl-target="clPoseLibrary">Poses</button>
 <button type="button" data-cl-target="clKeyframeTimeline">Timeline</button>
 <button type="button" data-cl-target="clTransformQuickActions">Transform</button>
</div>
'''
h=h[:start]+nav+h[start:]

style='''
/* PATCH 18 - EASY CHARACTER STUDIO NAVIGATION */
.cl-studio-navigation{
 position:sticky;
 top:0;
 z-index:20;
 display:flex;
 align-items:center;
 gap:7px;
 width:100%;
 box-sizing:border-box;
 padding:8px 2px;
 overflow-x:auto;
 overscroll-behavior-x:contain;
 background:rgba(20,24,36,.94);
 border-radius:10px;
 scrollbar-width:thin;
}
.cl-studio-navigation button{
 flex:0 0 auto;
 min-height:36px;
 padding:7px 12px;
 border:1px solid rgba(150,170,220,.22);
 border-radius:9px;
 background:rgba(110,130,180,.13);
 color:inherit;
 font-size:11px;
 font-weight:650;
 cursor:pointer;
}
.cl-studio-navigation button:active{
 transform:scale(.97);
}
.cl-studio-navigation [data-cl-active="true"]{
 background:rgba(90,135,230,.28);
 border-color:rgba(120,160,255,.55);
}
@media(max-width:480px){
 .cl-studio-navigation{gap:5px;padding:6px 2px}
 .cl-studio-navigation button{min-height:38px;padding:7px 10px}
}
'''

script='''
// PATCH 18 - EASY CHARACTER STUDIO NAVIGATION
function clBindStudioNavigation(){
 const nav=document.getElementById('clStudioNavigation');
 if(!nav || nav.dataset.bound==='true') return;
 nav.dataset.bound='true';

 nav.addEventListener('click',event=>{
  const button=event.target.closest('[data-cl-target]');
  if(!button) return;

  const target=document.getElementById(button.dataset.clTarget);
  if(!target) return;

  target.scrollIntoView({behavior:'smooth',block:'start'});

  nav.querySelectorAll('[data-cl-active]').forEach(item=>{
   item.removeAttribute('data-cl-active');
  });
  button.dataset.clActive='true';
 });
}
'''

if 'function bindUI()' not in j:
    raise SystemExit('UI binding function missing. No files changed.')

j=j.replace('function bindUI()','function bindUI(){\n clBindStudioNavigation();\n',1)

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
for p in (html,css,js):
 shutil.copy2(p,Path(str(p)+'.bak_patch18_'+stamp))

html.write_text(h)
css.write_text(c+style)
js.write_text(j+script)

print('SUCCESS: Patch 18 installed.')
print('Backup:',stamp)
print('Character Studio navigation added.')
