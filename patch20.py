from pathlib import Path
from datetime import datetime
import shutil

html=Path('app/src/main/assets/index.html')
css=Path('app/src/main/assets/styles.css')
js=Path('app/src/main/assets/js/character-library.js')

h=html.read_text()
c=css.read_text()
j=js.read_text()

if 'clStudioDashboard' in h:
    raise SystemExit('Patch 20 already installed.')

anchor='id="clQuickActions"'
if anchor not in h:
    raise SystemExit('Quick Actions anchor missing. No files changed.')

pos=h.index(anchor)
start=h.rfind('<',0,pos)

dashboard='''<section id="clStudioDashboard" class="cl-studio-dashboard">
 <div class="cl-dashboard-heading">
  <strong>CHARACTER STUDIO</strong>
  <span id="clDashboardStatus">Ready</span>
 </div>
 <div class="cl-dashboard-grid">
  <div class="cl-dashboard-card">
   <small>Total Characters</small>
   <strong id="clDashboardTotal">0</strong>
  </div>
  <div class="cl-dashboard-card">
   <small>Imported</small>
   <strong id="clDashboardImported">0</strong>
  </div>
  <div class="cl-dashboard-card">
   <small>Selected</small>
   <strong id="clDashboardSelected">None</strong>
  </div>
 </div>
</section>
'''
h=h[:start]+dashboard+h[start:]

style='''
/* PATCH 20 - EASY STUDIO DASHBOARD */
.cl-studio-dashboard{
 width:100%;
 box-sizing:border-box;
 margin:8px 0 12px;
 padding:12px;
 border:1px solid rgba(140,160,210,.2);
 border-radius:12px;
 background:rgba(100,120,170,.08);
}
.cl-dashboard-heading{
 display:flex;
 justify-content:space-between;
 align-items:center;
 gap:8px;
 margin-bottom:10px;
 font-size:11px;
 letter-spacing:.7px;
}
.cl-dashboard-heading span{
 font-size:10px;
 opacity:.7;
 letter-spacing:0;
}
.cl-dashboard-grid{
 display:grid;
 grid-template-columns:repeat(3,minmax(0,1fr));
 gap:8px;
}
.cl-dashboard-card{
 min-width:0;
 padding:10px 8px;
 border:1px solid rgba(140,160,210,.15);
 border-radius:9px;
 background:rgba(100,120,170,.09);
}
.cl-dashboard-card small{
 display:block;
 font-size:9px;
 opacity:.7;
 margin-bottom:5px;
}
.cl-dashboard-card strong{
 display:block;
 font-size:17px;
 overflow-wrap:anywhere;
}
@media(max-width:380px){
 .cl-dashboard-grid{grid-template-columns:1fr}
 .cl-dashboard-card{padding:8px}
}
'''

script='''
// PATCH 20 - EASY STUDIO DASHBOARD
function clUpdateStudioDashboard(){
 const total=document.getElementById('clDashboardTotal');
 const imported=document.getElementById('clDashboardImported');
 const selectedName=document.getElementById('clDashboardSelected');
 const status=document.getElementById('clDashboardStatus');

 if(total) total.textContent=String(characters.length);
 if(imported) imported.textContent=String(
  characters.filter(item=>item.imported).length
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

'''

if 'function bindUI(){' not in j:
    raise SystemExit('bindUI anchor missing. No files changed.')

j=j.replace('function bindUI(){',
 'function bindUI(){\n clUpdateStudioDashboard();\n',1)
j += '\n'+script

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
for p in (html,css,js):
 shutil.copy2(p,Path(str(p)+'.bak_patch20_'+stamp))

html.write_text(h)
css.write_text(c+style)
js.write_text(j)

print('SUCCESS: Patch 20 installed.')
print('Backup:',stamp)
print('Character Studio dashboard added.')
