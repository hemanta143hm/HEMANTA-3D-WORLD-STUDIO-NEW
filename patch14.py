from pathlib import Path
from datetime import datetime
import shutil

hf=Path('app/src/main/assets/index.html')
cf=Path('app/src/main/assets/styles.css')
jf=Path('app/src/main/assets/js/character-library.js')

h,c,j=hf.read_text(),cf.read_text(),jf.read_text()

if 'clExportPoses' in h:
 raise SystemExit('Patch 14 already installed.')

anchor='''    <div id="clPoseList" class="cl-pose-list">'''
if h.count(anchor)!=1:
 raise SystemExit('Pose list anchor missing.')

ui='''    <div class="cl-pose-manage">
     <button type="button" class="secondary" id="clExportPoses">Export JSON</button>
     <button type="button" class="secondary" id="clImportPoses">Import JSON</button>
     <input type="file" id="clImportPoseFile" accept=".json,application/json" hidden>
    </div>
'''
h=h.replace(anchor,ui+anchor,1)

c+='''
/* Patch 14 - Pose management */
.cl-pose-manage{
 display:grid;
 grid-template-columns:1fr 1fr;
 gap:7px;
 margin:6px 0;
}
.cl-pose-manage button{min-height:32px;font-size:10px}
'''

code=r'''
function clRenamePose(index){
 const poses=clReadPoses();
 const pose=poses[index];
 if(!pose) return;
 const name=prompt('New pose name:',pose.name||'Saved Pose');
 if(name===null) return;
 const clean=name.trim().slice(0,40);
 if(!clean){
  clAppearanceStatus('Pose name empty nahi ho sakta.');
  return;
 }
 pose.name=clean;
 if(clWritePoses(poses)){
  clRenderPoseLibrary();
  clAppearanceStatus('Pose renamed: '+clean);
 }
}

function clDuplicatePose(index){
 const poses=clReadPoses();
 const pose=poses[index];
 if(!pose) return;
 const copy=JSON.parse(JSON.stringify(pose));
 copy.name=(pose.name||'Pose')+' Copy';
 copy.createdAt=Date.now();
 poses.push(copy);
 if(clWritePoses(poses)){
  clRenderPoseLibrary();
  clAppearanceStatus('Pose duplicated.');
 }
}

function clExportPoses(){
 const poses=clReadPoses();
 const blob=new Blob([JSON.stringify({
  format:'hemanta-pose-library',
  version:1,
  poses
 },null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');
 a.href=url;
 a.download='hemanta-poses-'+Date.now()+'.json';
 document.body.appendChild(a);
 a.click();
 a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
 clAppearanceStatus('Pose JSON exported.');
}

function clImportPosesFile(file){
 if(!file) return;
 const reader=new FileReader();
 reader.onload=()=>{
  try{
   const data=JSON.parse(String(reader.result||''));
   const incoming=Array.isArray(data)?data:data.poses;
   if(!Array.isArray(incoming)) throw new Error('Invalid pose file');
   const valid=incoming.filter(p=>
    p && typeof p==='object' &&
    typeof p.character==='string' &&
    Array.isArray(p.parts)
   );
   if(!valid.length) throw new Error('No valid poses');
   const existing=clReadPoses();
   const safe=valid.filter(p=>p.parts.every(x=>
    x && Array.isArray(x.path) &&
    Array.isArray(x.p) && x.p.length===3 &&
    Array.isArray(x.q) && x.q.length===4 &&
    Array.isArray(x.s) && x.s.length===3 &&
    [...x.p,...x.q,...x.s].every(Number.isFinite) &&
    x.path.every(Number.isInteger)
   ));
   if(!safe.length) throw new Error('Pose data invalid');
   const merged=existing.concat(safe);
   if(clWritePoses(merged)){
    clRenderPoseLibrary();
    clAppearanceStatus(safe.length+' poses imported.');
   }
  }catch(e){
   clAppearanceStatus('Import failed: invalid pose JSON.');
  }
 };
 reader.onerror=()=>clAppearanceStatus('File read failed.');
 reader.readAsText(file);
}

'''

anchor='function clDeletePose(index){'
if j.count(anchor)!=1:
 raise SystemExit('Pose delete function anchor missing.')
j=j.replace(anchor,code+anchor,1)

old="""  const del=document.createElement('button');
  del.type='button';
  del.className='secondary';
  del.textContent='Delete';"""

new="""  const rename=document.createElement('button');
  rename.type='button';
  rename.className='secondary';
  rename.textContent='Rename';
  rename.addEventListener('click',()=>clRenamePose(index));
  const duplicate=document.createElement('button');
  duplicate.type='button';
  duplicate.className='secondary';
  duplicate.textContent='Copy';
  duplicate.addEventListener('click',()=>clDuplicatePose(index));
  const del=document.createElement('button');
  del.type='button';
  del.className='secondary';
  del.textContent='Delete';"""

if j.count(old)!=1:
 raise SystemExit('Pose delete button anchor missing.')
j=j.replace(old,new,1)

old='''  row.append(name,apply,play,del);'''
new='''  row.append(name,apply,play,rename,duplicate,del);'''
if j.count(old)!=1:
 raise SystemExit('Pose row append anchor missing.')
j=j.replace(old,new,1)

anchor=" $('clPoseCategoryFilter')?.addEventListener('change',clRenderPoseLibrary);"
if j.count(anchor)!=1:
 raise SystemExit('Pose filter event anchor missing.')

j=j.replace(anchor,anchor+'''
 $('clExportPoses')?.addEventListener('click',clExportPoses);
 $('clImportPoses')?.addEventListener('click',()=>$('clImportPoseFile')?.click());
 $('clImportPoseFile')?.addEventListener('change',e=>{
  clImportPosesFile(e.target.files?.[0]);
  e.target.value='';
 });''',1)

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
for p in (hf,cf,jf):
 shutil.copy2(p,Path(str(p)+'.bak_patch14_'+stamp))

hf.write_text(h)
cf.write_text(c)
jf.write_text(j)

print('SUCCESS: Patch 14 installed.')
print('Backup:',stamp)
print('Rename, Duplicate, Export and Import added.')
