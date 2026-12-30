(function(){
'use strict';

const $ = id => document.getElementById(id);
const enabledKey = name => 'hm-character-enabled-v1:' + String(name).trim().toLowerCase();

let scene, camera, renderer, orbit, transform, mixer;
let clock, frameId, initialized = false;
let characters = [], selected = null, selectedObject = null;
let imported = [], clips = [], currentClip = null;
let currentTime = 0, duration = 10, playing = false;
let lastFrame = 0, transformMode = 'translate';

const partNames = ['root','body','head','arms','arms2','elbows','elbows2','wrists','wrists2','legs','legs2','knees','knees2','ankles','ankles2'];

function getRoot(item){
 return item?.root || item?.group || item?.model || item;
}

function getName(item,index){
 return item?.name || getRoot(item)?.name || ('Character '+(index+1));
}

function isEnabled(name){
 return localStorage.getItem(enabledKey(name)) !== '0';
}

function setEnabled(name,value){
 localStorage.setItem(enabledKey(name),value ? '1' : '0');
 try{
  const frame=window.parent.document.getElementById('originalManualStudioFrame');
  const studio=frame?.contentWindow?.studio;
  const heroes=studio?.heroes || [];
  const target=String(name).trim().toLowerCase();
  const index=heroes.findIndex(h=>String(h.name||'').trim().toLowerCase()===target);
  if(index>=0) studio.setCharacterEnabled(index,!!value);
 }catch(error){console.warn('Director character sync pending',error);}
}

function setStatus(message){
 if($('clStageStatus')) $('clStageStatus').textContent=message;
}

function addLights(){
 // Balanced lighting for imported GLB/GLTF character materials.
 scene.add(new THREE.HemisphereLight(0xffffff,0x667080,.85));
 const light=new THREE.DirectionalLight(0xffffff,1.15);
 light.position.set(4,8,6);
 scene.add(light);
 const fill=new THREE.DirectionalLight(0xd9e8ff,.30);
 fill.position.set(-5,3,-4);
 scene.add(fill);
}

function initStage(){
 if(initialized) return;
 const host=$('clStage');
 if(!host || !window.THREE) return;

 scene=new THREE.Scene();
 scene.background=new THREE.Color(0x252b3a);

 camera=new THREE.PerspectiveCamera(35,1,.1,1000);
 camera.position.set(0,2.1,6);

 try{
 renderer=new THREE.WebGLRenderer({
  antialias:window.devicePixelRatio<2,
  alpha:false,
  powerPreference:'high-performance'
 });
}catch(error){
 console.error('Character Library WebGL initialization failed:',error);
 const loading=$('clLoading');
 if(loading) loading.textContent='3D renderer unavailable. Check WebGL support.';
 return;
}
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
 renderer.setSize(host.clientWidth||600,host.clientHeight||450);
 host.appendChild(renderer.domElement);

 addLights();

 const Orbit=THREE.OrbitControls || window.OrbitControls;
 if(Orbit){
  orbit=new Orbit(camera,renderer.domElement);
  orbit.enableDamping=true;
  orbit.dampingFactor=.07;
  orbit.minDistance=1.5;
  orbit.maxDistance=15;
  orbit.target.set(0,1.1,0);
 }

 const Transform=THREE.TransformControls || window.TransformControls;
 if(Transform){
  try{
   transform=new Transform(camera,renderer.domElement);
   scene.add(transform.getHelper ? transform.getHelper() : transform);
   transform.addEventListener('dragging-changed',e=>{
    if(orbit) orbit.enabled=!e.value;
   });
  }catch(e){console.warn('Transform controls unavailable',e);}
 }

 clock=new THREE.Clock();

 const resize=()=>{
  if(!renderer || !host.isConnected) return;
  const w=host.clientWidth||600,h=host.clientHeight||450;
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
  renderer.setSize(w,h);
 };
 if(window.ResizeObserver){
  new ResizeObserver(resize).observe(host);
 }else{
  window.addEventListener('resize',resize);
 }

 initialized=true;
 animate();
}

function animate(){
 frameId=requestAnimationFrame(animate);
 const delta=Math.min(clock?.getDelta()||.016,.05);
 if(mixer) mixer.update(delta);
 if(playing) updatePlayback(delta);
 if(orbit) orbit.update();
 if(renderer && scene && camera) renderer.render(scene,camera);
}

function normalizeCharacter(item,index){
 const root=getRoot(item);
 if(!root || !root.isObject3D) return null;
 return {
  id:'character-'+index,
  name:getName(item,index),
  source:item,
  root,
  enabled:isEnabled(getName(item,index)),
  imported:false
 };
}

function loadBuiltIn(){
 if(!window.HemantaCharacterBuilder){
  setStatus('Character builder not found');
  return;
 }
 try{
  const list=window.HemantaCharacterBuilder.createBuiltInCharacters(scene)||[];
  characters=list.map(normalizeCharacter).filter(Boolean);
  characters.forEach(c=>{
   c.root.visible=false;
   if(!c.root.name) c.root.name=c.name;
  });
 }catch(e){
  console.error('Character creation failed',e);
  setStatus('Character loading error: '+e.message);
 }
}

function showCharacter(character){
 if(!character || !character.enabled) return;

 // Stop all previous character animations before switching.
 if(selected && selected!==character){
  clStopKeyframes();
  clStopPoseAnimation();
 }

 if(selected) selected.root.visible=false;
 selected=character;

 // Reset old character frame selection.
 clSelectedKeyframe=-1;

 // Refresh timeline for the newly selected character.
 clRenderKeyframes();
 clRenderPoseLibrary();
 clPoseHistory=[];
 clPoseHistoryIndex=-1;
 clPoseHistoryCharacter=selected.name;
 clRecordPoseHistory();
 clRestoreAppearance(selected);
 selected.root.visible=true;
 selectedObject=selected.root;
 if(transform) transform.attach(selectedObject);
 if($('clCharacterName')) $('clCharacterName').textContent=selected.name;
 setStatus('Ready • '+selected.name);
 loadClips();
 renderManager();
 frameCharacter();
}

function frameCharacter(){
 if(!selected || !selected.root) return;
 const box=new THREE.Box3().setFromObject(selected.root);
 const center=box.getCenter(new THREE.Vector3());
 const size=box.getSize(new THREE.Vector3());
 const height=Math.max(size.y,1);
 if(orbit) orbit.target.copy(center);
 camera.position.set(center.x,center.y+height*.18,center.z+height*2.8);
 camera.lookAt(center);
 if(orbit) orbit.update();
}

function allCharacters(){
 return characters.concat(imported);
}


function renderManager(){
 const list=$('clCharacterList');
 if(!list) return;

 const search=($('clSearch')?.value||'').trim().toLowerCase();
 list.innerHTML='';

 allCharacters().filter(c=>c.name.toLowerCase().includes(search)).forEach(c=>{
  const row=document.createElement('div');
  row.className='cl-character-row';
  row.dataset.imported = c.imported ? 'true' : 'false';
  if(selected===c) row.classList.add('active');
  if(!c.enabled) row.classList.add('is-disabled');

  const choose=document.createElement('button');
  choose.type='button';
  choose.className='cl-character-select';
  choose.textContent=c.name;
  choose.disabled=!c.enabled;
  choose.addEventListener('click',()=>showCharacter(c));

  const toggle=document.createElement('button');
  toggle.type='button';
  toggle.className='cl-character-enable';
  toggle.textContent=c.enabled?'ON':'OFF';

  toggle.addEventListener('click',()=>{
   c.enabled=!c.enabled;
   setEnabled(c.name,c.enabled);

   if(!c.enabled && selected===c){
    if(transform) transform.detach();
    c.root.visible=false;
    selected=null;
    selectedObject=null;
    playing=false;
    if($('clPlay')) $('clPlay').textContent='Play';
    if($('clCharacterName')) $('clCharacterName').textContent='Select Character';
    const next=allCharacters().find(item=>item.enabled);
    if(next) showCharacter(next);
    else setStatus('All characters are disabled');
   }else if(c.enabled && !selected){
    showCharacter(c);
   }

   renderManager();
  });

  row.append(choose,toggle);
  list.appendChild(row);
 });

 if(!list.children.length){
  const empty=document.createElement('div');
  empty.className='cl-empty';
  empty.textContent=search?'No matching characters':'No characters available';
  list.appendChild(empty);
 }
}


function getPart(item,part){
 const source=item?.source || item;
 const root=getRoot(item);
 if(part==='root') return root;
 const match=part.match(/^(arms|elbows|wrists|legs|knees|ankles)(2)?$/);
 if(match){
  const array=source?.[match[1]] ?? root?.[match[1]];
  return Array.isArray(array) ? (array[match[2] ? 1 : 0] || null) : null;
 }
 const value=source?.[part] ?? root?.[part];
 return value?.isObject3D ? value : null;
}


function syncCharacterInspector(){
 const o=selectedObject;
 if(!o) return;

 const values={
  clInspectorPositionX:o.position.x,
  clInspectorPositionY:o.position.y,
  clInspectorPositionZ:o.position.z,
  clInspectorRotationX:THREE.MathUtils.radToDeg(o.rotation.x),
  clInspectorRotationY:THREE.MathUtils.radToDeg(o.rotation.y),
  clInspectorRotationZ:THREE.MathUtils.radToDeg(o.rotation.z),
  clInspectorScaleX:o.scale.x,
  clInspectorScaleY:o.scale.y,
  clInspectorScaleZ:o.scale.z
 };

 Object.entries(values).forEach(([id,value])=>{
  const input=$(id);
  if(input) input.value=Number(value.toFixed(3));
 });

 let color=null;
 o.traverse?.(child=>{
  if(color || !child.isMesh) return;
  const material=Array.isArray(child.material)?child.material[0]:child.material;
  if(material?.color) color='#'+material.color.getHexString();
 });
 if(color && $('clInspectorColor')) $('clInspectorColor').value=color;
}

function applyInspectorTransform(){
 const o=selectedObject;
 if(!o) return;

 const read=id=>Number($(id)?.value);
 const ids=[
  'clInspectorPositionX','clInspectorPositionY','clInspectorPositionZ',
  'clInspectorRotationX','clInspectorRotationY','clInspectorRotationZ',
  'clInspectorScaleX','clInspectorScaleY','clInspectorScaleZ'
 ];
 if(ids.some(id=>!Number.isFinite(read(id)))) return;

 o.position.set(
  read(ids[0]),read(ids[1]),read(ids[2])
 );
 o.rotation.set(
  THREE.MathUtils.degToRad(read(ids[3])),
  THREE.MathUtils.degToRad(read(ids[4])),
  THREE.MathUtils.degToRad(read(ids[5]))
 );
 o.scale.set(
  Math.max(.01,read(ids[6])),
  Math.max(.01,read(ids[7])),
  Math.max(.01,read(ids[8]))
 );
 o.updateMatrixWorld(true);
}

function applyInspectorColor(){
 const o=selectedObject;
 const color=$('clInspectorColor')?.value;
 if(!o || !color) return;

 o.traverse?.(child=>{
  if(!child.isMesh) return;
  const materials=Array.isArray(child.material)?child.material:[child.material];
  materials.forEach(material=>{
   if(material?.color){
    material.color.set(color);
    material.needsUpdate=true;
   }
  });
 });
}



let clTransformClipboard=null;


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

function clCapturePose(){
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
 pose.category=$('clNewPoseCategory')?.value||'Custom';
 const poses=clReadPoses();
 poses.push(pose);
 if(!clWritePoses(poses)) return;
 if($('clPoseName')) $('clPoseName').value='';
 clRenderPoseLibrary();
 clAppearanceStatus('Pose saved: '+name);
}

function clApplyPose(index){
 clRecordPoseHistory();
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
 if(transform && typeof transform.update==='function') transform.update();
 if(typeof syncCharacterInspector==='function') syncCharacterInspector();
 clAppearanceStatus('Pose applied: '+pose.name+' ('+applied+' parts)');
}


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

function clDeletePose(index){
 const poses=clReadPoses();
 if(index<0 || index>=poses.length) return;
 const removed=poses.splice(index,1)[0];
 if(clWritePoses(poses)){
  clRenderPoseLibrary();
  clAppearanceStatus('Pose deleted: '+removed.name);
 }
}


let clPoseAnimationFrame=0;


const CL_KEYFRAME_STORAGE='hemanta-character-keyframes-v1';
let clKeyframes=[];
let clKeyframeFrame=0;

function clSaveKeyframes(){
 try{
  localStorage.setItem(CL_KEYFRAME_STORAGE,JSON.stringify(clKeyframes));
 }catch(e){
  clAppearanceStatus('Timeline storage unavailable.');
 }
}

function clLoadKeyframes(){
 try{
  const data=JSON.parse(localStorage.getItem(CL_KEYFRAME_STORAGE)||'[]');
  clKeyframes=Array.isArray(data)?data:[];
 }catch(e){clKeyframes=[];}
 clRenderKeyframes();
}

function clAddPoseKeyframe(){
 if(!selected){
  clAppearanceStatus('Pehle character select karo.');
  return;
 }
 const pose=clCapturePose();
 if(!pose){
  clAppearanceStatus('Pose capture nahi hua.');
  return;
 }
 const count=clKeyframes.filter(
  frame=>frame.pose?.character===selected.name
 ).length;
 clKeyframes.push({
  name:'Frame '+(count+1),
  pose
 });
 clSelectedKeyframe=clKeyframes.length-1;
 clSaveKeyframes();
 clRenderKeyframes();
 clAppearanceStatus(selected.name+' timeline: Keyframe added.');
}

let clSelectedKeyframe=-1;

function clDeleteSelectedKeyframe(){
 if(clSelectedKeyframe<0 || clSelectedKeyframe>=clKeyframes.length){
  clAppearanceStatus('Pehle timeline frame select karo.');
  return;
 }
 clStopKeyframes();
 const removed=clKeyframes.splice(clSelectedKeyframe,1)[0];
 clSelectedKeyframe=-1;
 clSaveKeyframes();
 clRenderKeyframes();
 clAppearanceStatus('Deleted: '+(removed.name||'Keyframe'));
}

function clRenderKeyframes(){
 const track=$('clKeyframeTrack');
 if(!track) return;
 track.replaceChildren();

 const matching=clKeyframes
  .map((frame,index)=>({frame,index}))
  .filter(item=>selected &&
   item.frame.pose?.character===selected.name);

 if(!matching.length){
  const empty=document.createElement('small');
  empty.textContent=selected
   ? 'No keyframes for '+selected.name+'. Add Frame to begin.'
   : 'Select a character to view its timeline.';
  track.appendChild(empty);
  return;
 }

 matching.forEach(({frame,index},visibleIndex)=>{
  const button=document.createElement('button');
  button.type='button';
  button.className='cl-keyframe-item';
  button.textContent=String(visibleIndex+1);
  button.title=frame.name||('Frame '+(visibleIndex+1));
  if(index===clSelectedKeyframe) button.classList.add('selected');
  button.addEventListener('click',()=>{
   clSelectedKeyframe=index;
   clRenderKeyframes();
   clApplyKeyframe(index);
  });
  track.appendChild(button);
 });
}

function clApplyKeyframe(index){
 clRecordPoseHistory();
 const frame=clKeyframes[index];
 if(!frame || !selected) return;
 const pose=frame.pose;
 if(pose.character!==selected.name){
  clAppearanceStatus('Keyframe doosre character ka hai.');
  return;
 }

 const previous=clReadPoses();
 const temp=previous.slice();
 temp.push(pose);
 try{
  clApplyDirectPose(pose);
 }catch(e){
  clAppearanceStatus('Keyframe apply nahi hua.');
 }
}

function clApplyDirectPose(pose){
 clRecordPoseHistory();
 (pose.parts||[]).forEach(item=>{
  const obj=clFindPoseObject(selected.root,item.path);
  if(!obj) return;
  obj.position.fromArray(item.p);
  obj.quaternion.fromArray(item.q);
  obj.scale.fromArray(item.s);
 });
 selected.root.updateMatrixWorld(true);
 if(typeof syncCharacterInspector==='function') syncCharacterInspector();
}

function clStopKeyframes(){
 if(clKeyframeFrame){
  cancelAnimationFrame(clKeyframeFrame);
  clKeyframeFrame=0;
 }
 clAppearanceStatus('Timeline stopped.');
}

function clPlayKeyframes(){
 if(!selected || clKeyframes.length<2){
  clAppearanceStatus('Playback ke liye kam se kam 2 keyframes chahiye.');
  return;
 }

 clStopKeyframes();

 const frames=clKeyframes.filter(x=>x.pose.character===selected.name);
 if(frames.length<2){
  clAppearanceStatus('Selected character ke 2 keyframes chahiye.');
  return;
 }

 const duration=Math.max(200,Math.min(10000,
  Number($('clPoseDuration')?.value||1.5)*1000
 ));
 const tracks=new Map();

 frames.forEach((frame,fi)=>{
  (frame.pose.parts||[]).forEach(item=>{
   const key=(item.path||[]).join('/');
   if(!tracks.has(key)){
    const obj=clFindPoseObject(selected.root,item.path);
    if(obj) tracks.set(key,{obj,items:[]});
   }
   tracks.get(key)?.items.push({
    position:new THREE.Vector3().fromArray(item.p),
    quaternion:new THREE.Quaternion().fromArray(item.q),
    scale:new THREE.Vector3().fromArray(item.s)
   });
  });
 });

 const usable=[...tracks.values()].filter(t=>t.items.length===frames.length);
 if(!usable.length){
  clAppearanceStatus('Matching keyframe parts nahi mile.');
  return;
 }

 const start=performance.now();
 const total=duration*(frames.length-1);

 function tick(now){
  const progress=Math.min(1,(now-start)/total);
  const segment=Math.min(frames.length-2,Math.floor(progress*(frames.length-1)));
  const local=Math.min(1,progress*(frames.length-1)-segment);
  const t=local*local*(3-2*local);

  usable.forEach(track=>{
   const a=track.items[segment];
   const b=track.items[segment+1];
   track.obj.position.lerpVectors(a.position,b.position,t);
   track.obj.quaternion.slerpQuaternions(a.quaternion,b.quaternion,t);
   track.obj.scale.lerpVectors(a.scale,b.scale,t);
  });

  selected.root.updateMatrixWorld(true);

  if(progress<1){
   clKeyframeFrame=requestAnimationFrame(tick);
  }else{
   clKeyframeFrame=0;
   if(typeof syncCharacterInspector==='function') syncCharacterInspector();
   clAppearanceStatus('Timeline playback complete.');
  }
 }

 clAppearanceStatus('Playing keyframe timeline.');
 clKeyframeFrame=requestAnimationFrame(tick);
}

function clClearKeyframes(){
 if(!selected){
  clAppearanceStatus('Pehle character select karo.');
  return;
 }
 clStopKeyframes();

 const before=clKeyframes.length;
 clKeyframes=clKeyframes.filter(
  frame=>frame.pose?.character!==selected.name
 );
 const removed=before-clKeyframes.length;

 clSelectedKeyframe=-1;
 clSaveKeyframes();
 clRenderKeyframes();
 clAppearanceStatus(
  selected.name+' timeline cleared. '+removed+' frames removed.'
 );
}

function clStopPoseAnimation(){
 if(clPoseAnimationFrame){
  cancelAnimationFrame(clPoseAnimationFrame);
  clPoseAnimationFrame=0;
 }
 clAppearanceStatus('Pose animation stopped.');
}

function clPlayPose(index){
 const poses=clReadPoses();
 const pose=poses[index];

 if(!pose || !selected){
  clAppearanceStatus('Character ya saved pose available nahi hai.');
  return;
 }

 if(pose.character!==selected.name){
  clAppearanceStatus('Ye pose '+pose.character+' ke liye saved hai.');
  return;
 }

 clStopPoseAnimation();

 const tracks=[];
 (pose.parts||[]).forEach(item=>{
  const obj=clFindPoseObject(selected.root,item.path);
  if(!obj) return;

  tracks.push({
   obj,
   startPosition:obj.position.clone(),
   startQuaternion:obj.quaternion.clone(),
   startScale:obj.scale.clone(),
   targetPosition:new THREE.Vector3().fromArray(item.p),
   targetQuaternion:new THREE.Quaternion().fromArray(item.q),
   targetScale:new THREE.Vector3().fromArray(item.s)
  });
 });

 if(!tracks.length){
  clAppearanceStatus('Is pose ke matching parts nahi mile.');
  return;
 }

 const input=$('clPoseDuration');
 let duration=Number(input?.value||1.5);
 if(!Number.isFinite(duration)) duration=1.5;
 duration=Math.max(0.2,Math.min(10,duration))*1000;

 const startTime=performance.now();

 function frame(now){
  const raw=Math.min(1,(now-startTime)/duration);
  const t=raw*raw*(3-2*raw);

  tracks.forEach(track=>{
   track.obj.position.lerpVectors(
    track.startPosition,track.targetPosition,t
   );
   track.obj.quaternion.slerpQuaternions(
    track.startQuaternion,track.targetQuaternion,t
   );
   track.obj.scale.lerpVectors(
    track.startScale,track.targetScale,t
   );
  });

  selected.root.updateMatrixWorld(true);

  if(raw<1){
   clPoseAnimationFrame=requestAnimationFrame(frame);
  }else{
   clPoseAnimationFrame=0;
   if(typeof syncCharacterInspector==='function'){
    syncCharacterInspector();
   }
   clAppearanceStatus('Pose animation complete: '+pose.name);
  }
 }

 clAppearanceStatus('Playing pose: '+pose.name);
 clPoseAnimationFrame=requestAnimationFrame(frame);
}

function clRenderPoseLibrary(){
 const list=$('clPoseList');
 if(!list) return;
 const poses=clReadPoses();
 list.replaceChildren();
 const category=$('clPoseCategoryFilter')?.value||'All';
 const search=($('clPoseSearch')?.value||'').trim().toLowerCase();
 const matching=poses.map((pose,index)=>({pose,index}))
  .filter(item=>!selected || item.pose.character===selected.name)
  .filter(item=>category==='All' || (item.pose.category||'Custom')===category)
  .filter(item=>(item.pose.name||'').toLowerCase().includes(search));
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
  name.textContent=(pose.name||'Saved Pose')+' · '+(pose.category||'Custom');
  const apply=document.createElement('button');
  apply.type='button';
  apply.className='secondary';
  apply.textContent='Apply';
  apply.addEventListener('click',()=>clApplyPose(index));
  const play=document.createElement('button');
  play.type='button';
  play.className='primary';
  play.textContent='Play';
  play.addEventListener('click',()=>clPlayPose(index));
  const rename=document.createElement('button');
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
  del.textContent='Delete';
  del.addEventListener('click',()=>clDeletePose(index));
  row.append(name,apply,play,rename,duplicate,del);
  list.appendChild(row);
 });
}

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
 if(transform && typeof transform.update==='function') transform.update();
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
 if(transform && typeof transform.update==='function') transform.update();
 syncCharacterInspector();
 clAppearanceStatus('Selected part mirrored on X axis.');
}

