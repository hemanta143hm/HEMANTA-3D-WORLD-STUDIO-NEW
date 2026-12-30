from pathlib import Path
from datetime import datetime
import shutil

hfile=Path('app/src/main/assets/index.html')
cfile=Path('app/src/main/assets/styles.css')
jfile=Path('app/src/main/assets/js/character-library.js')

h,c,j=hfile.read_text(),cfile.read_text(),jfile.read_text()

if 'clDeleteSelectedKeyframe' in h:
    raise SystemExit('Patch 11 already installed.')

anchor='''     <button type="button" class="secondary" id="clClearKeyframes">Clear Timeline</button>'''
if h.count(anchor)!=1:
    raise SystemExit('Timeline HTML anchor missing.')

h=h.replace(anchor,anchor+'''
     <button type="button" class="secondary" id="clDeleteSelectedKeyframe">Delete Selected Frame</button>''',1)

c+='''
/* Patch 11 - Keyframe selection */
.cl-keyframe-item.selected{
 outline:2px solid var(--accent,#7c8cff);
 background:rgba(124,140,255,.18);
}
'''

anchor='function clRenderKeyframes(){'
code='''let clSelectedKeyframe=-1;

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

'''
if j.count(anchor)!=1:
    raise SystemExit('Timeline renderer anchor missing.')
j=j.replace(anchor,code+anchor,1)

old='''  button.title=frame.name||('Frame '+(index+1));
  button.addEventListener('click',()=>{
   clApplyKeyframe(index);
  });'''

new='''  button.title=frame.name||('Frame '+(index+1));
  if(index===clSelectedKeyframe) button.classList.add('selected');
  button.addEventListener('click',()=>{
   clSelectedKeyframe=index;
   clRenderKeyframes();
   clApplyKeyframe(index);
  });'''

if j.count(old)!=1:
    raise SystemExit('Keyframe button anchor missing.')
j=j.replace(old,new,1)

anchor=" $('clClearKeyframes')?.addEventListener('click',clClearKeyframes);"
if j.count(anchor)!=1:
    raise SystemExit('Timeline listener anchor missing.')
j=j.replace(anchor,anchor+'''
 $('clDeleteSelectedKeyframe')?.addEventListener('click',clDeleteSelectedKeyframe);''',1)

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
for p in (hfile,cfile,jfile):
 shutil.copy2(p,Path(str(p)+'.bak_patch11_'+stamp))

hfile.write_text(h)
cfile.write_text(c)
jfile.write_text(j)

print('SUCCESS: Patch 11 installed.')
print('Backup:',stamp)
print('Individual keyframe selection and deletion added.')
