from pathlib import Path
from datetime import datetime
import shutil

html=Path('app/src/main/assets/index.html')
css=Path('app/src/main/assets/styles.css')
js=Path('app/src/main/assets/js/character-library.js')

h=html.read_text()
c=css.read_text()
j=js.read_text()

if 'clEasyCharacterControls' in h:
    raise SystemExit('Patch 21 already installed.')

# Add a safe control panel after the dashboard.
anchor='id="clStudioDashboard"'
if anchor not in h:
    raise SystemExit('Dashboard anchor missing. No files changed.')

end=h.index('</section>',h.index(anchor))+len('</section>')

panel='''
<section id="clEasyCharacterControls" class="cl-easy-controls">
 <div class="cl-easy-controls-heading">
  <strong>QUICK CHARACTER CONTROLS</strong>
  <span>Simple tools</span>
 </div>
 <div class="cl-easy-controls-grid">
  <button type="button" id="clEasyResetTransform">Reset Transform</button>
  <button type="button" id="clEasyCenterCharacter">Center Character</button>
  <button type="button" id="clEasyFocusCharacter">Focus Character</button>
 </div>
 <p id="clEasyControlStatus" aria-live="polite">Select a character to use these controls.</p>
</section>
'''
h=h[:end]+panel+h[end:]

style='''
/* PATCH 21 - EASY CHARACTER CONTROLS */
.cl-easy-controls{
 width:100%;
 box-sizing:border-box;
 margin:9px 0;
 padding:11px;
 border:1px solid rgba(140,160,210,.2);
 border-radius:12px;
 background:rgba(100,120,170,.07);
}
.cl-easy-controls-heading{
 display:flex;
 justify-content:space-between;
 align-items:center;
 gap:8px;
 margin-bottom:9px;
 font-size:11px;
}
.cl-easy-controls-heading span{
 font-size:9px;
 opacity:.65;
}
.cl-easy-controls-grid{
 display:grid;
 grid-template-columns:repeat(3,minmax(0,1fr));
 gap:7px;
}
.cl-easy-controls-grid button{
 min-width:0;
 min-height:39px;
 padding:7px;
 border:1px solid rgba(140,160,210,.23);
 border-radius:9px;
 background:rgba(100,125,180,.14);
 color:inherit;
 font-size:10px;
 font-weight:650;
 cursor:pointer;
}
#clEasyControlStatus{
 margin:8px 0 0;
 font-size:10px;
 opacity:.7;
}
@media(max-width:390px){
 .cl-easy-controls-grid{grid-template-columns:1fr}
 .cl-easy-controls-grid button{text-align:left;padding:9px 11px}
}
'''

script='''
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
'''

needle='function bindUI(){'
if needle not in j:
    raise SystemExit('bindUI anchor missing. No files changed.')

j=j.replace(needle,needle+'\n clBindEasyCharacterControls();\n',1)

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
for p in (html,css,js):
 shutil.copy2(p,Path(str(p)+'.bak_patch21_'+stamp))

html.write_text(h)
css.write_text(c+style)
js.write_text(j.rstrip()+'\n'+script+'\n')

print('SUCCESS: Patch 21 installed.')
print('Backup:',stamp)
print('Simple character control panel added.')
