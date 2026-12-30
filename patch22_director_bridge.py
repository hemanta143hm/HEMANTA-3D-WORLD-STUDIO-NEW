from pathlib import Path
from datetime import datetime
import shutil, subprocess, sys

p=Path('app/src/main/assets/js/character-library.js')
s=p.read_text()
start=s.find('function sendClipToDirector(){')
end=s.find('\nfunction chooseClip(){',start)

if start<0 or end<0:
 sys.exit('ERROR: Function nahi mili. File unchanged.')

if 'HEMANTA_DIRECTOR_BRIDGE_PATCH_22' in s:
 print('Patch 22 already installed.')
 sys.exit(0)

bak=p.with_name(p.name+'.bak_director_bridge_'+datetime.now().strftime('%Y%m%d_%H%M%S'))
shutil.copy2(p,bak)

new=r'''// HEMANTA_DIRECTOR_BRIDGE_PATCH_22
function sendClipToDirector(){
 if(!selected || !currentClip?.keyframes?.length){
  setStatus('Pehle character select karke animation keyframes banao.');
  return;
 }
 try{
  const frame=document.getElementById('originalManualStudioFrame') ||
   window.parent?.document?.getElementById('originalManualStudioFrame');
  const studio=frame?.contentWindow?.studio;

  if(!studio || typeof studio.playLibraryClip!=='function'){
   setStatus('Manual Director ready nahi hai. Pehle Manual Director open karo.');
   return;
  }

  const clip=JSON.parse(JSON.stringify(currentClip));
  const name=String(selected.name || selected.root?.name || '').trim();

  if(!name){
   setStatus('Selected character ka naam nahi mila.');
   return;
  }

  if(studio.playLibraryClip(name,clip,{loop:true})){
   setStatus('Success: '+name+' ka animation Manual Director mein play ho raha hai.');
   return;
  }

  const available=Array.isArray(studio.heroes)
   ? studio.heroes.filter(h=>h?.enabled!==false).map(h=>h?.name).filter(Boolean)
   : [];

  setStatus(available.length
   ? 'Matching character nahi mila. Available: '+available.slice(0,5).join(', ')
   : 'Director mein character load karo, phir dobara bhejo.');

 }catch(error){
  console.error('Director bridge failed:',error);
  setStatus('Director bridge error: '+(error?.message||'Unknown error'));
 }
}
'''

p.write_text(s[:start]+new+s[end:])

r=subprocess.run(['node','--check',str(p)],capture_output=True,text=True)
if r.returncode:
 shutil.copy2(bak,p)
 print(r.stderr)
 sys.exit('Syntax error. Original restored.')

r=subprocess.run(['git','diff','--check'],capture_output=True,text=True)
if r.returncode:
 shutil.copy2(bak,p)
 print(r.stderr)
 sys.exit('Diff error. Original restored.')

print('SUCCESS: Patch 22 installed.')
print('Backup:',bak)
print('JS syntax: PASS')
print('Git diff: PASS')
