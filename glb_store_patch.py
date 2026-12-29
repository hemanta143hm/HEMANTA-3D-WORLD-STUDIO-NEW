from pathlib import Path

main = Path("app/src/main/assets/manual-studio/js/main.js")
s = main.read_text()

def replace_once(old, new, label):
    global s
    if old not in s:
        raise SystemExit("STOP: " + label + " not found. No files written.")
    s = s.replace(old, new, 1)

replace_once(
'document.querySelectorAll("#characterStore .hero").forEach(b=>b.addEventListener("click",()=>addHeroToMap(+b.dataset.hero)));',
'''$("characterStore").addEventListener("click",e=>{
 const b=e.target.closest(".hero[data-hero]");
 if(b)addHeroToMap(Number(b.dataset.hero));
});''',
"Store click listener")

replace_once(
''' selected=i;
 renderMapCharacters();
 $("shirt").value=h.base.shirt;
 $("skin").value=h.base.skin;
 $("hair").value=h.base.hair;
 msg(`${h.name||"Hero "+(i+1)} selected.`);''',
''' selected=i;
 importedActive=false;
 renderMapCharacters();
 if(!h.isImported){
  $("shirt").value=h.base.shirt;
  $("skin").value=h.base.skin;
  $("hair").value=h.base.hair;
 }
 msg(`${h.name||"Hero "+(i+1)} selected.`);''',
"selectHero")

start = s.index("function importAnimeCharacter(file){")
end = s.index("function speak(text)", start)

s = s[:start] + r'''function importAnimeCharacter(file,companionFiles=[]){
 if(!file)return;
 if(!/\.(glb|gltf)$/i.test(file.name)){
  msg("Sirf .glb ya .gltf 3D model select karo.");return;
 }
 const status=$("modelStatus");
 status.textContent="Loading "+file.name+" ...";
 const url=URL.createObjectURL(file);
 const extra={...(window.importExtras||{})},extraUrls=[];
 for(const f of companionFiles){
  if(f&&f!==file){
   const u=URL.createObjectURL(f);
   extra[decodeURIComponent(f.name)]=u;
   extra[decodeURIComponent((f.webkitRelativePath||f.name).split("/").pop())]=u;
   extraUrls.push(u);
  }
 }
 const manager=new THREE.LoadingManager();
 manager.setURLModifier(u=>{
  const key=decodeURIComponent(u.split("?")[0].split("/").pop());
  return extra[key]||u;
 });
 new GLTFLoader(manager).load(url,gltf=>{
  URL.revokeObjectURL(url);
  try{
   const wrapper=new THREE.Group(),model=gltf.scene;
   wrapper.add(model);scene.add(wrapper);
   model.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(model);
   const size=bounds.getSize(new THREE.Vector3());
   const center=bounds.getCenter(new THREE.Vector3());
   if(!Number.isFinite(size.y)||size.y<.01){
    scene.remove(wrapper);
    throw new Error("Model ka size invalid hai.");
   }
   const scale=2.65/size.y;
   model.scale.setScalar(scale);
   model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
   wrapper.visible=false;
   const clips=gltf.animations||[];
   const name=file.name.replace(/\.(glb|gltf)$/i,"");
   const hero={
    root:wrapper,model,name,onMap:false,userData:{},
    isImported:true,
    mixer:clips.length?new THREE.AnimationMixer(model):null,
    clips,action:"idle",t:0,emotion:"happy",talkUntil:0
   };
   const index=heroes.length;
   heroes.push(hero);
   const button=document.createElement("button");
   button.className="hero";
   button.dataset.hero=String(index);
   button.textContent="＋ "+name+" (Add)";
   $("characterStore").appendChild(button);
   updateCharacterStore();
   importedRoot=wrapper;importedMixer=hero.mixer;
   importedClips=clips;importedActive=false;
   status.textContent="Store mein added: "+file.name+" | Animations: "+clips.length;
   msg(name+" Character Store mein add ho gaya. Store se Map mein add karo.");
  }catch(err){
   console.error(err);
   status.textContent="Model setup failed: "+err.message;
   msg("Model setup error: "+err.message);
  }finally{extraUrls.forEach(u=>URL.revokeObjectURL(u));}
 },undefined,error=>{
  URL.revokeObjectURL(url);
  extraUrls.forEach(u=>URL.revokeObjectURL(u));
  console.error(error);
  status.textContent="Model load failed.";
  msg("GLB load nahi hua. Valid GLB/GLTF files try karo.");
 });
}
''' + s[end:]

start = s.index("function action(a){")
end = s.index("function importAnimeCharacter", start)

