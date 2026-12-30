from pathlib import Path
from datetime import datetime
import shutil

p=Path('app/src/main/assets/js/character-library.js')
s=p.read_text()

old='''function clCapturePose(){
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
}'''

new='''function clCapturePose(){
 if(!selected || !selected.root) return null;
 const parts=[];
 const bones=[];
 selected.root.traverse(obj=>{
  if(obj.isBone){
   bones.push(obj);
  }
 });
 const targets=bones.length?bones:[];
 if(targets.length){
  targets.forEach(obj=>{
   parts.push({
    name:obj.name||'Bone',
    path:clObjectPath(obj,selected.root),
    p:obj.position.toArray(),
    q:obj.quaternion.toArray(),
    s:obj.scale.toArray(),
    bone:true
   });
  });
 }else{
  selected.root.traverse(obj=>{
   if(obj!==selected.root && obj.parent && !obj.isBone){
    parts.push({
     name:obj.name||'Part',
     path:clObjectPath(obj,selected.root),
     p:obj.position.toArray(),
     q:obj.quaternion.toArray(),
     s:obj.scale.toArray(),
     bone:false
    });
   }
  });
 }
 return {
  character:selected.name,
  rigged:targets.length>0,
  parts,
  createdAt:Date.now()
 };
}'''

if old not in s:
    raise SystemExit('Capture pose function not found. No files changed.')

if 'rigged:targets.length>0' in s:
    raise SystemExit('Patch 7 already installed.')

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
shutil.copy2(p,Path(str(p)+'.bak_patch7_'+stamp))

s=s.replace(old,new,1)
s=s.replace(
 'if(transform) transform.update();',
 "if(transform && typeof transform.update==='function') transform.update();"
)

p.write_text(s)
print('SUCCESS: Patch 7 installed.')
print('Backup:',stamp)
print('Rigged bone pose capture and apply support added.')
