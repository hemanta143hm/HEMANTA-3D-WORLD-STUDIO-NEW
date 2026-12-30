from pathlib import Path
from datetime import datetime
import shutil

hf=Path('app/src/main/assets/index.html')
cf=Path('app/src/main/assets/styles.css')
jf=Path('app/src/main/assets/js/character-library.js')

h,c,j=hf.read_text(),cf.read_text(),jf.read_text()

if 'clPoseUndo' in h:
 raise SystemExit('Patch 12 already installed.')

anchor='''     <button type="button" class="secondary" id="clDeleteSelectedKeyframe">Delete Selected Frame</button>'''
if h.count(anchor)!=1:
 raise SystemExit('Timeline control anchor missing.')

h=h.replace(anchor,anchor+'''
     <div class="cl-pose-history-actions">
      <button type="button" class="secondary" id="clPoseUndo">Undo</button>
      <button type="button" class="secondary" id="clPoseRedo">Redo</button>
     </div>''',1)

c+='''
/* Patch 12 - Pose Undo Redo */
.cl-pose-history-actions{
 display:grid;
 grid-template-columns:1fr 1fr;
 gap:7px;
}
.cl-pose-history-actions button{min-height:34px}
'''

code=r'''
let clPoseHistory=[];
let clPoseHistoryIndex=-1;
let clPoseHistoryCharacter='';

function clMakeHistorySnapshot(){
 if(!selected || !selected.root) return null;
 const parts=[];
 selected.root.traverse(obj=>{
  if(obj.isBone){
   parts.push({
    path:clObjectPath(obj,selected.root),
    p:obj.position.toArray(),
    q:obj.quaternion.toArray(),
    s:obj.scale.toArray()
   });
  }
 });
 if(!parts.length){
  selected.root.traverse(obj=>{
   if(obj!==selected.root && obj.parent && !obj.isBone){
    parts.push({
     path:clObjectPath(obj,selected.root),
     p:obj.position.toArray(),
     q:obj.quaternion.toArray(),
     s:obj.scale.toArray()
    });
   }
  });
 }
 return {character:selected.name,parts};
}

function clRecordPoseHistory(){
 const snapshot=clMakeHistorySnapshot();
 if(!snapshot) return;
 if(clPoseHistoryCharacter!==selected.name){
  clPoseHistory=[];
  clPoseHistoryIndex=-1;
  clPoseHistoryCharacter=selected.name;
 }
 if(clPoseHistoryIndex<clPoseHistory.length-1){
  clPoseHistory=clPoseHistory.slice(0,clPoseHistoryIndex+1);
 }
 clPoseHistory.push(snapshot);
 if(clPoseHistory.length>30) clPoseHistory.shift();
 clPoseHistoryIndex=clPoseHistory.length-1;
}

function clRestoreHistorySnapshot(snapshot){
 if(!snapshot || !selected || snapshot.character!==selected.name) return;
 snapshot.parts.forEach(item=>{
  const obj=clFindPoseObject(selected.root,item.path);
  if(!obj) return;
  obj.position.fromArray(item.p);
  obj.quaternion.fromArray(item.q);
  obj.scale.fromArray(item.s);
 });
 selected.root.updateMatrixWorld(true);
 if(typeof syncCharacterInspector==='function') syncCharacterInspector();
}

function clPoseUndo(){
 if(clPoseHistoryIndex<=0){
  clAppearanceStatus('Undo history nahi hai.');
  return;
 }
 clPoseHistoryIndex--;
 clRestoreHistorySnapshot(clPoseHistory[clPoseHistoryIndex]);
 clAppearanceStatus('Pose undo successful.');
}

function clPoseRedo(){
 if(clPoseHistoryIndex>=clPoseHistory.length-1){
  clAppearanceStatus('Redo history nahi hai.');
  return;
 }
 clPoseHistoryIndex++;
 clRestoreHistorySnapshot(clPoseHistory[clPoseHistoryIndex]);
 clAppearanceStatus('Pose redo successful.');
}

'''

anchor='function clCapturePose(){'
if j.count(anchor)!=1:
 raise SystemExit('Pose capture anchor missing.')
j=j.replace(anchor,code+anchor,1)

# Record before direct pose changes
for anchor in [
 'function clApplyPose(index){',
 'function clApplyKeyframe(index){',
 'function clApplyDirectPose(pose){'
]:
 if j.count(anchor)!=1:
  raise SystemExit('Missing function: '+anchor)

j=j.replace(
 'function clApplyPose(index){',
 'function clApplyPose(index){\n clRecordPoseHistory();',1)
j=j.replace(
 'function clApplyKeyframe(index){',
 'function clApplyKeyframe(index){\n clRecordPoseHistory();',1)
j=j.replace(
 'function clApplyDirectPose(pose){',
 'function clApplyDirectPose(pose){\n clRecordPoseHistory();',1)

anchor=" $('clDeleteSelectedKeyframe')?.addEventListener('click',clDeleteSelectedKeyframe);"
if j.count(anchor)!=1:
 raise SystemExit('Event binding anchor missing.')

j=j.replace(anchor,anchor+'''
 $('clPoseUndo')?.addEventListener('click',clPoseUndo);
 $('clPoseRedo')?.addEventListener('click',clPoseRedo);
''',1)

# Start history with initial selected character
anchor=''' selected=character;
 clRenderPoseLibrary();'''
if j.count(anchor)!=1:
 raise SystemExit('Character selection anchor missing.')

j=j.replace(anchor,anchor+'''
 clPoseHistory=[];
 clPoseHistoryIndex=-1;
 clPoseHistoryCharacter=selected.name;
 clRecordPoseHistory();''',1)

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
for p in (hf,cf,jf):
 shutil.copy2(p,Path(str(p)+'.bak_patch12_'+stamp))

hf.write_text(h)
cf.write_text(c)
jf.write_text(j)

print('SUCCESS: Patch 12 installed.')
print('Backup:',stamp)
print('Pose Undo/Redo history added.')
