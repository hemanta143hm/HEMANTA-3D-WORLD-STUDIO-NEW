from pathlib import Path
from datetime import datetime
import shutil

base=Path('app/src/main/assets')
html=base/'index.html'
css=base/'styles.css'
js=base/'js/character-library.js'

h,c,j=html.read_text(),css.read_text(),js.read_text()

if 'clTransformQuickActions' in h:
    raise SystemExit('Patch 5 already installed.')

anchor='   <small id="clAppearanceStatus">'
if h.count(anchor)!=1:
    raise SystemExit('Appearance section anchor missing.')

ui='''   <div class="cl-transform-quick-actions" id="clTransformQuickActions">
    <button type="button" class="secondary" id="clCopyTransform">Copy Transform</button>
    <button type="button" class="secondary" id="clPasteTransform">Paste Transform</button>
    <button type="button" class="secondary" id="clMirrorTransform">Mirror X</button>
   </div>
'''
h=h.replace(anchor,ui+anchor,1)

c+='''
/* Character Studio Patch 5 - Pose tools */
.cl-transform-quick-actions{
 display:grid;
 grid-template-columns:1fr 1fr;
 gap:7px;
 width:100%;
 margin-top:5px;
}
.cl-transform-quick-actions button{
 min-height:34px;
 font-size:11px;
}
.cl-transform-quick-actions #clMirrorTransform{
 grid-column:1/-1;
}
'''

functions=r'''
let clTransformClipboard=null;

function clCopyTransform(){
 if(!selectedObject){
  clAppearanceStatus('Pehle body part select karo.');
  return;
 }
 clTransformClipboard={
  position:selectedObject.position.toArray(),
  quaternion:selectedObject.quaternion.toArray(),
  scale:selectedObject.scale.toArray()
 };
 clAppearanceStatus('Transform copied.');
}

function clPasteTransform(){
 if(!selectedObject || !clTransformClipboard){
  clAppearanceStatus('Pehle transform copy karo.');
  return;
 }
 const t=clTransformClipboard;
 selectedObject.position.fromArray(t.position);
 selectedObject.quaternion.fromArray(t.quaternion);
 selectedObject.scale.fromArray(t.scale);
 selectedObject.updateMatrixWorld(true);
 if(transform) transform.update();
 syncCharacterInspector();
 clAppearanceStatus('Transform pasted.');
}

function clMirrorTransform(){
 if(!selectedObject){
  clAppearanceStatus('Pehle body part select karo.');
  return;
 }
 selectedObject.position.x=-selectedObject.position.x;
 selectedObject.rotation.y=-selectedObject.rotation.y;
 selectedObject.rotation.z=-selectedObject.rotation.z;
 selectedObject.updateMatrixWorld(true);
 if(transform) transform.update();
 syncCharacterInspector();
 clAppearanceStatus('Selected part mirrored on X axis.');
}

'''

anchor='function clAppearanceStatus(message){'
if j.count(anchor)!=1:
    raise SystemExit('JS insertion anchor missing.')
j=j.replace(anchor,functions+anchor,1)

anchor=" $('clSaveAppearance')?.addEventListener('click',clSaveAppearance);"
if j.count(anchor)!=1:
    raise SystemExit('Event binding anchor missing.')
j=j.replace(anchor,anchor+'''
 $('clCopyTransform')?.addEventListener('click',clCopyTransform);
 $('clPasteTransform')?.addEventListener('click',clPasteTransform);
 $('clMirrorTransform')?.addEventListener('click',clMirrorTransform);''',1)

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
for p in (html,css,js):
    shutil.copy2(p,Path(str(p)+'.bak_patch5_'+stamp))

html.write_text(h)
css.write_text(c)
js.write_text(j)

print('SUCCESS: Patch 5 installed.')
print('Backup:',stamp)
print('Copy/Paste Transform and Mirror X added.')