function clAppearanceStatus(message){
 const el=$('clAppearanceStatus');
 if(el) el.textContent=message;
 setStatus(message);
}

function clMeshMaterials(root,callback){
 let index=0;
 root?.traverse?.(node=>{
  if(!node.isMesh) return;
  const materials=Array.isArray(node.material)?node.material:[node.material];
  callback(node,materials,index++);
 });
}

function clAppearanceKey(character){
 return 'hemanta-character-appearance-v1:'+String(character?.name||'character');
}

function clReadAppearance(character){
 try{return JSON.parse(localStorage.getItem(clAppearanceKey(character))||'null');}
 catch(e){return null;}
}

function clRestoreAppearance(character){
 const saved=clReadAppearance(character);
 if(!saved || !Array.isArray(saved.meshes)) return;
 clMeshMaterials(character.root,(mesh,materials,index)=>{
  const record=saved.meshes[index];
  if(!record || !Array.isArray(record.colors)) return;
  materials.forEach((material,i)=>{
   const color=record.colors[i];
   if(color && material?.color){
    material.color.set(color);
    material.needsUpdate=true;
   }
  });
 });
}

function clSaveAppearance(){
 if(!selected){clAppearanceStatus('Pehle character select karo.');return;}
 const meshes=[];
 clMeshMaterials(selected.root,(mesh,materials,index)=>{
  meshes[index]={
   name:mesh.name||'',
   colors:materials.map(m=>m?.color?'#'+m.color.getHexString():null)
  };
 });
 try{
  localStorage.setItem(clAppearanceKey(selected),
   JSON.stringify({version:1,name:selected.name,meshes}));
  clAppearanceStatus('Appearance saved: '+selected.name);
 }catch(e){
  clAppearanceStatus('Save failed: storage full ya unavailable.');
 }
}

