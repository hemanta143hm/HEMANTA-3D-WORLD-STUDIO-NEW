from pathlib import Path
from datetime import datetime
import shutil

base=Path('app/src/main/assets')
html=base/'index.html'
css=base/'styles.css'
js=base/'js/character-library.js'

h,c,j=html.read_text(),css.read_text(),js.read_text()

if 'clPoseLibrary' in h or 'function clSavePose' in j:
    raise SystemExit('Patch 6 already installed.')

anchor='   <small id="clAppearanceStatus">'
if h.count(anchor)!=1:
    raise SystemExit('Appearance status anchor missing.')

ui='''   <div class="cl-pose-library" id="clPoseLibrary">
    <div class="cl-pose-heading">
     <strong>POSE LIBRARY</strong>
     <button type="button" class="primary" id="clSavePose">Save Pose</button>
    </div>
    <input id="clPoseName" type="text" maxlength="40" placeholder="Pose name (e.g. Walking)">
    <div id="clPoseList" class="cl-pose-list">
     <small>No saved poses yet.</small>
    </div>
   </div>
'''
h=h.replace(anchor,ui+anchor,1)

c+='''
/* Character Studio Patch 6 - Pose Library */
.cl-pose-library{
 display:flex;
 flex-direction:column;
 gap:8px;
 margin-top:12px;
 padding:10px;
 border:1px solid var(--border-color,rgba(255,255,255,.12));
 border-radius:10px;
}
.cl-pose-heading{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:8px;
}
.cl-pose-heading strong{font-size:11px;letter-spacing:1px}
.cl-pose-heading button{font-size:11px;min-height:32px}
.cl-pose-library input{
 width:100%;
 min-width:0;
 box-sizing:border-box;
}
.cl-pose-list{
 display:flex;
 flex-direction:column;
 gap:6px;
}
.cl-pose-row{
 display:grid;
 grid-template-columns:minmax(0,1fr) auto auto;
 gap:5px;
 align-items:center;
}
.cl-pose-row span{
 overflow:hidden;
 text-overflow:ellipsis;
 white-space:nowrap;
 font-size:11px;
}
.cl-pose-row button{font-size:10px;min-height:30px}
'''

functions=r'''
const CL_POSE_STORAGE_KEY='hemanta-character-pose-library-v1';

function clReadPoses(){
 try{
  const data=JSON.parse(localStorage.getItem(CL_POSE_STORAGE_KEY)||'[]');
  return Array.isArray(data)?data:[];
 }catch(e){return [];}
}

function clWritePoses(poses){
 try{
  localStorage.setItem(CL_POSE_STORAGE_KEY,JSON.stringify(poses));
  return true;
 }catch(e){
  clAppearanceStatus('Pose save failed: storage unavailable.');
  return false;
 }
}

function clCapturePose(){
 if(!selected || !selected.root) return null;
 const parts=[];
 selected.root.traverse(obj=>{
  if(!obj.isBone && obj!==selected.root && obj.parent){
   parts.push({
    name:obj.name||'',
    path:clObjectPath(obj,selected.root),
    p:obj.position.toArray(),
    q:obj.quaternion.toArray(),
    s:obj.scale.toArray()
   });
  }
 });
 return {
  character:selected.name,
  parts,
  createdAt:Date.now()
 };
}

function clObjectPath(obj,root){
 const path=[];
 let current=obj;
 while(current && current!==root){
  const siblings=current.parent?.children||[];
  path.unshift(siblings.indexOf(current));
  current=current.parent;
 }
 return path;
}

function clFindPoseObject(root,path){
 let current=root;
 for(const index of path||[]){
  if(!current || !current.children[index]) return null;
  current=current.children[index];
 }
 return current;
}

function clSavePose(){
 if(!selected){
  clAppearanceStatus('Pehle character select karo.');
  return;
 }
 const pose=clCapturePose();
 if(!pose) return;
 const name=$('clPoseName')?.value.trim()||('Pose '+(clReadPoses().length+1));
 pose.name=name;
 const poses=clReadPoses();
 poses.push(pose);
 if(!clWritePoses(poses)) return;
 if($('clPoseName')) $('clPoseName').value='';
 clRenderPoseLibrary();
 clAppearanceStatus('Pose saved: '+name);
}

function clApplyPose(index){
 const poses=clReadPoses();
 const pose=poses[index];
 if(!pose || !selected) return;
 if(pose.character!==selected.name){
  clAppearanceStatus('Ye pose '+pose.character+' ke liye saved hai.');
  return;
 }
 let applied=0;
 (pose.parts||[]).forEach(item=>{
  const obj=clFindPoseObject(selected.root,item.path);
  if(!obj) return;
  obj.position.fromArray(item.p);
  obj.quaternion.fromArray(item.q);
  obj.scale.fromArray(item.s);
  applied++;
 });
 selected.root.updateMatrixWorld(true);
 if(transform) transform.update();
 if(typeof syncCharacterInspector==='function') syncCharacterInspector();
 clAppearanceStatus('Pose applied: '+pose.name+' ('+applied+' parts)');
}

function clDeletePose(index){
 const poses=clReadPoses();
 if(index<0 || index>=poses.length) return;
 const removed=poses.splice(index,1)[0];
 if(clWritePoses(poses)){
  clRenderPoseLibrary();
  clAppearanceStatus('Pose deleted: '+removed.name);
 }
}

function clRenderPoseLibrary(){
 const list=$('clPoseList');
 if(!list) return;
 const poses=clReadPoses();
 list.replaceChildren();
 const matching=poses.map((pose,index)=>({pose,index}))
  .filter(item=>!selected || item.pose.character===selected.name);
 if(!matching.length){
  const empty=document.createElement('small');
  empty.textContent='No saved poses for this character.';
  list.appendChild(empty);
  return;
 }
 matching.forEach(({pose,index})=>{
  const row=document.createElement('div');
  row.className='cl-pose-row';
  const name=document.createElement('span');
  name.textContent=pose.name||'Saved Pose';
  const apply=document.createElement('button');
  apply.type='button';
  apply.className='secondary';
  apply.textContent='Apply';
  apply.addEventListener('click',()=>clApplyPose(index));
  const del=document.createElement('button');
  del.type='button';
  del.className='secondary';
  del.textContent='Delete';
  del.addEventListener('click',()=>clDeletePose(index));
  row.append(name,apply,del);
  list.appendChild(row);
 });
}

'''

anchor='function clCopyTransform(){'
if j.count(anchor)!=1:
    raise SystemExit('Pose function insertion anchor missing.')
j=j.replace(anchor,functions+anchor,1)

anchor=" $('clMirrorTransform')?.addEventListener('click',clMirrorTransform);"
if j.count(anchor)!=1:
    raise SystemExit('Pose event binding anchor missing.')
j=j.replace(anchor,anchor+'''
 $('clSavePose')?.addEventListener('click',clSavePose);
 clRenderPoseLibrary();''',1)

anchor=' selected=character;'
if j.count(anchor)!=1:
    raise SystemExit('Character selection anchor missing.')
j=j.replace(anchor,anchor+'\\n clRenderPoseLibrary();',1)

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
for p in (html,css,js):
 shutil.copy2(p,Path(str(p)+'.bak_patch6_'+stamp))

html.write_text(h)
css.write_text(c)
js.write_text(j)

print('SUCCESS: Patch 6 installed.')
print('Backup:',stamp)
print('Pose Library: Save, Apply and Delete added.')
