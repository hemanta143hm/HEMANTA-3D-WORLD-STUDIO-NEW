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
 scene.add(new THREE.HemisphereLight(0xffffff,0xc8d1dc,2.1));
 const light=new THREE.DirectionalLight(0xffffff,2.4);
 light.position.set(4,8,6);
 scene.add(light);
 const fill=new THREE.DirectionalLight(0xd9e8ff,.7);
 fill.position.set(-5,3,-4);
 scene.add(fill);
}

function initStage(){
 if(initialized) return;
 const host=$('clStage');
 if(!host || !window.THREE) return;

 scene=new THREE.Scene();
 scene.background=new THREE.Color(0xffffff);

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
 if(selected) selected.root.visible=false;
 selected=character;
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

function selectPart(){
 if(!selected) return;
 const part=$('clBodyPart')?.value||'root';
 const source=selected.source;
 let object=getPart(source,part);
 if(!object && part!=='root') object=getPart(selected,part);
 selectedObject=object||selected.root;
 if(transform){
  transform.attach(selectedObject);
  transform.setMode(transformMode);
 }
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
 return result;
}

function applySnapshot(data){
 if(!selected || !data) return;
 Object.keys(data).forEach(part=>{
  const object=getPart(selected.source,part)||getPart(selected,part);
  const state=data[part];
  if(!object || !state) return;
  object.position.fromArray(state.position);
  object.quaternion.fromArray(state.quaternion);
  object.scale.fromArray(state.scale);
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

function sendClipToDirector(){
 if(!selected || !currentClip?.keyframes?.length){
  setStatus('Pehle animation ke keyframes banao.');
  return;
 }
 try{
  const frame=window.parent.document.getElementById('originalManualStudioFrame');
  const studio=frame?.contentWindow?.studio;
  if(!studio?.playLibraryClip){
   setStatus('Manual Director playback integration abhi ready nahi hai.');
   return;
  }
  const ok=studio.playLibraryClip(selected.name,JSON.parse(JSON.stringify(currentClip)));
  setStatus(ok ? 'Animation Manual Director ko bhej diya.' : 'Matching character nahi mila.');
 }catch(error){
  console.error(error);
  setStatus('Director connection error: '+error.message);
 }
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

function bindUI(){
 $('clManagerToggle')?.addEventListener('click',()=>$('clManager')?.classList.toggle('open'));
 $('clManagerClose')?.addEventListener('click',()=>$('clManager')?.classList.remove('open'));
 $('clSearch')?.addEventListener('input',renderManager);
 $('clFrame')?.addEventListener('click',frameCharacter);
 $('clBodyPart')?.addEventListener('change',selectPart);
 $('clTransformToggle')?.addEventListener('click',()=>{
  const modes=['translate','rotate','scale'];
  setTransformMode(modes[(modes.indexOf(transformMode)+1)%modes.length]);
 });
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
}


function open(page){
 if(page!=='characters') return;

 const manager=$('clManager');
 if(manager) manager.classList.add('open');

 initStage();

 if(!scene && window.THREE){
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0xffffff);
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

})();