new_action = r"""function action(a){
 if(selected<0||!heroes[selected]?.onMap){msg("Pehle Map se character select karo.");return;}
 const h=heroes[selected];
 continuousMove=(a==="walk"||a==="run");
 if(h.isImported){
  const words={walk:["walk","walking"],run:["run","running"],dance:["dance","dancing"],clap:["clap","clapping"],jump:["jump","jumping"],wave:["wave","waving"],talk:["talk","speak","talking"],laugh:["laugh","laughing"],cheer:["cheer","victory"],bow:["bow","greeting"],idle:["idle","stand"]};
  const terms=words[a]||[a];
  const clip=(h.clips||[]).find(c=>terms.some(w=>(c.name||"").toLowerCase().includes(w)));
  if(h.mixer){
   h.mixer.stopAllAction();
   if(clip){h.mixer.clipAction(clip).reset().fadeIn(.2).play();msg("Imported character animation: "+clip.name);}
   else msg("Is model mein "+a+" animation nahi hai.");
  }else msg("Is GLB model mein animation clips nahi hain.");
  return;
 }
 h.action=a;h.t=0;
 msg(`Hero ${selected+1}: ${a.toUpperCase()}`);
 if(a==="talk")speak("Namaste dost! Kya haal hai?");
 if(a==="laugh")speak("Hahaha! Bahut maza aaya!");
}

"""
s = s[:start] + new_action + s[end:]

replace_once(
'function speak(text){if(selected<0||!heroes[selected]?.onMap)return;const h=heroes[selected];h.talkUntil=performance.now()+Math.max(1700,text.length*65);h.action="talk";msg(text);if(voice&&"speechSynthesis"in window){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang="hi-IN";speechSynthesis.speak(u)}}',
'''function speak(text){if(selected<0||!heroes[selected]?.onMap)return;const h=heroes[selected];h.talkUntil=performance.now()+Math.max(1700,text.length*65);if(h.isImported)action("talk");else h.action="talk";msg(text);if(voice&&"speechSynthesis"in window){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang="hi-IN";speechSynthesis.speak(u)}}''',
"speak")

replace_once(
'function emotion(e){if(selected<0||!heroes[selected]?.onMap){msg("Pehle Map se character select karo.");return;}const h=heroes[selected];h.emotion=e;h.mouth.material.color.set(e==="angry"?"#8d2525":e==="sad"?"#4776a8":"#6f302c");h.mouth.scale.y=e==="surprised"?.045:e==="happy"?.018:.012;h.eyes.forEach(o=>o.scale.y=(o.userData.baseScaleY||.132)*(e==="sad"?.7:1));msg(`Expression: ${e}`)}',
'''function emotion(e){if(selected<0||!heroes[selected]?.onMap){msg("Pehle Map se character select karo.");return;}const h=heroes[selected];if(h.isImported){msg("Imported GLB expression uske animation par depend karta hai.");return;}h.emotion=e;h.mouth.material.color.set(e==="angry"?"#8d2525":e==="sad"?"#4776a8":"#6f302c");h.mouth.scale.y=e==="surprised"?.045:e==="happy"?.018:.012;h.eyes.forEach(o=>o.scale.y=(o.userData.baseScaleY||.132)*(e==="sad"?.7:1));msg(`Expression: ${e}`)}''',
"emotion")

replace_once(
'if(importedMixer&&importedRoot?.visible)importedMixer.update(dt);',
'',
"old imported mixer update")

replace_once(
'heroes.forEach((h,i)=>{if(!h.onMap||!h.root.visible)return;h.t+=dt;const t=h.t;',
'heroes.forEach((h,i)=>{if(!h.onMap||!h.root.visible)return;if(h.isImported){h.mixer?.update(dt);return;}h.t+=dt;const t=h.t;',
"hero animation loop")

replace_once(
'function applyLook(){const h=heroes[selected],shirt=$("shirt").value,skin=$("skin").value,hair=$("hair").value;',
'function applyLook(){const h=heroes[selected];if(!h)return;if(h.isImported){msg("Imported GLB appearance model ke material par depend karta hai.");return;}const shirt=$("shirt").value,skin=$("skin").value,hair=$("hair").value;',
"applyLook")

main.write_text(s)
print("Manual Director Store integration patched.")

vp = Path("app/src/main/assets/js/viewport.js")
v = vp.read_text()
old = '''      await loadAssetObject(savedIds[modelIndex], true);
      status('Model imported with companion files: ' + modelFile.name);
      window.dispatchEvent(new Event('hemanta-assets-updated'));'''
new = '''      await loadAssetObject(savedIds[modelIndex], true);

      const forwardToManualDirector = () => {
        const frame = document.getElementById('originalManualStudioFrame');
        const studio = frame?.contentWindow?.studio;
        if (studio && typeof studio.importCharacter === 'function') {
          studio.importCharacter(modelFile, files);
          return true;
        }
        return false;
      };
      if (!forwardToManualDirector()) {
        const frame = document.getElementById('originalManualStudioFrame');
        if (frame) frame.addEventListener('load', () => {
          if (!forwardToManualDirector()) console.warn('Manual Director not ready for GLB import.');
        }, { once: true });
        else console.warn('Manual Director iframe not found; model remains in New App.');
      }

      status('Model imported with companion files: ' + modelFile.name);
      window.dispatchEvent(new Event('hemanta-assets-updated'));'''
if old not in v:
    raise SystemExit("STOP: New App import block not found. Manual Director file patched only; viewport unchanged.")
v = v.replace(old, new, 1)
vp.write_text(v)
print("New App to Manual Director bridge patched.")