function applyClAppearancePreset(kind){
 if(!selected){clAppearanceStatus('Pehle character select karo.');return;}
 const color=$(kind==='skin'?'clSkinColor':'clHairColor')?.value;
 if(!color) return;

 const matcher=kind==='skin'
  ? /(skin|face|head|body|neck|arm|hand|leg|foot|ear)/i
  : /(hair|brow|beard|mustache|moustache|fringe|bang)/i;

 let changed=0;
 clMeshMaterials(selected.root,(mesh,materials)=>{
  const names=[];
  let node=mesh;
  while(node && node!==selected.root){
   if(node.name) names.push(node.name);
   node=node.parent;
  }
  if(!matcher.test(names.join(' '))) return;

  materials.forEach(material=>{
   if(material?.color){
    material.color.set(color);
    material.needsUpdate=true;
    changed++;
   }
  });
 });

 clAppearanceStatus(changed
  ? `${kind==='skin'?'Skin':'Hair'} color applied to ${changed} material(s).`
  : `Matching ${kind} meshes nahi mile. Model mesh names check karo.`);
}

function clResetSelectedPart(){
 if(!selectedObject){
  clAppearanceStatus('Pehle character/body part select karo.');
  return;
 }
 const base=selectedObject.userData?.clOriginalTransform;
 if(!base){
  clAppearanceStatus('Original state available nahi hai.');
  return;
 }
 selectedObject.position.fromArray(base.position);
 selectedObject.quaternion.fromArray(base.quaternion);
 selectedObject.scale.fromArray(base.scale);
 selectedObject.updateMatrixWorld(true);
 if(transform && typeof transform.update==='function') transform.update();
 syncCharacterInspector();
 clAppearanceStatus('Selected part reset ho gaya.');
}

