from pathlib import Path
from datetime import datetime
import shutil

hf=Path('app/src/main/assets/index.html')
cf=Path('app/src/main/assets/styles.css')
jf=Path('app/src/main/assets/js/character-library.js')

h,c,j=hf.read_text(),cf.read_text(),jf.read_text()

if 'clPoseCategoryFilter' in h:
 raise SystemExit('Patch 13 already installed.')

anchor='''    <input id="clPoseName" type="text" maxlength="40" placeholder="Pose name (e.g. Walking)">'''
if h.count(anchor)!=1:
 raise SystemExit('Pose name input anchor missing.')

h=h.replace(anchor,anchor+'''
    <select id="clPoseCategoryFilter">
     <option value="All">All Categories</option>
     <option value="Standing">Standing</option>
     <option value="Walking">Walking</option>
     <option value="Running">Running</option>
     <option value="Sitting">Sitting</option>
     <option value="Custom">Custom</option>
    </select>
    <input id="clPoseSearch" type="search" placeholder="Search saved poses...">
    <select id="clNewPoseCategory">
     <option value="Custom">New Pose: Custom</option>
     <option value="Standing">Standing</option>
     <option value="Walking">Walking</option>
     <option value="Running">Running</option>
     <option value="Sitting">Sitting</option>
    </select>''',1)

c+='''
/* Patch 13 - Pose search and categories */
.cl-pose-library select,
.cl-pose-library input{
 width:100%;
 min-width:0;
 box-sizing:border-box;
}
'''

# Save selected category
old=""" pose.name=name;
 const poses=clReadPoses();"""
new=""" pose.name=name;
 pose.category=$('clNewPoseCategory')?.value||'Custom';
 const poses=clReadPoses();"""
if j.count(old)!=1:
 raise SystemExit('Save pose anchor missing.')
j=j.replace(old,new,1)

# Filter poses in renderer
old=""" const matching=poses.map((pose,index)=>({pose,index}))
  .filter(item=>!selected || item.pose.character===selected.name);"""
new=""" const category=$('clPoseCategoryFilter')?.value||'All';
 const search=($('clPoseSearch')?.value||'').trim().toLowerCase();
 const matching=poses.map((pose,index)=>({pose,index}))
  .filter(item=>!selected || item.pose.character===selected.name)
  .filter(item=>category==='All' || (item.pose.category||'Custom')===category)
  .filter(item=>(item.pose.name||'').toLowerCase().includes(search));"""
if j.count(old)!=1:
 raise SystemExit('Pose filtering anchor missing.')
j=j.replace(old,new,1)

# Show category on pose row
old="""  name.textContent=pose.name||'Saved Pose';"""
new="""  name.textContent=(pose.name||'Saved Pose')+' · '+(pose.category||'Custom');"""
if j.count(old)!=1:
 raise SystemExit('Pose label anchor missing.')
j=j.replace(old,new,1)

# Bind filters
anchor=" $('clPoseRedo')?.addEventListener('click',clPoseRedo);"
if j.count(anchor)!=1:
 raise SystemExit('Pose listener anchor missing.')
j=j.replace(anchor,anchor+"""
 $('clPoseCategoryFilter')?.addEventListener('change',clRenderPoseLibrary);
 $('clPoseSearch')?.addEventListener('input',clRenderPoseLibrary);
 $('clNewPoseCategory')?.addEventListener('change',()=>{});
""",1)

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
for p in (hf,cf,jf):
 shutil.copy2(p,Path(str(p)+'.bak_patch13_'+stamp))

hf.write_text(h)
cf.write_text(c)
jf.write_text(j)

print('SUCCESS: Patch 13 installed.')
print('Backup:',stamp)
print('Pose search and category filters added.')
