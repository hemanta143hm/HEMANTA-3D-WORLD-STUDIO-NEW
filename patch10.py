from pathlib import Path
from datetime import datetime
import shutil

base=Path('app/src/main/assets')
hfile=base/'index.html'
cfile=base/'styles.css'
jfile=base/'js/character-library.js'

h,c,j=hfile.read_text(),cfile.read_text(),jfile.read_text()

if 'clKeyframeTimeline' in h or 'function clAddPoseKeyframe' in j:
    raise SystemExit('Patch 10 already installed.')

anchor='    <div class="cl-pose-animation-controls">'
if h.count(anchor)!=1:
    raise SystemExit('Timeline insertion anchor missing.')

ui='''    <div class="cl-keyframe-editor" id="clKeyframeTimeline">
     <strong>KEYFRAME TIMELINE</strong>
     <div class="cl-keyframe-actions">
      <button type="button" class="primary" id="clAddPoseKeyframe">Add Frame</button>
      <button type="button" class="secondary" id="clPlayKeyframes">Play Timeline</button>
      <button type="button" class="secondary" id="clStopKeyframes">Stop</button>
     </div>
     <div class="cl-keyframe-track" id="clKeyframeTrack">
      <small>No keyframes added.</small>
     </div>
     <button type="button" class="secondary" id="clClearKeyframes">Clear Timeline</button>
    </div>
'''

h=h.replace(anchor,ui+anchor,1)

c+='''
/* Patch 10 - Keyframe Timeline */
.cl-keyframe-editor{
 display:flex;
 flex-direction:column;
 gap:8px;
 margin-top:10px;
 padding:10px;
 border:1px solid var(--border-color,rgba(255,255,255,.12));
 border-radius:10px;
}
.cl-keyframe-editor strong{
 font-size:11px;
 letter-spacing:1px;
}
.cl-keyframe-actions{
 display:grid;
 grid-template-columns:1fr 1fr;
 gap:6px;
}
.cl-keyframe-actions button{
 min-height:32px;
 font-size:10px;
}
.cl-keyframe-track{
 display:flex;
 gap:7px;
 overflow-x:auto;
 padding:7px 2px;
 min-height:45px;
}
.cl-keyframe-item{
 min-width:48px;
 min-height:38px;
 border:1px solid rgba(255,255,255,.2);
 border-radius:7px;
 padding:5px;
 font-size:10px;
}
.cl-keyframe-item.active{
 outline:2px solid var(--accent,#7c8cff);
}
'''

code=r'''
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
 const pose=clCapturePose();
 if(!pose){
  clAppearanceStatus('Pehle character select karo.');
  return;
 }
 clKeyframes.push({
  name:'Frame '+(clKeyframes.length+1),
  pose
 });
 clSaveKeyframes();
 clRenderKeyframes();
 clAppearanceStatus('Keyframe added.');
}

function clRenderKeyframes(){
 const track=$('clKeyframeTrack');
 if(!track) return;
 track.replaceChildren();

 if(!clKeyframes.length){
  const empty=document.createElement('small');
  empty.textContent='No keyframes added.';
  track.appendChild(empty);
  return;
 }

 clKeyframes.forEach((frame,index)=>{
  const button=document.createElement('button');
  button.type='button';
  button.className='cl-keyframe-item';
  button.textContent=String(index+1);
  button.title=frame.name||('Frame '+(index+1));
  button.addEventListener('click',()=>{
   clApplyKeyframe(index);
  });
  track.appendChild(button);
 });
}

function clApplyKeyframe(index){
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
 clStopKeyframes();
 clKeyframes=[];
 clSaveKeyframes();
 clRenderKeyframes();
 clAppearanceStatus('Timeline cleared.');
}

'''

anchor='function clStopPoseAnimation(){'
if j.count(anchor)!=1:
    raise SystemExit('Timeline JS insertion anchor missing.')

j=j.replace(anchor,code+anchor,1)

anchor=" $('clStopPoseAnimation')?.addEventListener('click',clStopPoseAnimation);"
if j.count(anchor)!=1:
    raise SystemExit('Timeline event binding anchor missing.')

j=j.replace(anchor,anchor+'''
 $('clAddPoseKeyframe')?.addEventListener('click',clAddPoseKeyframe);
 $('clPlayKeyframes')?.addEventListener('click',clPlayKeyframes);
 $('clStopKeyframes')?.addEventListener('click',clStopKeyframes);
 $('clClearKeyframes')?.addEventListener('click',clClearKeyframes);
 clLoadKeyframes();''',1)

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
for p in (hfile,cfile,jfile):
 shutil.copy2(p,Path(str(p)+'.bak_patch10_'+stamp))

hfile.write_text(h)
cfile.write_text(c)
jfile.write_text(j)

print('SUCCESS: Patch 10 installed.')
print('Backup:',stamp)
print('Keyframe Timeline and playback added.')