function clCapturePartBaseline(object){
 if(!object || object.userData?.clOriginalTransform) return;
 object.userData.clOriginalTransform={
  position:object.position.toArray(),
  quaternion:object.quaternion.toArray(),
  scale:object.scale.toArray()
 };
}

function selectPart(){
 if(!selected) return;
 const part=$('clBodyPart')?.value||'root';
 const source=selected.source;
 let object=getPart(source,part);
 if(!object && part!=='root') object=getPart(selected,part);
 selectedObject=object||selected.root;
 clCapturePartBaseline(selectedObject);
 if(transform){
  transform.attach(selectedObject);
  transform.setMode(transformMode);
 }
 syncCharacterInspector();
}

function setTransformMode(mode){
 transformMode=mode;
 if(transform) transform.setMode(mode);
 if($('clTransformToggle')) $('clTransformToggle').textContent='Mode: '+mode;
}

function snapshot(){
 const result={};
 if(!selected) return result;

 partNames.forEach(part=>{
  const object=getPart(selected.source,part)||getPart(selected,part);
  if(!object) return;
  result[part]={
   position:object.position.toArray(),
   quaternion:object.quaternion.toArray(),
   scale:object.scale.toArray()
  };
 });

 // Save every imported GLB/GLTF skeleton bone.
 selected.root.traverse(obj=>{
  if(!obj.isBone) return;
  const path=clObjectPath(obj,selected.root);
  const key='__bone__'+path.join('.');
  result[key]={
   position:obj.position.toArray(),
   quaternion:obj.quaternion.toArray(),
   scale:obj.scale.toArray()
  };
 });

 return result;
}

function applySnapshot(data){
 if(!selected || !data) return;

 Object.keys(data).forEach(part=>{
  let object=null;

  if(part.startsWith('__bone__')){
   const path=part.slice(8).split('.').map(Number);
   object=clFindPoseObject(selected.root,path);
  }else{
   object=getPart(selected.source,part)||getPart(selected,part);
  }

  const state=data[part];
  if(!object || !state) return;

  if(state.position) object.position.fromArray(state.position);
  if(state.quaternion) object.quaternion.fromArray(state.quaternion);
  if(state.scale) object.scale.fromArray(state.scale);
 });
}

function interpolate(a,b,t){
 const out={};
 Object.keys(a||{}).forEach(part=>{
  if(!b?.[part]){out[part]=a[part];return;}
  const av=a[part],bv=b[part];
  const pos=new THREE.Vector3().fromArray(av.position).lerp(
   new THREE.Vector3().fromArray(bv.position),t);
  const qa=new THREE.Quaternion().fromArray(av.quaternion);
  const qb=new THREE.Quaternion().fromArray(bv.quaternion);
  qa.slerp(qb,t);
  const scale=new THREE.Vector3().fromArray(av.scale).lerp(
   new THREE.Vector3().fromArray(bv.scale),t);
  out[part]={
   position:pos.toArray(),
   quaternion:qa.toArray(),
   scale:scale.toArray()
  };
 });
 return out;
}

function renderTimeline(){
 const track=$('clKeyTrack');
 if(track){
  track.innerHTML='';
  const keys=currentClip?.keyframes||[];
  keys.forEach(key=>{
   const marker=document.createElement('button');
   marker.type='button';
   marker.className='cl-key-marker';
   marker.style.left=(key.time/duration*100)+'%';
   marker.title='Keyframe '+key.time.toFixed(2)+'s';
   marker.addEventListener('click',()=>{
    currentTime=key.time;
    applySnapshot(key.data);
    updateTimeUI();
   });
   track.appendChild(marker);
  });
 }
 if($('clKeyCount')) $('clKeyCount').textContent=
  (currentClip?.keyframes?.length||0)+' keyframes';
}

