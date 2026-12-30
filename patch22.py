from pathlib import Path
from datetime import datetime
import shutil

p=Path('app/src/main/assets/js/character-library.js')
j=p.read_text()

if 'PATCH 22 - MANUAL DIRECTOR BRIDGE' in j:
    raise SystemExit('Patch 22 already installed.')

# The previous patches were appended after the original IIFE.
# Move its closing marker to the true end so all patch functions
# can access the original Character Studio variables.
marker=')();'
if j.count(marker) != 1:
    raise SystemExit(
        'Expected exactly one original IIFE closing marker; file unchanged.'
    )

stamp=datetime.now().strftime('%Y%m%d_%H%M%S')
shutil.copy2(p,Path(str(p)+'.bak_patch22_'+stamp))

j=j.replace(marker,'',1).rstrip()

bridge='''
// PATCH 22 - MANUAL DIRECTOR BRIDGE

function clNotifyCharacterSelection(){
 if(!selected || !selected.root || typeof window==='undefined') return;

 window.dispatchEvent(new CustomEvent(
  'hemanta:character-selected',
  {detail:{
   name:selected.name,
   character:selected,
   root:selected.root
  }}
 ));
}

function clPublishCharacterToDirector(){
 if(!selected || !selected.root){
  clEasyControlMessage('Pehle character select karo.');
  return false;
 }

 const detail={
  name:selected.name,
  character:selected,
  root:selected.root,
  source:selected.source,
  imported:!!selected.imported
 };

 window.dispatchEvent(new CustomEvent(
  'hemanta:director-character-request',
  {detail}
 ));

 clEasyControlMessage(
  'Character Director ko bhejne ki request send ho gayi.'
 );
 return true;
}

function clBindDirectorBridge(){
 if(typeof window==='undefined') return;

 window.HEMANTA_CHARACTER_BRIDGE={
  getSelectedCharacter:function(){
   return selected || null;
  },
  getCharacters:function(){
   return characters.slice();
  },
  sendToDirector:clPublishCharacterToDirector,
  getSelectedRoot:function(){
   return selected ? selected.root : null;
  }
 };

 const button=document.getElementById('clSendToDirector');
 if(button && button.dataset.directorBridgeBound!=='true'){
  button.dataset.directorBridgeBound='true';
  button.addEventListener('click',function(){
   clPublishCharacterToDirector();
  });
 }
}
'''

# Add bridge binding to the existing UI initializer.
needle='function bindUI(){'
if needle not in j:
    raise SystemExit('bindUI function not found; backup preserved.')

j=j.replace(
 needle,
 needle+'\n clBindDirectorBridge();\n',
 1
)

# Notify connected modules when the selected character changes.
old=''' const result=clOriginalShowCharacter.apply(this,arguments);
 clUpdateStudioDashboard();
 return result;'''

new=''' const result=clOriginalShowCharacter.apply(this,arguments);
 clUpdateStudioDashboard();
 clNotifyCharacterSelection();
 return result;'''

if old in j:
    j=j.replace(old,new,1)

j=j.rstrip()+'\n'+bridge+'\n})();\n'
p.write_text(j)

print('SUCCESS: Patch 22 installed.')
print('Backup:',stamp)
print('Character Studio scope repaired.')
print('Manual Director bridge API added.')
