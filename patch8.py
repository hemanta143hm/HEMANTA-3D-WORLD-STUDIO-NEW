from pathlib import Path
from datetime import datetime
import shutil

base=Path('app/src/main/assets')
html=base/'index.html'
css=base/'styles.css'
js=base/'js/character-library.js'

h,c,j=html.read_text(),css.read_text(),js.read_text()

if 'clPoseDuration' in h or 'function clPlayPose(index)' in j:
    raise SystemExit('Patch 8 already installed.')

anchor='''    <div id="clPoseList" class="cl-pose-list">
     <small>No saved poses yet.</small>
    </div>
   </div>'''

if h.count(anchor)!=1:
    raise SystemExit('Pose Library HTML anchor missing. No files changed.')

ui='''    <div class="cl-pose-animation-controls">
     <label for="clPoseDuration">Animation Duration (seconds)</label>
     <input id="clPoseDuration" type="number" min="0.2" max="10" step="0.1" value="1.5">
     <button type="button" class="secondary" id="clStopPoseAnimation">Stop Animation</button>
    </div>
'''

h=h.replace(anchor,anchor.replace('   </div>',ui+'   </div>'),1)

c+='''
/* Patch 8 - Pose Animation */
.cl-pose-animation-controls{
 display:flex;
 flex-direction:column;
 gap:6px;
 margin-top:7px;
}
.cl-pose-animation-controls label{
 font-size:11px;
 opacity:.8;
}
.cl-pose-animation-controls input{
 width:100%;
 box-sizing:border-box;
}
.cl-pose-animation-controls button{
 min-height:32px;
 font-size:11px;
}
.cl-pose-row{
 grid-template-columns:minmax(0,1fr) auto auto auto;
}
'''

code=r'''
let clPoseAnimationFrame=0;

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

'''

anchor='function clRenderPoseLibrary(){'
if j.count(anchor)!=1:
    raise SystemExit('Pose renderer anchor missing.')

j=j.replace(anchor,code+anchor,1)

old="""  apply.addEventListener('click',()=>clApplyPose(index));
  const del=document.createElement('button');"""

new="""  apply.addEventListener('click',()=>clApplyPose(index));
  const play=document.createElement('button');
  play.type='button';
  play.className='primary';
  play.textContent='Play';
  play.addEventListener('click',()=>clPlayPose(index));
  const del=document.createElement('button');"""

if j.count(old)!=1:
    raise SystemExit('Pose row button anchor missing.')

j=j.replace(old,new,1)

old="""  row.append(name,apply,del);
  list.appendChild(row);"""

new="""  row.append(name,apply,play,del);
  list.appendChild(row);"""

if j.count(old)!=1:
    raise SystemExit('Pose row layout anchor missing.')

j=j.replace(old,new,1)

anchor=" $('clSavePose')?.addEventListener('click',clSavePose);"
if j.count(anchor)!=1:
    raise SystemExit('Pose save listener anchor missing.')

j=j.replace(anchor,anchor+"""
 $('clStopPoseAnimation')?.addEventListener('click',clStopPoseAnimation);""",1)

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
for p in (html,css,js):
 shutil.copy2(p,Path(str(p)+'.bak_patch8_'+stamp))

html.write_text(h)
css.write_text(c)
js.write_text(j)

print('SUCCESS: Patch 8 installed.')
print('Backup:',stamp)
print('Smooth pose animation, Play and Stop controls added.')