function updateTimeUI(){
 if($('clTimeline')) $('clTimeline').value=currentTime;
 if($('clTimeLabel')) $('clTimeLabel').textContent=currentTime.toFixed(2)+'s';
}

function addKeyframe(){
 if(!selected) return;
 if(!currentClip) currentClip={name:'Untitled',keyframes:[]};
 const key={time:currentTime,data:snapshot()};
 const existing=currentClip.keyframes.findIndex(k=>Math.abs(k.time-currentTime)<.03);
 if(existing>=0) currentClip.keyframes[existing]=key;
 else currentClip.keyframes.push(key);
 currentClip.keyframes.sort((a,b)=>a.time-b.time);
 renderTimeline();
 setStatus('Keyframe added at '+currentTime.toFixed(2)+'s');
}

function evaluateClip(time){
 const keys=currentClip?.keyframes||[];
 if(!keys.length) return;
 if(time<=keys[0].time){applySnapshot(keys[0].data);return;}
 if(time>=keys[keys.length-1].time){
  applySnapshot(keys[keys.length-1].data);return;
 }
 let left=keys[0],right=keys[keys.length-1];
 for(let i=0;i<keys.length-1;i++){
  if(time>=keys[i].time && time<=keys[i+1].time){
   left=keys[i];right=keys[i+1];break;
  }
 }
 const span=Math.max(.001,right.time-left.time);
 applySnapshot(interpolate(left.data,right.data,(time-left.time)/span));
}

function updatePlayback(delta){
 currentTime+=delta;
 if(currentTime>duration){
  currentTime=0;
 }
 evaluateClip(currentTime);
 updateTimeUI();
}

function play(){
 if(!selected || !currentClip?.keyframes?.length){
  setStatus('Pehle keyframes add karo');
  return;
 }
 playing=!playing;
 if($('clPlay')) $('clPlay').textContent=playing?'Pause':'Play';
}

function stop(){
 playing=false;
 currentTime=0;
 if($('clPlay')) $('clPlay').textContent='Play';
 evaluateClip(0);
 updateTimeUI();
}

async function loadClips(){
 clips=[];
 if(!selected) return;
 const key='character-animation:'+selected.id;
 try{
  const record=await window.HemantaStorage?.all('settings');
  const found=record?.find(x=>x.key===key);
  clips=found?.value?.clips||[];
 }catch(e){console.warn('Clip storage read failed',e);}
 if(!clips.length){
  try{clips=JSON.parse(localStorage.getItem(key)||'[]');}catch(e){clips=[];}
 }
 renderClipSelect();
}

function renderClipSelect(){
 const select=$('clSavedClips');
 if(!select) return;
 select.innerHTML='';
 const empty=document.createElement('option');
 empty.value='';
 empty.textContent='Saved animations';
 select.appendChild(empty);
 clips.forEach((clip,index)=>{
  const option=document.createElement('option');
  option.value=String(index);
  option.textContent=clip.name;
  select.appendChild(option);
 });
}

async function saveClip(){
 if(!selected) return;
 const name=($('clClipName')?.value||'').trim();
 if(!name){setStatus('Clip ka naam likho');return;}
 if(!currentClip?.keyframes?.length){setStatus('Pehle keyframes add karo');return;}
 currentClip.name=name;
 const index=clips.findIndex(c=>c.name===name);
 if(index>=0) clips[index]=currentClip;
 else clips.push(currentClip);
 const key='character-animation:'+selected.id;
 try{
  if(window.HemantaStorage){
   await window.HemantaStorage.put('settings',{key,value:{clips}});
  }else{
   localStorage.setItem(key,JSON.stringify(clips));
  }
 }catch(e){
  localStorage.setItem(key,JSON.stringify(clips));
 }
 renderClipSelect();
 setStatus('Animation saved: '+name);
}

// HEMANTA_DIRECTOR_BRIDGE_PATCH_22

function sendClipToDirector(){
 if(!selected || !currentClip?.keyframes?.length){
  setStatus('Pehle character select karke animation keyframes banao.');
  return;
 }

 const clip=JSON.parse(JSON.stringify(currentClip));
 const name=String(selected.name || selected.root?.name || '').trim();

 if(!name){
  setStatus('Selected character ka naam nahi mila.');
  return;
 }

 const frame=document.getElementById('originalManualStudioFrame') ||
  window.parent?.document?.getElementById('originalManualStudioFrame');

 if(!frame){
  setStatus('Manual Director frame nahi mila.');
  return;
 }

 setStatus('Director character load ho raha hai...');

 let attempts=0;
 const maxAttempts=60;

 function retry(){
  let studio;

  try{
   studio=frame.contentWindow?.studio;
  }catch(error){
   setStatus('Director access error: '+error.message);
   return;
  }

  if(!studio || typeof studio.playLibraryClip!=='function'){
   attempts++;
   if(attempts<maxAttempts){
    setTimeout(retry,250);
   }else{
    setStatus('Manual Director ready nahi hua. Director open karke dobara try karo.');
   }
   return;
  }

  const heroes=Array.isArray(studio.heroes)?studio.heroes:[];
  const wanted=name.trim().toLowerCase();

  const index=heroes.findIndex(h=>
   String(h?.name||'').trim().toLowerCase()===wanted
  );

  if(index<0){
   attempts++;
   if(attempts<maxAttempts){
    setTimeout(retry,250);
   }else{
    const available=heroes.map(h=>h?.name).filter(Boolean);
    setStatus(
     'Director mein '+name+' nahi mila. Character import complete hone ke baad retry karo.'
    );
    console.warn('[HM Director Bridge] Available heroes:',available);
   }
   return;
  }

  const hero=heroes[index];

  try{
   if(hero.enabled===false && typeof studio.setCharacterEnabled==='function'){
    studio.setCharacterEnabled(index,true);
   }

   if(!hero.onMap && typeof studio.addHeroToMap==='function'){
    studio.addHeroToMap(index);
   }

   const result=studio.playLibraryClip(name,clip,{loop:true});

   if(result){
    setStatus('Success: '+name+' animation Director mein play ho raha hai.');
    console.info('[HM Director Bridge] Animation started:',name,clip.name);
    return;
   }

   attempts++;
   if(attempts<maxAttempts){
    setTimeout(retry,250);
   }else{
    setStatus('Character mila, lekin animation start nahi hua. Director console check karo.');
   }
  }catch(error){
   console.error('[HM Director Bridge] Playback error:',error);
   setStatus('Animation playback error: '+(error.message||'Unknown error'));
  }
 }

 retry();
}

