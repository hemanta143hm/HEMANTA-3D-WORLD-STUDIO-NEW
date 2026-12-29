(() => {
'use strict';
const $ = id => document.getElementById(id);
const store = window.HemantaStorage;
const viewport = () => window.HemantaViewport;
const toast = message => { const el=$('toast'); if(!el)return; el.textContent=message; el.classList.add('show'); setTimeout(()=>el.classList.remove('show'),2300); };
const getAsset = async id => (await store.all('assets')).find(a=>a.id===id);
let moveTimer = null;
let recorder = null;
let recordedChunks = [];
let timelineStop = false;
let spawnedVehicle = null;
let vehicleProfile = null;

async function refreshAssetSelectors() {
 const assets = await store.all('assets');
 const fill = (id, category, placeholder) => { const el=$(id); if(!el)return; const old=el.value; el.replaceChildren(); const empty=document.createElement('option'); empty.value=''; empty.textContent=placeholder; el.append(empty); assets.filter(a=>a.category===category).forEach(a=>{const o=document.createElement('option');o.value=a.id;o.textContent=a.name;el.append(o);}); if([...el.options].some(o=>o.value===old))el.value=old; };
 fill('characterActionAsset','Characters','Choose character');
 fill('manualCharacter','Characters','Choose character');
 fill('timelineCharacter','Characters','Choose approved character');
 fill('vehicleAsset','Vehicles','Choose vehicle');
}
async function loadCharacter(id) {
 if(!id) throw new Error('Character select karo');
 if(!viewport()?.addAssetToWorld) throw new Error('Pehle My Worlds me world open karo');
 const object = await viewport().addAssetToWorld(id);
 const clips = object.userData.animations || [];
 const select = $('characterClip');
 if (select) { select.replaceChildren(); clips.forEach((clip,index)=>{ const option=document.createElement('option'); option.value=String(index); option.textContent=clip.name || `Animation ${index+1}`; select.append(option); }); if (!clips.length) { const option=document.createElement('option'); option.value='0'; option.textContent='No embedded animations'; select.append(option); } }
 return object;
}
$('loadCharacterWorld')?.addEventListener('click',async()=>{try{await loadCharacter($('characterActionAsset').value);toast('Character world me load ho gaya');}catch(e){toast(e.message);}});
$('directorLoadCharacter')?.addEventListener('click',async()=>{try{await loadCharacter($('manualCharacter').value);toast('Character loaded');}catch(e){toast(e.message);}});
$('playCharacterAnimation')?.addEventListener('click',()=>{const ok=viewport()?.playSelectedAnimation(Number($('characterClip')?.value)||0,true);toast(ok?'Animation playing':'Selected model me GLTF animation clip nahi mila');});
$('stopCharacterAnimation')?.addEventListener('click',()=>viewport()?.stopSelectedAnimation());

function setCamera(mode){const ok=viewport()?.followObject(mode);if(!ok)toast('Pehle viewport me character/model select ya load karo');}
function playAction(name, loop=false){const selected=viewport()?.getSelected?.();const clips=selected?.userData?.animations||[];const wanted=String(name||'').toLowerCase();let index=clips.findIndex(clip=>String(clip.name||'').toLowerCase().includes(wanted));if(index<0)index=clips.findIndex(clip=>wanted.includes(String(clip.name||'').toLowerCase()));return clips.length?viewport().playSelectedAnimation(index<0?0:index,loop):false;}
$('cameraClose')?.addEventListener('click',()=>setCamera('close'));
$('cameraFar')?.addEventListener('click',()=>setCamera('far'));
$('cameraManual')?.addEventListener('click',()=>setCamera('manual'));
$('cameraFree')?.addEventListener('click',()=>setCamera('free'));
$('manualCamera')?.addEventListener('change',e=>setCamera(e.target.value));

function startMove(direction){clearInterval(moveTimer); if(direction==='stop')return; viewport()?.moveSelected(direction); moveTimer=setInterval(()=>viewport()?.moveSelected(direction),45);}
function stopMove(){clearInterval(moveTimer);moveTimer=null;}

const heldKeys = new Set();
const keyMoves = { w:'forward', arrowup:'forward', s:'back', arrowdown:'back', a:'left', arrowleft:'left', d:'right', arrowright:'right' };
document.addEventListener('keydown', event => {
 const tag = event.target?.tagName?.toLowerCase();
 if (tag === 'input' || tag === 'textarea' || tag === 'select' || event.repeat) return;
 const key = event.key.toLowerCase();
 if (keyMoves[key] && !heldKeys.has(key)) { heldKeys.add(key); startMove(keyMoves[key]); }
});
document.addEventListener('keyup', event => { heldKeys.delete(event.key.toLowerCase()); if (!heldKeys.size) stopMove(); });
window.addEventListener('blur', () => { heldKeys.clear(); stopMove(); });
document.querySelectorAll('[data-move]').forEach(button=>{
 const direction=button.dataset.move;
 button.addEventListener('pointerdown',event=>{event.preventDefault();startMove(direction);});
 ['pointerup','pointercancel','pointerleave'].forEach(name=>button.addEventListener(name,stopMove));
});
document.querySelectorAll('[data-action]').forEach(button=>button.addEventListener('click',()=>{
 const action=button.dataset.action; const ok=playAction(action,action==='run'); if(!ok)toast('Action ke liye matching GLTF animation clip zaroori hai');
}));

$('spawnVehicle')?.addEventListener('click',async()=>{try{const id=$('vehicleAsset').value;if(!id)throw new Error('Vehicle select karo');spawnedVehicle=await viewport()?.addAssetToWorld(id);vehicleProfile=await getAsset(id);toast('Vehicle loaded');}catch(e){toast(e.message);}});
function drive(direction){if(!spawnedVehicle){toast('Pehle vehicle load karo');return;}const speed=Math.max(1,Number($('vehicleSpeed')?.value)||60);const step=Math.min(.45,speed/1800);if(direction==='forward')spawnedVehicle.position.z-=step;if(direction==='reverse')spawnedVehicle.position.z+=step;if(direction==='left')spawnedVehicle.rotation.y+=.06;if(direction==='right')spawnedVehicle.rotation.y-=.06;window.HemantaViewport?.selectObject?.(spawnedVehicle);window.HemantaViewport?.flushWorldSave?.();}
['vehicleForward','vehicleReverse','vehicleLeft','vehicleRight'].forEach(id=>$(id)?.addEventListener('click',()=>drive(({vehicleForward:'forward',vehicleReverse:'reverse',vehicleLeft:'left',vehicleRight:'right'})[id])));
$('vehicleStop')?.addEventListener('click',()=>toast('Vehicle stopped'));

async function playTimeline(){
 const rows=await store.all('projects');const record=rows.find(x=>x.kind==='studio:animation-timeline');const items=record?.data||[];if(!items.length){toast('Timeline empty hai');return;}
 timelineStop=false;
 for(const item of items){if(timelineStop)break;const assets=await store.all('assets');const asset=assets.find(a=>a.id===item.characterId);if(asset){try{await loadCharacter(asset.id);}catch(e){console.warn(e);}}
 const ok=playAction(item.action,item.repeat==='loop');if(!ok)toast(`${item.action}: matching model animation clip nahi mila`);
 const repeat=item.repeat==='loop'?1:Math.max(1,Number(item.repeat)||1);for(let n=0;n<repeat&&!timelineStop;n++)await new Promise(resolve=>setTimeout(resolve,item.duration*1000));
 }
 viewport()?.stopSelectedAnimation();
}
$('playTimeline')?.addEventListener('click',playTimeline);
$('stopTimeline')?.addEventListener('click',()=>{timelineStop=true;viewport()?.stopSelectedAnimation();});

$('storyToDirector')?.addEventListener('click',async()=>{const records=await store.all('projects');const story=records.find(x=>x.kind==='studio:storyboard')?.data||[];if(!story.length){toast('Pehle storyboard banao');return;}const shots=story.map((scene,i)=>({id:`story-${Date.now()}-${i}`,characterId:'',characterName:'Unassigned',action:scene.note||'Plan scene',camera:'Cinematic',duration:scene.duration,move:''}));const old=records.find(x=>x.kind==='studio:manual-shots');await store.put('projects',{id:old?.id||crypto.randomUUID(),kind:'studio:manual-shots',name:'studio:manual-shots',createdAt:old?.createdAt||Date.now(),updatedAt:Date.now(),data:shots});toast('Storyboard Director shot list me bhej diya; page reopen karo');});

$('startCapture')?.addEventListener('click',()=>{
 const canvas=viewport()?.getCanvas();if(!canvas?.captureStream){toast('Canvas video capture supported nahi hai');return;}
 if(!window.MediaRecorder){toast('MediaRecorder is device par available nahi hai');return;}
 try{const stream=canvas.captureStream(30);const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);recordedChunks=[];recorder.ondataavailable=e=>{if(e.data?.size)recordedChunks.push(e.data);};recorder.onstop=()=>{const blob=new Blob(recordedChunks,{type:recorder.mimeType||'video/webm'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=`hemanta-scene-${Date.now()}.webm`;link.click();setTimeout(()=>URL.revokeObjectURL(url),5000);$('captureStatus').textContent=`Recording ready · ${(blob.size/1048576).toFixed(1)} MB · WebM`;stream.getTracks().forEach(track=>track.stop());};recorder.start(1000);$('startCapture').disabled=true;$('stopCapture').disabled=false;$('captureStatus').textContent='Recording viewport at 30 FPS…';}catch(error){console.error(error);toast('Recording start nahi hua');}
});
$('stopCapture')?.addEventListener('click',()=>{if(recorder&&recorder.state!=='inactive')recorder.stop();$('startCapture').disabled=false;$('stopCapture').disabled=true;});

window.addEventListener('hemanta-assets-updated',refreshAssetSelectors);
refreshAssetSelectors().catch(console.error);
})();
