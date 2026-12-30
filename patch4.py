from pathlib import Path
from datetime import datetime
import shutil

root = Path.cwd()
html = root/'app/src/main/assets/index.html'
css = root/'app/src/main/assets/styles.css'
js = root/'app/src/main/assets/js/character-library.js'

for p in (html, css, js):
    if not p.is_file():
        raise SystemExit(f'MISSING: {p}')

h, c, j = html.read_text(), css.read_text(), js.read_text()

if 'id="clAppearanceTools"' in h:
    raise SystemExit('Patch 4 already installed.')

if 'id="clInspectorColor"' not in h or 'function applyInspectorColor()' not in j:
    raise SystemExit('Patch 3 inspector missing. No files changed.')

marker = '  <div class="cl-property-section">\n   <span class="eyebrow">TRANSFORM</span>'
if h.count(marker) != 1:
    raise SystemExit('Transform section not found uniquely.')

ui = '''  <div class="cl-property-section cl-appearance-tools" id="clAppearanceTools">
   <span class="eyebrow">CHARACTER APPEARANCE</span>
   <label>Skin <input id="clSkinColor" type="color" value="#c98f68"></label>
   <button type="button" class="secondary" id="clApplySkin">Apply Skin</button>
   <label>Hair <input id="clHairColor" type="color" value="#30231e"></label>
   <button type="button" class="secondary" id="clApplyHair">Apply Hair</button>
   <div class="cl-appearance-actions">
    <button type="button" class="secondary" id="clResetPart">Reset Selected Part</button>
    <button type="button" class="primary" id="clSaveAppearance">Save Appearance</button>
   </div>
   <small id="clAppearanceStatus">Skin/Hair presets mesh names ke hisaab se apply honge.</small>
  </div>
'''
h = h.replace(marker, ui + marker, 1)

c += '''
/* Character Studio Appearance Patch 4 */
.cl-appearance-tools{align-items:flex-start!important;flex-direction:column!important;width:100%;gap:9px!important}
.cl-appearance-tools>label{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;font-size:12px;color:var(--text)}
.cl-appearance-tools input[type=color]{width:54px;height:32px;padding:2px;border:1px solid var(--line);border-radius:8px;background:var(--panel2)}
.cl-appearance-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%}
.cl-appearance-tools button{min-height:34px}
.cl-appearance-tools small{color:var(--muted);font-size:10px;line-height:1.45}
'''

functions = r'''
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
 if(transform) transform.update();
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

'''

if j.count('function selectPart(){') != 1:
    raise SystemExit('selectPart function not found uniquely.')

j = j.replace('function selectPart(){', functions+'function selectPart(){', 1)

old = ' selectedObject=object||selected.root;\n if(transform){'
new = ' selectedObject=object||selected.root;\n clCapturePartBaseline(selectedObject);\n if(transform){'
if j.count(old) != 1:
    raise SystemExit('Selected object anchor mismatch.')
j = j.replace(old, new, 1)

old = ' selected=character;\n selected.root.visible=true;'
new = ' selected=character;\n clRestoreAppearance(selected);\n selected.root.visible=true;'
if j.count(old) != 1:
    raise SystemExit('Character selection anchor mismatch.')
j = j.replace(old, new, 1)

old = """ $('clearTimeline')?.addEventListener('click',()=>{
  currentClip={name:'Untitled',keyframes:[]};
  currentTime=0;
  renderTimeline();
  updateTimeUI();
  setStatus('Timeline cleared');
 });
}
"""
new = """ $('clearTimeline')?.addEventListener('click',()=>{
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
}
"""
if j.count(old) != 1:
    raise SystemExit('bindUI anchor mismatch. No files changed.')
j = j.replace(old, new, 1)

stamp = datetime.now().strftime('%Y%m%d_%H%M%S')
for p in (html, css, js):
    shutil.copy2(p, Path(str(p)+'.bak_patch4_'+stamp))

html.write_text(h)
css.write_text(c)
js.write_text(j)

print('SUCCESS: Patch 4 installed.')
print('Backup:', stamp)
print('Skin/Hair presets + Reset Part + Save/Restore Appearance added.')