function chooseClip(){
 const index=Number($('clSavedClips')?.value);
 if(!Number.isInteger(index)||!clips[index]) return;
 currentClip=clips[index];
 currentTime=0;
 renderTimeline();
 evaluateClip(0);
 updateTimeUI();
 if($('clClipName')) $('clClipName').value=currentClip.name;
}


  // HEMANTA_CHARACTER_IMPORT_DIRECTOR_PATCH_23
  function forwardCharacterStudioImportToDirector(file, characterName) {
    if (!file) return false;

    const frame = document.getElementById('originalManualStudioFrame');
    console.info('[HM Director Bridge] Import requested:', {
      file: file.name,
      character: characterName,
      frameFound: !!frame
    });
    if (!frame) return false;

    const wanted = String(characterName || '').trim().toLowerCase();
    if (!wanted) return false;

    const key = '__hemantaDirector_' + wanted;
    if (window[key] === 'pending' || window[key] === 'done') return true;

    window[key] = 'pending';

    let attempts = 0;
    let importStarted = false;

    function locateHero(studio) {
      const heroes = Array.isArray(studio.heroes) ? studio.heroes : [];
      const index = heroes.findIndex(h =>
        String(h?.name || '').trim().toLowerCase() === wanted
      );

      if (index < 0) return false;

      const hero = heroes[index];

      if (!hero.onMap && typeof studio.addHeroToMap === 'function') {
        studio.addHeroToMap(index);
      }

      window[key] = 'done';
      console.info('[HM Director Bridge] Character ready on Director map:', characterName);
      return true;
    }

    function retry() {
      const studio = frame.contentWindow?.studio;

      if (!studio || typeof studio.importCharacter !== 'function') {
        attempts++;
        if (attempts < 100) setTimeout(retry, 250);
        else {
          window[key] = 'failed';
          console.warn('[Director] Import API unavailable.');
        }
        return;
      }

      if (locateHero(studio)) return;

      if (!importStarted) {
        importStarted = true;
        try {
          const result = studio.importCharacter(file);
          if (result === false) {
            window[key] = 'failed';
            console.warn('[Director] Import rejected.');
            return;
          }
        } catch (error) {
          window[key] = 'failed';
          console.error('[Director] Import failed:', error);
          return;
        }
      }

      attempts++;
      if (attempts < 100) {
        setTimeout(retry, 250);
      } else {
        window[key] = 'failed';
        console.error('[HM Director Bridge] Character not found:', characterName,
          'Check Director importCharacter() result and hero naming.');
      }
    }

    retry();
    return true;
  }

  // HEMANTA_DIRECTOR_IMPORT_PENDING_PATCH_29

  function importFile(file){
 if(!file || !window.THREE?.GLTFLoader) return;
 const loader=new THREE.GLTFLoader();
 const url=URL.createObjectURL(file);
 loader.load(url,gltf=>{
  const root=gltf.scene||gltf.scenes?.[0];
  if(!root){setStatus('3D model empty');URL.revokeObjectURL(url);return;}
  root.name=file.name.replace(/\.(glb|gltf)$/i,'');
  scene.add(root);
  const character={
   id:'imported-'+Date.now(),
   name:root.name,
   source:{root,name:root.name},
   root,
   enabled:true,
   imported:true
  };
  imported.push(character);
  if(gltf.animations?.length){
   character.animations=gltf.animations;
  }
  showCharacter(character);
  renderManager();
  setStatus('Imported: '+character.name);
    forwardCharacterStudioImportToDirector(file, character.name);
  URL.revokeObjectURL(url);
  try{
   window.HemantaStorage?.put('assets',{
    id:character.id,
    name:file.name,
    category:'character',
    mime:file.type||'model/gltf-binary',
    size:file.size,
    blob:file,
    addedAt:Date.now()
   });
  }catch(e){console.warn('Import save failed',e);}
 },undefined,error=>{
  console.error(error);
  setStatus('Import failed: '+(error?.message||'Unknown error'));
  URL.revokeObjectURL(url);
 });
}

async function restoreImported(){
 try{
  const assets=await window.HemantaStorage?.all('assets')||[];
  const saved=assets.filter(a=>a.category==='character'&&a.blob);
  for(const asset of saved){
   if(imported.some(c=>c.name===asset.name)) continue;
   const url=URL.createObjectURL(asset.blob);
   const loader=new THREE.GLTFLoader();
   loader.load(url,gltf=>{
    const root=gltf.scene||gltf.scenes?.[0];
    if(!root){URL.revokeObjectURL(url);return;}
    root.name=asset.name.replace(/\.(glb|gltf)$/i,'');
    root.visible=false;
    scene.add(root);
    imported.push({
     id:asset.id,name:root.name,source:{root,name:root.name},
     root,enabled:true,imported:true,animations:gltf.animations||[]
    });
    renderManager();
    URL.revokeObjectURL(url);
   },undefined,()=>URL.revokeObjectURL(url));
  }
 }catch(e){console.warn('Imported character restore failed',e);}
}


// ===== Gemini AI Animation Director =====
let clAiSequence = 0;
const clAiPending = new Map();

function clAiStatus(message){
  const el=$('clAiStatus');
  if(el) el.textContent=message;
}

function clAiGeneratePrompt(base,instruction,name){
  return `Act as an expert realistic 3D character animator.
Character: ${name}
User animation instruction: ${instruction}

Available body parts and original transforms:
${JSON.stringify(base)}

Return ONLY valid JSON, no markdown:
{
 "name":"Animation name",
 "duration":4,
 "keyframes":[
  {"time":0,"motion":{
   "head":{"position":[0,0,0],"rotation":[0,0,0],"scale":[1,1,1]}
  }}
 ]
}

Rules:
- Duration 1 to 10 seconds.
- Create 6 to 12 chronological keyframes.
- Use only available body part names, excluding root.
- Position values are local offsets from original position.
- Rotation values are XYZ Euler angles in radians, relative to original rotation.
- Scale values are multipliers relative to original scale.
- First keyframe must be neutral: zero offsets/rotation, scale multipliers 1.
- Coordinate arms, forearms, hands, legs, knees, feet, body and head naturally.
- Use anticipation, weight shifting, follow-through and recovery when appropriate.
- Keep feet grounded when standing.
- Walking must coordinate opposite arms and legs.
- Avoid extreme rotations, stretching and unnatural movement.
- Omit parts that are not available.
- Return strict JSON only.`;
}

function clAiParse(raw,base){
  let str=String(raw||'').trim();
  str=str.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  const a=str.indexOf('{'),b=str.lastIndexOf('}');
  if(a<0||b<=a) throw new Error('Gemini ne valid JSON nahi diya.');

  const result=JSON.parse(str.slice(a,b+1));
  if(!Array.isArray(result.keyframes)||result.keyframes.length<2)
    throw new Error('AI ne sufficient keyframes nahi banaye.');

  const duration=Math.max(1,Math.min(10,Number(result.duration)||5));
  const parts=Object.keys(base).filter(x=>x!=='root');
  const frames=[];

  for(const frame of result.keyframes){
    const time=Number(frame.time);
    if(!Number.isFinite(time)) continue;
    const pose=JSON.parse(JSON.stringify(base));
    const motion=frame.motion||{};

    for(const part of parts){
      const m=motion[part];
      if(!m) continue;

      const pos=m.position||[0,0,0];
      const rot=m.rotation||[0,0,0];
      const scale=m.scale||[1,1,1];
      if(pos.length!==3||rot.length!==3||scale.length!==3) continue;
      if(![...pos,...rot,...scale].every(v=>Number.isFinite(Number(v)))) continue;

      pose[part].position=base[part].position.map(
        (v,i)=>v+Math.max(-2,Math.min(2,Number(pos[i])))
      );

      const q=new THREE.Quaternion().fromArray(base[part].quaternion);
      const dq=new THREE.Quaternion().setFromEuler(new THREE.Euler(
        ...rot.map(v=>Math.max(-3.14,Math.min(3.14,Number(v)))),
        'XYZ'
      ));
      q.multiply(dq);
      pose[part].quaternion=q.toArray();

      pose[part].scale=base[part].scale.map(
        (v,i)=>v*Math.max(.5,Math.min(1.5,Number(scale[i])))
      );
    }

    frames.push({
      time:Math.max(0,Math.min(duration,time)),
      data:pose
    });
  }

  frames.sort((a,b)=>a.time-b.time);
  if(frames.length<2) throw new Error('Valid animation frames nahi mile.');

  // Remove duplicate timestamps.
  const unique=[];
  for(const frame of frames){
    if(unique.length && Math.abs(unique[unique.length-1].time-frame.time)<.001)
      unique[unique.length-1]=frame;
    else unique.push(frame);
  }

  if(unique[0].time>0)
    unique.unshift({time:0,data:JSON.parse(JSON.stringify(base))});
  else
    unique[0]={time:0,data:JSON.parse(JSON.stringify(base))};

  if(unique[unique.length-1].time<duration-.001){
    unique.push({
      time:duration,
      data:JSON.parse(JSON.stringify(unique[unique.length-1].data))
    });
  }else{
    unique[unique.length-1].time=duration;
  }

  return {
    name:String(result.name||'Gemini Animation').trim().slice(0,60),
    duration,
    keyframes:unique
  };
}

async function generateAIAnimation(){
  if(!selected){
    clAiStatus('Pehle character select karo.');
    return;
  }

  const instruction=$('clAiPrompt')?.value?.trim();
  if(!instruction){
    clAiStatus('Animation instruction likho.');
    return;
  }

  const native=window.HemantaNative;
  if(!native||typeof native.gemini!=='function'){
    clAiStatus('Gemini Android bridge available nahi hai.');
    return;
  }

  const base=snapshot();
  if(Object.keys(base).filter(x=>x!=='root').length<1){
    clAiStatus('Character rig parts available nahi hain.');
    return;
  }

  const button=$('clAiGenerate');
  if(button) button.disabled=true;
  clAiStatus('Gemini realistic animation bana raha hai...');

  const id=++clAiSequence;
  try{
    const answer=await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>{
        clAiPending.delete(id);
        reject(new Error('Gemini timeout. Dobara try karo.'));
      },90000);

      clAiPending.set(id,{
        resolve:value=>{clearTimeout(timeout);resolve(value);},
        reject:error=>{clearTimeout(timeout);reject(error);}
      });

      try{
        native.gemini(id,clAiGeneratePrompt(base,instruction,selected.name));
      }catch(error){
        clearTimeout(timeout);
        clAiPending.delete(id);
        reject(error);
      }
    });

    const clip=clAiParse(answer,base);
    currentClip=clip;
    duration=clip.duration;
    currentTime=0;
    playing=false;

    if($('clPlay')) $('clPlay').textContent='▶';
    if($('clTimeline')){
      $('clTimeline').min=0;
      $('clTimeline').max=duration;
      $('clTimeline').value=0;
    }
    if($('clClipName')) $('clClipName').value=clip.name;

    renderTimeline();
    evaluateClip(0);
    updateTimeUI();
    clAiStatus('Ready! '+clip.keyframes.length+' keyframes generated. Play ya Save Clip karo.');
    setStatus('Gemini animation generated: '+clip.name);
  }catch(error){
    console.error('Gemini animation:',error);
    clAiStatus('Failed: '+(error.message||String(error)));
  }finally{
    if(button) button.disabled=false;
  }
}

// Route Gemini responses without disturbing other callbacks.
const clPreviousGeminiHandler=window.onGemini;
window.onGemini=function(id,ok,response){
  const pending=clAiPending.get(Number(id));
  if(pending){
    clAiPending.delete(Number(id));
    if(ok) pending.resolve(response);
    else pending.reject(new Error(response||'Gemini request failed.'));
    return;
  }
  if(typeof clPreviousGeminiHandler==='function')
    clPreviousGeminiHandler.apply(this,arguments);
};


function bindQuickActions(){
 document.querySelectorAll('[data-cl-action]').forEach(button=>{
  if(button.dataset.clBound==='1') return;
  button.dataset.clBound='1';

  button.addEventListener('click',()=>{
   const action=button.dataset.clAction;

   const targets={
    manager:'clManagerToggle',
    import:'clImportButton',
    timeline:'clAddKey',
    ai:'clAiGenerate',
    director:'clSendToDirector'
   };

   if(action==='properties'){
    document.querySelector('.cl-properties')?.scrollIntoView({
     behavior:'smooth',block:'center'
    });
    $('clBodyPart')?.focus();
    return;
   }

   if(action==='timeline'){
    document.querySelector('.cl-timeline')?.scrollIntoView({
     behavior:'smooth',block:'center'
    });
    return;
   }

   if(action==='ai'){
    document.querySelector('.cl-ai-panel')?.scrollIntoView({
     behavior:'smooth',block:'center'
    });
    $('clAiPrompt')?.focus();
    return;
   }

   const target=targets[action];
   if(target) $(target)?.click();
  });
 });
}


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

function bindUI(){
 clBindEasyCharacterControls();

 clUpdateStudioDashboard();

 clBindCharacterSearch();

 clBindStudioNavigation();

 bindQuickActions();
 $('clManagerToggle')?.addEventListener('click',()=>$('clManager')?.classList.toggle('open'));
 $('clManagerClose')?.addEventListener('click',()=>$('clManager')?.classList.remove('open'));
 $('clSearch')?.addEventListener('input',renderManager);
 $('clFrame')?.addEventListener('click',frameCharacter);
 $('clBodyPart')?.addEventListener('change',selectPart);
 $('clTransformToggle')?.addEventListener('click',()=>{
  const modes=['translate','rotate','scale'];
  setTransformMode(modes[(modes.indexOf(transformMode)+1)%modes.length]);
 });

 ['clInspectorPositionX','clInspectorPositionY','clInspectorPositionZ',
  'clInspectorRotationX','clInspectorRotationY','clInspectorRotationZ',
  'clInspectorScaleX','clInspectorScaleY','clInspectorScaleZ'
 ].forEach(id=>{
  $(id)?.addEventListener('change',applyInspectorTransform);
 });
 $('clInspectorColor')?.addEventListener('input',applyInspectorColor);

 $('clAddKey')?.addEventListener('click',addKeyframe);
 $('clPlay')?.addEventListener('click',play);
 $('clStop')?.addEventListener('click',stop);
 $('clSaveClip')?.addEventListener('click',saveClip);
 $('clAiGenerate')?.addEventListener('click',generateAIAnimation);
 $('clSendToDirector')?.addEventListener('click',sendClipToDirector);
 $('clSavedClips')?.addEventListener('change',chooseClip);
 $('clTimeline')?.addEventListener('input',e=>{
  currentTime=Number(e.target.value)||0;
  evaluateClip(currentTime);
  updateTimeUI();
 });
 $('clImportButton')?.addEventListener('click',()=>$('clFileInput')?.click());
 $('clFileInput')?.addEventListener('change',e=>{
  [...(e.target.files||[])].forEach(importFile);
  e.target.value='';
 });
 $('clearTimeline')?.addEventListener('click',()=>{
  currentClip={name:'Untitled',keyframes:[]};
  currentTime=0;
  renderTimeline();
  updateTimeUI();
  setStatus('Timeline cleared');
 });
 $('clApplySkin')?.addEventListener('click',()=>applyClAppearancePreset('skin'));
 $('clApplyHair')?.addEventListener('click',()=>applyClAppearancePreset('hair'));
 $('clResetPart')?.addEventListener('click',clResetSelectedPart);
 $('clSaveAppearance')?.addEventListener('click',clSaveAppearance);
 $('clCopyTransform')?.addEventListener('click',clCopyTransform);
 $('clPasteTransform')?.addEventListener('click',clPasteTransform);
 $('clMirrorTransform')?.addEventListener('click',clMirrorTransform);
 $('clSavePose')?.addEventListener('click',clSavePose);
 $('clStopPoseAnimation')?.addEventListener('click',clStopPoseAnimation);
 $('clAddPoseKeyframe')?.addEventListener('click',clAddPoseKeyframe);
 $('clPlayKeyframes')?.addEventListener('click',clPlayKeyframes);
 $('clStopKeyframes')?.addEventListener('click',clStopKeyframes);
 $('clClearKeyframes')?.addEventListener('click',clClearKeyframes);
 $('clDeleteSelectedKeyframe')?.addEventListener('click',clDeleteSelectedKeyframe);
 $('clPoseUndo')?.addEventListener('click',clPoseUndo);
 $('clPoseRedo')?.addEventListener('click',clPoseRedo);
 $('clPoseCategoryFilter')?.addEventListener('change',clRenderPoseLibrary);
 $('clExportPoses')?.addEventListener('click',clExportPoses);
 $('clImportPoses')?.addEventListener('click',()=>$('clImportPoseFile')?.click());
 $('clImportPoseFile')?.addEventListener('change',e=>{
  clImportPosesFile(e.target.files?.[0]);
  e.target.value='';
 });
 $('clPoseSearch')?.addEventListener('input',clRenderPoseLibrary);
 $('clNewPoseCategory')?.addEventListener('change',()=>{});


 clLoadKeyframes();
 clRenderPoseLibrary();
}


function open(page){
 if(page!=='characters') return;

 const manager=$('clManager');
 if(manager) manager.classList.add('open');

 initStage();

 if(!scene && window.THREE){
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0x252b3a);
  camera=new THREE.PerspectiveCamera(35,1,.1,1000);
  camera.position.set(0,2.1,6);
 }
 if(!initialized) setStatus('3D preview unavailable — character manager is available');
 if(!scene){
  setStatus('3D scene unavailable');
  return;
 }

 if(!characters.length){
  loadBuiltIn();
  renderManager();

  const loading=$('clLoading');
  if(loading) loading.style.display='none';

  const first=characters.find(c=>c.enabled);
  if(first) showCharacter(first);
  else setStatus('Enable a character from the Characters list');

  restoreImported();
 }else{
  renderManager();

  const loading=$('clLoading');
  if(loading) loading.style.display='none';

  if(!selected){
   const first=allCharacters().find(c=>c.enabled);
   if(first) showCharacter(first);
  }
 }

 setTimeout(()=>{
  if(renderer && $('clStage')){
   const host=$('clStage');
   renderer.setSize(host.clientWidth||600,host.clientHeight||450);
   camera.aspect=(host.clientWidth||600)/(host.clientHeight||450);
   camera.updateProjectionMatrix();
  }
 },100);
}


bindUI();

window.HemantaCharacterLibrary={
 open,
 render:renderManager,
 getCharacters:allCharacters
};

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


// PATCH 19 - CHARACTER SEARCH AND FILTER
function clFilterCharacterCards(){
 const search=document.getElementById('clCharacterSearch');
 const filter=document.getElementById('clCharacterFilter');
 const count=document.getElementById('clCharacterSearchCount');
 if(!search || !filter) return;

 const query=search.value.trim().toLowerCase();
 const mode=filter.value;
 let visible=0;
 const cards=document.querySelectorAll(
  '#clCharacterList > *,#clCharacterGrid > *,#clCharacters > *'
 );

 cards.forEach(card=>{
  const name=(card.textContent||'').toLowerCase();
  const imported=card.dataset.imported==='true' ||
   card.classList.contains('imported');
  const matchesName=!query || name.includes(query);
  const matchesType=mode==='all' ||
   (mode==='imported' && imported) ||
   (mode==='builtin' && !imported);
  const show=matchesName && matchesType;
  card.hidden=!show;
  if(show) visible++;
 });

 if(count) count.textContent=visible+' shown';
}

function clBindCharacterSearch(){
 const search=document.getElementById('clCharacterSearch');
 const filter=document.getElementById('clCharacterFilter');
 if(!search || !filter || search.dataset.bound==='true') return;
 search.dataset.bound='true';
 search.addEventListener('input',clFilterCharacterCards);
 filter.addEventListener('change',clFilterCharacterCards);
}


// PATCH 20 - EASY STUDIO DASHBOARD
function clUpdateStudioDashboard(){
 const total=document.getElementById('clDashboardTotal');
 const imported=document.getElementById('clDashboardImported');
 const selectedName=document.getElementById('clDashboardSelected');
 const status=document.getElementById('clDashboardStatus');

 const all = allCharacters();
 if(total) total.textContent=String(all.length);
 if(imported) imported.textContent=String(
  all.filter(item=>item.imported).length
 );
 if(selectedName) selectedName.textContent=selected ? selected.name : 'None';
 if(status) status.textContent=selected ? 'Character Ready' : 'Select Character';
}

const clOriginalShowCharacter=showCharacter;
showCharacter=function(character){
 const result=clOriginalShowCharacter.apply(this,arguments);
 clUpdateStudioDashboard();
 return result;
};

const clOriginalRenderPoseStats=clUpdatePoseLibraryStats;
clUpdatePoseLibraryStats=function(){
 clOriginalRenderPoseStats.apply(this,arguments);
 clUpdateStudioDashboard();
};

// PATCH 21 - EASY CHARACTER CONTROLS
function clEasyControlMessage(message){
 const el=document.getElementById('clEasyControlStatus');
 if(el) el.textContent=message;
}

function clEasyResetTransform(){
 if(!selectedObject){
  clEasyControlMessage('Pehle character ka part select karo.');
  return;
 }
 selectedObject.position.set(0,0,0);
 selectedObject.rotation.set(0,0,0);
 selectedObject.scale.set(1,1,1);
 selectedObject.updateMatrix();
 if(typeof selectedObject.updateMatrixWorld==='function'){
  selectedObject.updateMatrixWorld(true);
 }
 if(typeof syncCharacterInspector==='function') syncCharacterInspector();
 clEasyControlMessage('Selected part transform reset ho gaya.');
}

function clEasyCenterCharacter(){
 if(!selected || !selected.root){
  clEasyControlMessage('Pehle character select karo.');
  return;
 }
 selected.root.position.set(0,0,0);
 selected.root.updateMatrix();
 selected.root.updateMatrixWorld(true);
 clEasyControlMessage('Character world center par move kiya gaya.');
}

function clEasyFocusCharacter(){
 if(!selected || !selected.root){
  clEasyControlMessage('Pehle character select karo.');
  return;
 }
 if(typeof selected.root.updateMatrixWorld==='function'){
  selected.root.updateMatrixWorld(true);
 }
 if(typeof transform!=='undefined' && transform &&
    typeof transform.attach==='function'){
  transform.attach(selected.root);
 }
 clEasyControlMessage('Character selected. View ko manually adjust kar sakte ho.');
}

function clBindEasyCharacterControls(){
 const reset=document.getElementById('clEasyResetTransform');
 const center=document.getElementById('clEasyCenterCharacter');
 const focus=document.getElementById('clEasyFocusCharacter');
 if(reset && reset.dataset.bound!=='true'){
  reset.dataset.bound='true';
  reset.addEventListener('click',clEasyResetTransform);
 }
 if(center && center.dataset.bound!=='true'){
  center.dataset.bound='true';
  center.addEventListener('click',clEasyCenterCharacter);
 }
 if(focus && focus.dataset.bound!=='true'){
  focus.dataset.bound='true';
  focus.addEventListener('click',clEasyFocusCharacter);
 }
}

// HEMANTA_DIRECTOR_BRIDGE_DIAGNOSTICS_PATCH_30

})();
