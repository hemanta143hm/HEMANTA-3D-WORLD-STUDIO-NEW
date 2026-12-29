
/* Independent original character builder */
(function(){
"use strict";
let scene;
let heroes=[];
const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.78});
function mesh(p,g,c,x,y,z){
 const o=new THREE.Mesh(g,mat(c));
 o.position.set(x,y,z);
 p.add(o);
 return o;
}
function box(p,x,y,z,w,h,d,c){return mesh(p,new THREE.BoxGeometry(w,h,d),c,x,y,z)}
function sphere(p,x,y,z,r,c){return mesh(p,new THREE.SphereGeometry(r,24,18),c,x,y,z)}
function cyl(p,x,y,z,rt,rb,h,c){return mesh(p,new THREE.CylinderGeometry(rt,rb,h,12),c,x,y,z)}
function group(p,x=0,y=0,z=0){
 const g=new THREE.Group();
 g.position.set(x,y,z);
 p.add(g);
 return g;
}
function makeHero(x,shirt,skin,hair,style="boy"){
 const root=group(scene,x,0,0),body=group(root,0,1.1,0);
 const girl=style==="girl";
 const toon=c=>new THREE.MeshToonMaterial({color:c});

 function part(p,g,c,x=0,y=0,z=0,tag=""){
  const o=new THREE.Mesh(g,toon(c));
  o.position.set(x,y,z);
  o.castShadow=true;
  o.receiveShadow=false;
  if(tag)o.userData.part=tag;
  p.add(o);
  return o;
 }
 function ball(p,x,y,z,sx,sy,sz,c,tag=""){
  const o=part(p,new THREE.SphereGeometry(1,48,36),c,x,y,z,tag);
  o.scale.set(sx,sy,sz);
  return o;
 }
 function capsule(p,x,y,z,r,len,c,tag=""){
  return part(p,new THREE.CapsuleGeometry(r,len,8,16),c,x,y,z,tag);
 }

 const blush="#f39a9e";
 const white="#fffaf7";

 // Cute chibi body
 const torso=ball(body,0,-.20,0,.39,.48,.30,shirt,"shirt");
 ball(body,0,-.25,.012,.365,.30,.305,shirt,"shirt");
 part(body,new THREE.CylinderGeometry(.12,.14,.20,24),skin,0,.25,0,"skin");

 // Big anime face
 const head=ball(body,0,.91,0,.57,.61,.49,skin,"skin");

 for(const side of [-1,1]){
  ball(body,side*.555,.91,-.005,.105,.145,.095,skin,"skin");
  ball(body,side*.59,.91,.065,.042,.075,.025,"#d98b91");
 }

 // Anime hairstyle
 const haircap=ball(body,0,1.34,-.045,.565,.35,.49,hair,"hair");
 haircap.scale.y=.82;

 ball(body,-.34,1.25,.30,.23,.22,.22,hair,"hair");
 ball(body,.02,1.30,.36,.25,.24,.20,hair,"hair");
 ball(body,.32,1.24,.30,.22,.22,.22,hair,"hair");

 if(girl){
  // Girl hairstyle with ponytail and side locks
  ball(body,-.49,.91,.015,.13,.34,.16,hair,"hair");
  ball(body,.49,.92,.015,.13,.34,.16,hair,"hair");
  const pony=ball(body,.42,1.37,-.36,.20,.36,.19,hair,"hair");
  pony.rotation.z=-.42;
  ball(body,.18,1.49,.22,.19,.16,.18,hair,"hair");
 }else{
  // Boy hairstyle
  ball(body,-.19,1.48,.25,.19,.20,.20,hair,"hair");
  ball(body,.08,1.52,.25,.20,.20,.20,hair,"hair");
  ball(body,.32,1.43,.22,.18,.17,.18,hair,"hair");
 }

 // Large sparkling eyes
 const eyes=[],eyeWhites=[],brows=[],pupils=[],glints=[],lids=[],cheeks=[],lashes=[],noses=[];

 for(const side of [-1,1]){
  const eyeWhite=ball(body,side*.225,.99,.421,.158,.192,.070,white);
  eyeWhites.push(eyeWhite);

  const iris=ball(
   body,side*.225,.975,.481,
   .102,.132,.040,
   girl?"#6b91d8":"#5797c8"
  );

  const pupil=ball(body,side*.225,.965,.512,.060,.091,.025,"#17243c");
  const glint1=ball(body,side*.19,.915,.534,.026,.035,.012,"#ffffff");
  const glint2=ball(body,side*.255,1.025,.532,.014,.018,.009,"#ffffff");

  eyes.push(iris);
  iris.userData.baseScaleY=iris.scale.y;
  pupils.push(pupil);
  glints.push([glint1,glint2]);

  // Animated eyelid, normally hidden.
  const lid=ball(body,side*.225,.99,.555,.158,.192,.045,skin,"skin");
  lid.scale.y=.001;
  lids.push(lid);

  const brow=part(
   body,new THREE.CapsuleGeometry(.025,.13,4,10),
   hair,side*.225,1.225,.43,"hair"
  );
  brow.rotation.z=side*.12;
  brows.push(brow);

  // Cute pink cheeks
  const cheek=ball(body,side*.355,.78,.385,.115,.065,.025,blush);
  cheeks.push(cheek);

  if(girl){
   const lash=part(
    body,new THREE.CapsuleGeometry(.012,.075,3,8),
    "#342535",side*.365,1.10,.47
   );
   lash.rotation.z=side*.55;
   lashes.push(lash);
  }
 }

 // Nose and mouth
 const nose=ball(body,0,.865,.492,.060,.075,.055,skin,"skin");
 noses.push(nose);

 const mouth=ball(body,0,.685,.455,.055,.018,.012,"#75443f");
 mouth.scale.set(.055,.012,.012);

 // Collar and buttons
 const collar=part(
  body,new THREE.TorusGeometry(.145,.025,8,24),
  girl?"#fff0f5":"#f7e9d8",0,.245,.035
 );
 collar.rotation.x=Math.PI/2;

 for(let j=0;j<2;j++){
  ball(body,0,-.08-j*.13,.305,.018,.018,.012,"#ffe19a");
 }

 // Arms and hands
 const arms=[],elbows=[],wrists=[];

 for(let i=0;i<2;i++){
  const side=i===0?-1:1;
  const shoulder=group(body,side*.39,.02,0);
  arms.push(shoulder);

  ball(shoulder,0,-.07,0,.13,.14,.13,shirt,"shirt");
  const sleeve=capsule(shoulder,0,-.21,0,.095,.17,shirt,"shirt");
  sleeve.rotation.z=side*.08;

  const elbow=group(shoulder,0,-.34,0);
  elbows.push(elbow);
  // Shirt sleeve continues over the elbow and follows forearm movement.
  ball(elbow,0,0,0,.087,.087,.087,shirt,"shirt");
  capsule(elbow,0,-.13,0,.078,.15,shirt,"shirt");

  const wrist=group(elbow,0,-.27,0);
  wrists.push(wrist);
  // Rounded palm with soft anime-cartoon proportions.
  ball(wrist,0,-.055,.015,.095,.105,.085,skin,"skin");

  // Four individually rounded fingers, kept inside the wrist rig.
  for(let f=0;f<4;f++){
   const finger=group(wrist,(f-1.5)*.043,-.13,.055);
   capsule(finger,0,-.035,0,.019,.045,skin,"skin");
   ball(finger,0,-.064,.002,.019,.022,.020,skin,"skin");
   ball(finger,0,-.012,.002,.018,.018,.019,skin,"skin");
  }

  // Separate rounded thumb with a small joint.
  const thumb=group(wrist,side*.075,-.075,.065);
  thumb.rotation.z=-side*.38;
  ball(thumb,0,0,0,.037,.052,.038,skin,"skin");
  ball(thumb,0,-.043,.008,.032,.040,.034,skin,"skin");

  // Small sleeve-to-hand transition cuff.
  const cuff=part(
   wrist,new THREE.TorusGeometry(.083,.014,8,20),
   girl?"#ffe0ed":"#d7e7f5",0,-.005,.012
  );
  cuff.rotation.x=Math.PI/2;
 }

 // Hand-held 3D action props.
 const actionProps = {};
 const apple = group(wrists[1],0,.02,.18);
 mesh(apple,new THREE.SphereGeometry(.095,16,12),"#e7473f",0,0,0);
 mesh(apple,new THREE.CylinderGeometry(.009,.012,.055,8),"#70452a",0,.105,0);
 const leaf = mesh(apple,new THREE.SphereGeometry(.025,10,8),"#4caa55",.035,.115,0);
 leaf.scale.set(1.5,.45,.7);
 actionProps.apple = apple;

 const cup = group(wrists[1],0,.02,.18);
 mesh(cup,new THREE.CylinderGeometry(.065,.052,.16,16),"#e8f2ff",0,0,0);
 mesh(cup,new THREE.TorusGeometry(.052,.012,8,16),"#8ac9ee",0,.075,0);
 actionProps.cup = cup;

 const book = group(wrists[1],0,.02,.18);
 mesh(book,new THREE.BoxGeometry(.19,.23,.045),"#b94b62",0,0,0);
 mesh(book,new THREE.BoxGeometry(.008,.19,.047),"#f5dfad",-.07,0,.002);
 actionProps.book = book;

 Object.values(actionProps).forEach(o=>o.visible=false);

 // Legs and shoes
 const legs=[],knees=[],ankles=[];

 for(let i=0;i<2;i++){
  const side=i===0?-1:1;
  const hip=group(root,side*.17,.66,0);
  legs.push(hip);

  const pants=girl?"#f6a9c4":"#3d527d";
  const shoes=girl?"#f7e8f0":"#34405b";

  capsule(hip,0,-.16,0,.105,.22,pants);
  ball(hip,0,-.32,0,.105,.075,.105,pants);

  const knee=group(hip,0,-.34,0);
  knees.push(knee);
  ball(knee,0,0,0,.085,.085,.085,pants);
  capsule(knee,0,-.14,0,.082,.16,pants);

  const ankle=group(knee,0,-.29,0);
  ankles.push(ankle);
  ball(ankle,0,0,0,.075,.075,.075,pants);

  // Main rounded sneaker body and toe cap.
  ball(ankle,0,-.035,.105,.145,.085,.22,shoes);
  const toe=ball(ankle,0,-.015,.275,.095,.03,.045,girl?"#f4a8c5":"#d5e4f5");
  toe.userData.shoeDetail="toe";

  // Soft, visible rubber sole.
  const sole=ball(ankle,0,-.105,.145,.15,.032,.235,"#f4f4f4");
  sole.userData.shoeDetail="sole";

  // Tongue and three tiny lace knots.
  const tongue=ball(ankle,0,.025,.155,.065,.025,.105,girl?"#f4a8c5":"#d5e4f5");
  tongue.userData.shoeDetail="tongue";

  for(let lace=0;lace<3;lace++){
   const knot=ball(ankle,0,.035,.105+lace*.052,.018,.012,.025,"#ffffff");
   knot.userData.shoeDetail="lace";
  }
 }

 if(girl){
  const skirt=part(
   body,new THREE.CylinderGeometry(.34,.48,.25,24,1),
   shirt,0,-.43,0,"shirt"
  );
  skirt.rotation.y=Math.PI/12;
 }

 const shadow=mesh(
  root,new THREE.CircleGeometry(.62,32),
  "#58764b",0,.015,0
 );
 shadow.rotation.x=-Math.PI/2;

 return {
  root,body,torso,head,haircap,mouth,eyes,eyeWhites,brows,pupils,glints,lids,cheeks,lashes,noses,
  arms,elbows,wrists,legs,knees,ankles,actionProps,
  action:"idle",t:0,emotion:"happy",
  talkUntil:0,base:{shirt,skin,hair},style
 };
}



function decorateStarterCharacter(h,name){
 const b=h.body;
 const mat=c=>new THREE.MeshToonMaterial({color:c});
 const sphere=(x,y,z,sx,sy,sz,c)=>{
  const o=new THREE.Mesh(new THREE.SphereGeometry(1,24,20),mat(c));
  o.position.set(x,y,z);o.scale.set(sx,sy,sz);
  o.castShadow=true;o.receiveShadow=true;b.add(o);return o;
 };
 const box=(x,y,z,sx,sy,sz,c)=>{
  const o=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat(c));
  o.position.set(x,y,z);o.castShadow=true;b.add(o);return o;
 };
 const cone=(x,y,z,r,ht,c)=>{
  const o=new THREE.Mesh(new THREE.ConeGeometry(r,ht,8),mat(c));
  o.position.set(x,y,z);o.castShadow=true;b.add(o);return o;
 };
 const ring=(x,y,z,r,t,c)=>{
  const o=new THREE.Mesh(new THREE.TorusGeometry(r,t,8,24),mat(c));
  o.position.set(x,y,z);o.castShadow=true;b.add(o);return o;
 };

 const gold="#ffd166", dark="#29243a", white="#fff5eb";
 const silver="#b8c9d8";

 // AARAV: anime adventure hero
 if(name==="Aarav"){
  h.root.scale.set(1.04,1.04,1.04);
  // Spiky signature hairstyle
  for(let i=0;i<7;i++){
   const x=(i-3)*.135;
   const spike=cone(x,1.52+(i%2)*.07,-.015,.13,.38,
    i%2?"#087e91":"#13b8c4");
   spike.rotation.z=-x*.65;
  }
  // Hero headband
  box(0,1.39,.37,.91,.075,.045,"#e63946");
  sphere(.37,1.40,.405,.07,.07,.035,gold);
  // Shoulder armour
  sphere(-.40,.05,0,.17,.19,.17,silver);
  sphere(.40,.05,0,.17,.19,.17,silver);
  // Chest emblem and belt
  box(0,-.20,.29,.28,.25,.055,"#087e91");
  sphere(0,-.18,.33,.075,.075,.035,gold);
  box(0,-.49,.03,.68,.10,.37,"#e63946");
  box(0,-.49,.23,.13,.12,.045,gold);
  // Back cape
  const cape=box(0,-.03,-.28,.58,.67,.055,"#c72d48");
  cape.rotation.x=-.12;
  // Arm guards
  sphere(-.54,-.22,.02,.12,.16,.13,gold);
  sphere(.54,-.22,.02,.12,.16,.13,gold);
  // Boots
  for(const x of [-.17,.17]){
   sphere(x,-1.05,.15,.14,.09,.23,"#173c60");
   box(x,-1.00,.27,.16,.045,.035,gold);
  }
 }

 // MINTU: cute inventor and gadget genius
 if(name==="Mintu"){
  h.root.scale.set(1.02,1.02,1.02);
  // Messy inventor hair
  for(let i=0;i<6;i++){
   const x=(i-2.5)*.15;
   const q=cone(x,1.49+(i%3)*.045,-.01,.115,.25,
    i%2?"#246b48":"#42a86d");
   q.rotation.z=-x*.5;
  }
  // Large round goggles around eyes
  for(const x of [-.225,.225]){
   const g=ring(x,.99,.475,.125,.025,gold);
   g.scale.y=1.18;
  }
  box(0,1.0,.48,.12,.035,.035,dark);
  // Inventor backpack
  box(0,-.08,-.31,.48,.43,.22,"#395b75");
  sphere(0,.15,-.34,.13,.13,.10,"#f4b942");
  // Tool belt and pockets
  box(0,-.49,.02,.68,.10,.36,"#344b5c");
  for(const x of [-.23,.23]){
   box(x,-.38,.24,.13,.16,.055,"#d48a39");
  }
  // Gadget on chest
  box(0,-.18,.30,.22,.23,.055,"#426f8f");
  sphere(0,-.18,.34,.065,.065,.035,"#51e2d1");
  // Gloves and boots
  for(const x of [-.53,.53]){
   sphere(x,-.29,.02,.12,.10,.12,"#d99b53");
  }
  for(const x of [-.17,.17]){
   sphere(x,-1.05,.14,.14,.09,.22,"#334b60");
  }
 }

 // MEERA: magical forest girl
 if(name==="Meera"){
  h.root.scale.set(1.02,1.06,1.02);
  // Long flowing side hair
  for(const x of [-.49,.49]){
   sphere(x,.91,-.015,.14,.43,.15,"#246b49");
   sphere(x*.96,.57,-.025,.12,.28,.13,"#246b49");
  }
  // Leaf crown
  for(let i=0;i<7;i++){
   const x=(i-3)*.12;
   const leaf=sphere(x,1.56,-.015,.065,.17,.055,
    i%2?"#6bc879":"#2e9e68");
   leaf.rotation.z=-x*2.2;
  }
  // Flower hair clips
  for(const x of [-.39,.39]){
   sphere(x,1.24,.18,.095,.095,.045,"#ff91bd");
   sphere(x,1.24,.225,.035,.035,.02,gold);
  }
  // Layered magical skirt
  const skirt=new THREE.Mesh(
   new THREE.CylinderGeometry(.34,.53,.30,32),
   mat("#3caa76")
  );
  skirt.position.set(0,-.44,0);
  skirt.castShadow=true;b.add(skirt);
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3;
   const petal=sphere(Math.sin(a)*.30,-.48,Math.cos(a)*.27,
    .13,.19,.07,"#75d58c");
   petal.rotation.y=a;
  }
  // Waist flower and necklace
  sphere(0,-.26,.32,.10,.10,.05,"#ff91bd");
  ring(0,.37,.03,.17,.018,gold);
  sphere(0,.18,.31,.055,.075,.035,"#f6d66a");
  // Cute shoes
  for(const x of [-.17,.17]){
   sphere(x,-1.05,.15,.14,.09,.22,"#399d70");
   sphere(x,-1.03,.30,.045,.035,.025,"#ffe18a");
  }
 }

 // TARA: royal princess
 if(name==="Tara"){
  h.root.scale.set(1.03,1.06,1.03);
  // Twin tails with bows
  for(const x of [-.49,.49]){
   sphere(x,1.19,-.015,.16,.29,.15,"#d85b9d");
   sphere(x,1.00,-.015,.13,.25,.13,"#e77bb5");
   sphere(x,1.40,.04,.14,.14,.13,"#e77bb5");
   sphere(x,1.40,.15,.085,.065,.04,"#ffda72");
  }
  // Royal crown
  const crown=new THREE.Mesh(
   new THREE.CylinderGeometry(.16,.24,.17,5),
   mat(gold)
  );
  crown.position.set(0,1.63,0);
  crown.castShadow=true;b.add(crown);
  for(let i=0;i<5;i++){
   const x=(i-2)*.075;
   cone(x,1.79,.005,.055,.16,gold);
  }
  sphere(0,1.72,.17,.07,.07,.04,"#ff5c93");
  // Puffy sleeves
  sphere(-.44,.04,.01,.18,.18,.17,"#f7c1df");
  sphere(.44,.04,.01,.18,.18,.17,"#f7c1df");
  // Royal layered gown
  const gown=new THREE.Mesh(
   new THREE.CylinderGeometry(.32,.57,.38,32),
   mat("#ec83ba")
  );
  gown.position.set(0,-.43,0);
  gown.castShadow=true;b.add(gown);
  const trim=ring(0,-.61,0,.46,.025,gold);
  trim.rotation.x=Math.PI/2;
  // Necklace and royal jewel
  ring(0,.36,.04,.17,.018,gold);
  sphere(0,.19,.32,.075,.09,.045,"#8c6ce5");
  // Princess shoes
  for(const x of [-.17,.17]){
   sphere(x,-1.05,.15,.14,.085,.21,"#bd5598");
   sphere(x,-1.03,.30,.045,.03,.025,gold);
  }
 }

 // ARJUN: armoured warrior
 if(name==="Arjun"){
  h.root.scale.set(1.08,1.06,1.05);
  // Sharp warrior hair
  for(let i=0;i<7;i++){
   const x=(i-3)*.13;
   const q=cone(x,1.53+(i%2)*.05,-.02,.13,.32,
    i%2?"#20243a":"#3c4057");
   q.rotation.z=-x*.6;
  }
  // Headband
  box(0,1.39,.38,.88,.07,.045,"#a72d3d");
  sphere(0,1.40,.42,.07,.07,.035,gold);
  // Chest plate
  box(0,-.18,.30,.55,.38,.10,silver);
  box(0,-.18,.36,.22,.25,.04,"#9e3442");
  sphere(0,-.18,.40,.075,.075,.035,gold);
  // Shoulder plates
  for(const x of [-.42,.42]){
   sphere(x,.06,.01,.20,.18,.18,"#899eae");
   sphere(x,.07,.14,.10,.09,.055,gold);
  }
  // Arm guards
  for(const x of [-.55,.55]){
   box(x,-.22,.03,.14,.23,.14,"#aebbc5");
  }
  // Warrior belt
  box(0,-.49,.03,.70,.12,.39,"#34394a");
  box(0,-.49,.25,.15,.14,.045,gold);
  // Back cape
  const cape=box(0,-.04,-.30,.62,.68,.055,"#9f293d");
  cape.rotation.x=-.10;
  // Heavy boots
  for(const x of [-.17,.17]){
   sphere(x,-1.05,.15,.15,.10,.24,"#252d42");
   box(x,-1.00,.29,.15,.04,.035,gold);
  }
 }

 // ANAYA - Nature Explorer
 if(name==="Anaya"){
  h.root.scale.set(1.04,1.06,1.02);
  for(let i=0;i<5;i++)
   sphere(.43,1.20-i*.14,-.08,.105,.16,.12,"#174a78");
  sphere(.43,.48,-.08,.12,.15,.12,"#174a78");
  box(0,1.39,.37,.78,.055,.04,"#f4b942");
  for(let i=0;i<3;i++){
   const leaf=sphere(-.48+i*.07,1.35,.12,.055,.12,.035,"#48a66a");
   leaf.rotation.z=-.55;
  }
  box(0,-.12,.27,.61,.48,.10,"#286b83");
  box(-.18,-.13,.34,.045,.40,.025,"#e9c46a");
  box(.18,-.13,.34,.045,.40,.025,"#e9c46a");
  box(0,-.43,.29,.58,.08,.07,"#174a78");
  box(-.43,-.29,-.13,.22,.29,.17,"#b87942");
  box(-.43,-.27,-.035,.15,.10,.025,"#f4d58d");
  for(const x of [-.23,.23]){
   box(x,-.38,.32,.15,.14,.055,"#d5a45b");
   sphere(x,-.70,.15,.14,.09,.23,"#31566a");
  }
  ring(0,-.16,.39,.075,.018,"#f4d58d");
  sphere(0,-.16,.405,.035,.035,.02,"#e76f51");
 }

 // ROHAN - Young Musician
 if(name==="Rohan"){
  h.root.scale.set(1.03,1.02,1.03);
  for(let i=0;i<5;i++){
   const q=cone(-.30+i*.14,1.48+(i%2)*.035,.12,.105,.24,
    i%2?"#244c42":"#382d25");
   q.rotation.z=.45;
  }
  const band=ring(0,1.30,-.025,.40,.045,"#202a36");
  band.scale.y=1.15;
  for(const x of [-.40,.40]){
   sphere(x,1.03,.08,.10,.15,.10,"#273849");
   sphere(x,1.03,.15,.065,.105,.035,"#43aa8b");
  }
  box(0,-.12,.27,.67,.48,.12,"#263b4b");
  box(0,-.12,.345,.25,.44,.035,"#43aa8b");
  box(-.22,-.39,.34,.16,.13,.05,"#d9a441");
  box(.22,-.39,.34,.16,.13,.05,"#d9a441");
  sphere(-.48,-.30,.28,.19,.25,.075,"#b66b35");
  sphere(-.48,-.30,.36,.10,.13,.025,"#f0c36a");
  box(-.30,-.10,.32,.10,.48,.065,"#65432e");
  box(-.30,.15,.35,.14,.10,.045,"#d8bd87");
  for(let i=0;i<3;i++)
   box(-.34+i*.035,-.08,.36,.008,.42,.008,"#eee4c9");
  for(const x of [-.17,.17]){
   sphere(x,-.70,.16,.15,.085,.24,"#e8eee9");
   box(x,-.67,.32,.12,.025,.025,"#43aa8b");
  }
 }

 // KIARA - Royal Princess
 if(name==="Kiara"){
  h.root.scale.set(1.04,1.08,1.04);
  sphere(0,1.55,-.06,.20,.19,.17,"#6a356e");
  for(const x of [-.48,.48]){
   sphere(x,1.00,.015,.105,.34,.12,"#6a356e");
   sphere(x*.94,.76,.035,.09,.16,.11,"#8b4b87");
  }
  box(0,1.53,.22,.48,.045,.035,"#f5c84c");
  for(let i=0;i<3;i++){
   const x=(i-1)*.16;
   cone(x,1.66,.21,.055,.17,"#f5c84c");
  }
  sphere(0,1.57,.26,.065,.065,.035,"#e85d91");
  const gown=new THREE.Mesh(
   new THREE.CylinderGeometry(.30,.61,.48,32),mat("#f3c94f"));
  gown.position.set(0,-.43,0);gown.castShadow=true;b.add(gown);
  const overskirt=new THREE.Mesh(
   new THREE.CylinderGeometry(.25,.49,.25,32),mat("#fff0b8"));
  overskirt.position.set(0,-.37,.025);
  overskirt.castShadow=true;b.add(overskirt);
  for(const x of [-.44,.44]){
   sphere(x,.02,.02,.18,.18,.17,"#fff0b8");
   sphere(x,.02,.13,.10,.11,.06,"#e8ad45");
  }
  box(0,-.25,.30,.58,.075,.07,"#d49a30");
  sphere(0,-.25,.35,.085,.08,.04,"#e85d91");
  ring(0,.36,.07,.18,.02,"#f5c84c");
  sphere(0,.16,.32,.06,.075,.035,"#e85d91");
  for(const x of [-.17,.17]){
   sphere(x,-.70,.16,.14,.085,.22,"#a94d83");
   sphere(x,-.67,.30,.045,.035,.025,"#f5c84c");
  }
 }

 // ZAYAN - Shadow Ninja
 if(name==="Zayan"){
  h.root.scale.set(1.06,1.05,1.04);
  sphere(0,1.17,-.12,.53,.59,.30,"#171525");
  cone(0,1.66,-.05,.28,.36,"#29223e");
  box(0,.78,.43,.52,.20,.075,"#242039");
  for(const x of [-.22,.22])
   sphere(x,1.00,.49,.075,.035,.025,"#a58cff");
  box(0,-.12,.27,.65,.49,.12,"#302744");
  box(0,-.17,.35,.13,.40,.045,"#7150a1");
  const sash=box(0,-.08,.40,.72,.075,.035,"#a58cff");
  sash.rotation.z=-.45;
  for(const x of [-.43,.43]){
   sphere(x,.04,.03,.18,.17,.15,"#29223e");
   box(x,-.25,.16,.13,.23,.12,"#51426d");
  }
  box(0,-.47,.04,.70,.10,.38,"#171525");
  sphere(0,-.47,.25,.07,.07,.035,"#a58cff");
  for(const x of [-.17,.17]){
   box(x,-.60,.10,.16,.12,.16,"#342b4a");
   sphere(x,-.70,.16,.14,.085,.22,"#201b30");
  }
  const cloth=box(0,-.13,-.28,.47,.55,.045,"#211b34");
  cloth.rotation.x=-.10;
 }

 // LUMA - Magical Fairy
 if(name==="Luma"){
  h.root.scale.set(1.02,1.08,1.02);
  for(const x of [-.28,.28]){
   const stem=cone(x,1.67,-.015,.045,.28,"#f4a7d8");
   stem.rotation.z=x>0?-.35:.35;
   sphere(x*1.25,1.79,.01,.075,.075,.055,"#ffe6fb");
  }
  for(const side of [-1,1]){
   const upper=sphere(side*.48,.28,-.25,.30,.43,.045,
    side<0?"#a8e8f0":"#e8b9f4");
   upper.rotation.z=side*.42;
   const lower=sphere(side*.49,-.16,-.24,.23,.31,.04,
    side<0?"#d7f5f3":"#f6d4ef");
   lower.rotation.z=-side*.35;
   const vein=box(side*.49,.10,-.19,.025,.48,.025,"#fff1ff");
   vein.rotation.z=side*.40;
  }
  box(0,-.12,.28,.42,.40,.10,"#c28de5");
  sphere(0,.02,.35,.11,.12,.04,"#fff0ff");
  const skirt=new THREE.Mesh(
   new THREE.CylinderGeometry(.26,.52,.38,32),mat("#b8a1ff"));
  skirt.position.set(0,-.44,0);skirt.castShadow=true;b.add(skirt);
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   const petal=sphere(Math.sin(a)*.34,-.44,Math.cos(a)*.30,
    .11,.17,.045,i%2?"#f4a7d8":"#e9d5ff");
   petal.rotation.y=a;
  }
  ring(0,-.23,.03,.25,.025,"#f5d6ff");
  sphere(0,-.23,.32,.075,.09,.04,"#fff0a8");
  sphere(0,1.60,.15,.07,.08,.04,"#a8e8f0");
  for(const x of [-.17,.17]){
   sphere(x,-.70,.15,.12,.08,.20,"#d7b7fa");
   sphere(x,-.68,.28,.04,.04,.025,"#fff0a8");
  }
 }

}

function decorateCharacter(h,name){
 const b=h.body;
 const M=c=>new THREE.MeshToonMaterial({color:c});

 function part(g,c,x=0,y=0,z=0,sx=1,sy=1,sz=1){
  const o=new THREE.Mesh(g,M(c));
  o.position.set(x,y,z);
  o.scale.set(sx,sy,sz);
  o.castShadow=true;
  o.receiveShadow=false;
  b.add(o);
  return o;
 }
 function box(x,y,z,w,ht,d,c){
  return part(new THREE.BoxGeometry(w,ht,d),c,x,y,z);
 }
 function ball(x,y,z,sx,sy,sz,c){
  return part(new THREE.SphereGeometry(1,24,16),c,x,y,z,sx,sy,sz);
 }
 function cone(x,y,z,r,ht,c){
  return part(new THREE.ConeGeometry(r,ht,8),c,x,y,z);
 }
 function ring(x,y,z,r,t,c){
  return part(new THREE.TorusGeometry(r,t,8,24),c,x,y,z);
 }

 const gold="#f7c948", white="#fffaf7";
 const dark="#292638", silver="#aebbc5";

 // Different face proportions
 const faceShapes={
  "Chotu":[.88,.91,.95],
  "Dadaji":[1.08,1.04,1],
  "Robo":[1.02,1.02,.95],
  "King Rey":[1.05,1.10,1],
  "Fufu":[1.08,.94,1.05],
  "Luma":[.96,1.08,1]
 };
 if(faceShapes[name]){
  const a=faceShapes[name];
  h.head.scale.set(
   h.head.scale.x*a[0],
   h.head.scale.y*a[1],
   h.head.scale.z*a[2]
  );
 }

 const eyeColors={
  "Luma":"#a56de2",
  "Robo":"#39e8ff",
  "Kaito":"#e8e8ff",
  "Queen Mira":"#a75bd1",
  "Fufu":"#d88928"
 };
 if(eyeColors[name]){
  h.eyes.forEach(e=>e.material.color.set(eyeColors[name]));
 }

 // DOCTOR TARA

 if(name==="Dr Tara"){
  // Doctor coat and lapels.
  box(-.18,-.18,.32,.18,.56,.075,"#ffffff");
  box(.18,-.18,.32,.18,.56,.075,"#ffffff");
  box(-.13,.12,.37,.13,.16,.025,"#dce9f2",-.28);
  box(.13,.12,.37,.13,.16,.025,"#dce9f2",.28);
  box(0,-.18,.39,.055,.46,.025,"#dce9f2");

  // Stethoscope and chest piece.
  ring(0,.12,.405,.105,.018,"#344e68");
  box(0,-.06,.405,.035,.25,.025,"#344e68");
  ball(0,-.22,.42,.045,.045,.025,"#aebdca");

  // Doctor ID and red medical cross.
  box(.24,.02,.405,.11,.14,.025,"#e8f4ff");
  ball(.24,.07,.425,.025,.025,.012,"#d94848");
  box(.24,.02,.43,.012,.075,.012,"#d94848");

  // Medical bag on the side.
  box(.39,-.34,.05,.20,.23,.16,"#dceaf3");
  box(.39,-.22,.05,.12,.035,.18,"#547b9b");
  box(.39,-.34,.145,.035,.09,.015,"#d94848");
  box(.39,-.34,.15,.09,.025,.015,"#d94848");

  // Rear coat panel and collar.
  box(0,-.18,-.315,.42,.55,.045,"#ffffff");
  box(0,.12,-.34,.22,.10,.025,"#dce9f2");
 }

 // POLICE / GUARD VEER


 if(name==="Veer"){
  // Khaki police uniform.
  h.torso.material.color.set("#b88b50");

  // Full front uniform jacket.
  box(0,-.18,.355,.68,.55,.075,"#b88b50");
  box(-.28,.04,.385,.15,.13,.045,"#a77a43");
  box(.28,.04,.385,.15,.13,.045,"#a77a43");

  // Shoulder epaulettes and stars.
  box(-.28,.13,.40,.19,.075,.055,"#a77a43");
  box(.28,.13,.40,.19,.075,.055,"#a77a43");
  for(const x of [-.28,.28]){
   ball(x,.14,.435,.025,.025,.014,"#f5d77b");
   ball(x,.14,.45,.012,.012,.01,"#ffffff");
  }

  // Shirt buttons and pocket flaps.
  for(const y of [.02,-.12,-.26,-.40]){
   ball(0,y,.405,.018,.018,.012,"#f3d47b");
  }
  box(-.20,-.08,.407,.15,.14,.025,"#c49a5c");
  box(.20,-.08,.407,.15,.14,.025,"#c49a5c");

  // Police badge and nameplate.
  ball(-.20,-.02,.43,.055,.065,.018,"#f2d16e");
  box(.19,.02,.435,.12,.045,.018,"#e8d9a6");

  // Police duty belt, buckle and equipment.
  box(0,-.44,.41,.73,.09,.065,"#252b30");
  box(0,-.44,.45,.13,.105,.025,"#e3c16b");
  box(.32,-.34,.41,.12,.18,.08,"#343b42");
  box(-.32,-.34,.41,.12,.18,.08,"#343b42");

  // PROPER POLICE PEAKED CAP: broad crown and projecting visor.
  part(new THREE.CylinderGeometry(.34,.35,.07,40),"#a77a43",0,1.55,0);
  part(new THREE.CylinderGeometry(.29,.32,.19,40),"#b88b50",0,1.66,0);
  ball(0,1.72,0,.30,.13,.29,"#b88b50");

  // Wide black visor projecting forward.
  box(0,1.56,.34,.66,.065,.31,"#20262b");

  // Prominent front police badge.
  box(0,1.68,.30,.20,.14,.035,"#80602e");
  ball(0,1.69,.33,.075,.085,.025,"#f5d77b");
  ball(0,1.69,.35,.032,.04,.012,"#fff4c5");

  // Gold band around the cap.
  part(new THREE.CylinderGeometry(.326,.326,.025,40),"#f0d17c",0,1.60,0);

  // Back uniform panel and shoulder seam.
  box(0,-.18,-.32,.62,.54,.045,"#b88b50");
  box(0,.04,-.35,.52,.09,.025,"#a77a43");
  box(0,-.44,-.35,.68,.075,.035,"#252b30");

  // Dark police footwear.
  box(-.16,-1.07,.05,.22,.10,.30,"#252b30");
  box(.16,-1.07,.05,.22,.10,.30,"#252b30");
 }

 // KING REY


 if(name==="King Rey"){
  function kingCloth(points,color,z){
   const sh=new THREE.Shape();
   sh.moveTo(points[0][0],points[0][1]);
   for(let i=1;i<points.length;i++)sh.lineTo(points[i][0],points[i][1]);
   sh.closePath();
   const m=new THREE.Mesh(
    new THREE.ShapeGeometry(sh),
    new THREE.MeshToonMaterial({color,side:THREE.DoubleSide})
   );
   m.position.z=z;
   b.add(m);
   return m;
  }

  // Complete royal sherwani silhouette.
  kingCloth([
   [-.32,.25],[.32,.25],[.36,-.55],
   [.43,-.72],[-.43,-.72],[-.36,-.55]
  ],"#a72e43",.365);

  // Golden embroidered borders.
  kingCloth([
   [-.32,.25],[-.27,.25],[-.30,-.69],[-.36,-.69]
  ],"#e6c36b",.375);
  kingCloth([
   [.27,.25],[.32,.25],[.36,-.69],[.30,-.69]
  ],"#e6c36b",.375);

  // Royal collar and central embroidery.
  box(-.12,.20,.405,.13,.12,.04,"#e6c36b",-.35);
  box(.12,.20,.405,.13,.12,.04,"#e6c36b",.35);
  box(0,-.12,.40,.045,.55,.025,"#f2d27a");

  for(const y of [.10,-.04,-.18,-.32,-.46]){
   ball(0,y,.425,.025,.025,.014,"#ffe29a");
  }

  // Royal waist sash and jewel.
  box(0,-.40,.42,.65,.075,.045,"#e6c36b");
  ball(0,-.40,.45,.055,.06,.025,"#b72e48");

  // Flowing royal cape behind the shoulders.
  kingCloth([
   [-.31,.28],[.31,.28],[.47,-.53],
   [.36,-.66],[-.36,-.66],[-.47,-.53]
  ],"#62203b",-.365);

  kingCloth([
   [-.31,.25],[-.25,.25],[-.34,-.62],[-.40,-.62]
  ],"#e6c36b",-.38);
  kingCloth([
   [.25,.25],[.31,.25],[.40,-.62],[.34,-.62]
  ],"#e6c36b",-.38);

  // Royal lower garment.
  part(new THREE.CylinderGeometry(.30,.48,.48,32),"#842b45",0,-.63,0);
  part(new THREE.CylinderGeometry(.46,.48,.045,32),"#e6c36b",0,-.86,0);

  // LARGE KING'S GOLDEN ROYAL MUKUT.
  part(new THREE.CylinderGeometry(.32,.36,.13,40),"#bd9138",0,1.57,0);
  part(new THREE.CylinderGeometry(.35,.35,.045,40),"#ffe08a",0,1.50,0);

  // Broad five-point crown plate.
  {
   const crown = new THREE.Shape();
   crown.moveTo(-.36,1.56);
   crown.lineTo(-.36,1.78);
   crown.lineTo(-.25,1.70);
   crown.lineTo(-.19,1.94);
   crown.lineTo(-.08,1.77);
   crown.lineTo(0,2.04);
   crown.lineTo(.08,1.77);
   crown.lineTo(.19,1.94);
   crown.lineTo(.25,1.70);
   crown.lineTo(.36,1.78);
   crown.lineTo(.36,1.56);
   crown.closePath();

   const mesh = new THREE.Mesh(
    new THREE.ShapeGeometry(crown),
    new THREE.MeshToonMaterial({color:"#e6bd55",side:THREE.DoubleSide})
   );
   mesh.position.z=.39;
   b.add(mesh);
  }

  // Large centre ruby and four blue jewels.
  ball(0,1.79,.425,.09,.11,.045,"#b51f38");
  ball(0,1.79,.45,.04,.05,.02,"#fff0a8");
  for(const x of [-.24,-.12,.12,.24]){
   ball(x,1.70,.425,.04,.05,.025,"#2877bd");
  }
  box(0,1.59,.41,.68,.065,.035,"#ffe08a");

  // Royal necklace.
  ring(0,.08,.42,.14,.025,"#e6c36b");
  ball(0,-.06,.45,.045,.055,.025,"#d94b58");

  h.root.scale.y=1.08;
 }

 // QUEEN MIRA


 if(name==="Queen Mira"){
  function queenCloth(points,color,z){
   const sh=new THREE.Shape();
   sh.moveTo(points[0][0],points[0][1]);
   for(let i=1;i<points.length;i++)sh.lineTo(points[i][0],points[i][1]);
   sh.closePath();
   const m=new THREE.Mesh(
    new THREE.ShapeGeometry(sh),
    new THREE.MeshToonMaterial({color,side:THREE.DoubleSide})
   );
   m.position.z=z;
   b.add(m);
   return m;
  }

  // Proper royal blouse.
  queenCloth([
   [-.30,.25],[-.22,.02],[.22,.02],[.30,.25],
   [.19,.35],[-.19,.35]
  ],"#8d3475",.37);

  // Blouse neckline and embroidered sleeves.
  box(0,.27,.405,.20,.045,.025,"#f3d27b");
  box(-.31,.17,.36,.13,.16,.05,"#d9a1c9");
  box(.31,.17,.36,.13,.16,.05,"#d9a1c9");

  // Full flared royal lehenga.
  queenCloth([
   [-.27,-.20],[.27,-.20],[.37,-.38],
   [.52,-.79],[-.52,-.79],[-.37,-.38]
  ],"#a84385",.37);

  // Golden skirt panels and embroidered hem.
  for(const x of [-.28,-.14,0,.14,.28]){
   queenCloth([
    [x-.025,-.30],[x+.025,-.30],
    [x+.10,-.77],[x-.10,-.77]
   ],"#e9c36c",.38);
  }

  queenCloth([
   [-.51,-.73],[.51,-.73],[.52,-.80],[-.52,-.80]
  ],"#e9c36c",.39);

  // Waistband and jewellery.
  box(0,-.23,.415,.59,.075,.04,"#e9c36c");
  ball(0,-.23,.45,.05,.055,.02,"#d94d83");

  // DUPATTA over the head and shoulders.
  // Rear veil: head covering continues down the back.
  queenCloth([
   [-.29,1.53],[.29,1.53],[.43,1.13],
   [.42,.43],[.30,.22],[-.30,.22],
   [-.42,.43],[-.43,1.13]
  ],"#d77caf",-.39);

  // Gold border on the rear dupatta.
  queenCloth([
   [-.29,1.52],[-.24,1.52],[-.36,.30],[-.42,.30]
  ],"#f0d27b",-.405);
  queenCloth([
   [.24,1.52],[.29,1.52],[.42,.30],[.36,.30]
  ],"#f0d27b",-.405);

  // Front shoulder drapes, keeping the face visible.
  queenCloth([
   [-.35,1.36],[-.25,1.39],[-.30,.50],
   [-.43,-.15],[-.49,-.20],[-.45,.55]
  ],"#d77caf",.16);
  queenCloth([
   [.25,1.39],[.35,1.36],[.45,.55],
   [.49,-.20],[.43,-.15],[.30,.50]
  ],"#d77caf",.16);

  // DUPATTA golden front edges.
  queenCloth([
   [-.35,1.36],[-.31,1.37],[-.41,-.15],[-.46,-.15]
  ],"#f0d27b",.18);
  queenCloth([
   [.31,1.37],[.35,1.36],[.46,-.15],[.41,-.15]
  ],"#f0d27b",.18);

  // LARGE QUEEN'S GOLDEN ROYAL CROWN.
  part(new THREE.CylinderGeometry(.32,.36,.13,40),"#c69b48",0,1.57,0);
  part(new THREE.CylinderGeometry(.35,.35,.045,40),"#ffe4a0",0,1.50,0);

  // Broad ornamental crown with three high peaks.
  {
   const crown = new THREE.Shape();
   crown.moveTo(-.36,1.56);
   crown.lineTo(-.36,1.74);
   crown.lineTo(-.25,1.85);
   crown.lineTo(-.16,1.73);
   crown.lineTo(-.08,1.96);
   crown.lineTo(0,1.84);
   crown.lineTo(.08,1.96);
   crown.lineTo(.16,1.73);
   crown.lineTo(.25,1.85);
   crown.lineTo(.36,1.74);
   crown.lineTo(.36,1.56);
   crown.closePath();

   const mesh = new THREE.Mesh(
    new THREE.ShapeGeometry(crown),
    new THREE.MeshToonMaterial({color:"#edce78",side:THREE.DoubleSide})
   );
   mesh.position.z=.40;
   b.add(mesh);
  }

  // Large pink centre jewel and blue side jewels.
  ball(0,1.80,.435,.095,.11,.045,"#c92f78");
  ball(0,1.80,.46,.045,.055,.02,"#fff4c7");
  for(const x of [-.24,-.12,.12,.24]){
   ball(x,1.70,.43,.04,.05,.025,"#397fc1");
  }
  box(0,1.59,.42,.68,.065,.035,"#ffe4a0");

  // Royal necklace, earrings and bangles.
  ring(0,.04,.42,.15,.025,"#f2d17a");
  ball(0,-.08,.45,.045,.055,.025,"#d94d83");
  ball(-.34,.12,.40,.065,.09,.04,"#e9c36c");
  ball(.34,.12,.40,.065,.09,.04,"#e9c36c");
  ring(-.43,-.18,.04,.07,.018,"#e9c36c");
  ring(.43,-.18,.04,.07,.018,"#e9c36c");
 }

 // ROBOT
 if(name==="Robo"){
  box(0,-.20,.33,.58,.47,.10,"#78939d");
  box(0,-.20,.39,.34,.22,.035,"#243c4b");
  ball(-.15,.99,.47,.10,.09,.045,"#40edff");
  ball(.15,.99,.47,.10,.09,.045,"#40edff");
  box(0,.70,.48,.25,.045,.035,"#263a49");
  cone(0,1.68,0,.09,.30,"#8deaff");
  ball(0,1.84,0,.08,.08,.08,"#42e8ff");
  ball(-.43,-.05,0,.15,.18,.15,silver);
  ball(.43,-.05,0,.15,.18,.15,silver);
  h.root.scale.set(1.08,1.08,1.08);
 }

 // NINJA KAITO
 if(name==="Kaito"){
  const gold="#f7c948";
  box(0,.74,.49,.48,.17,.07,"#161923");
  box(0,1.30,.44,.78,.09,.07,"#b52f42");
  ball(.31,1.31,.47,.06,.06,.05,gold);
  box(-.25,-.15,.32,.16,.38,.07,"#20232c");
  box(.25,-.15,.32,.16,.38,.07,"#20232c");
  box(0,-.50,.32,.58,.09,.07,"#b52f42");
  h.root.scale.set(.98,1.03,.98);
 }

 // FOX FUFU
 if(name==="Fufu"){
  cone(-.34,1.57,0,.19,.52,"#b65c23");
  cone(.34,1.57,0,.19,.52,"#b65c23");
  cone(-.34,1.58,.10,.10,.30,"#f4b5a0");
  cone(.34,1.58,.10,.10,.30,"#f4b5a0");
  ball(0,.77,.49,.19,.13,.13,"#fff0db");
  ball(0,.80,.60,.055,.045,.04,"#34252b");
  const tail=ball(0,-.39,-.48,.16,.40,.16,"#d97b2c");
  tail.rotation.x=-.65;
  ball(0,-.65,-.63,.17,.15,.17,"#fff1db");
  h.root.scale.set(1.04,1.04,1.04);
 }

 // DADAJI
 if(name==="Dadaji"){
  ball(-.12,.76,.49,.14,.055,.07,"#eeeeee");
  ball(.12,.76,.49,.14,.055,.07,"#eeeeee");
  for(const x of [-.22,.22]){
   ring(x,1.0,.48,.12,.014,"#554b42");
  }
  box(0,1.0,.47,.12,.025,.025,"#554b42");
  h.root.scale.set(1.08,1.04,1.05);
 }


 // AIRA - HEROINE OUTFIT
 if(name==="Aira"){
  const gold="#f7c948";
  box(0,-.22,.32,.68,.44,.08,"#9f1730");
  box(0,-.49,.32,.78,.12,.08,"#e6a2b0");
  ball(0,.04,.39,.10,.10,.05,gold);
  ring(0,-.04,.40,.13,.018,gold);
 }


 // STUDENT BACKPACKS
 if(["Nisha","Dev","Chotu"].includes(name)){
  box(0,-.10,-.35,.40,.42,.20,
   name==="Chotu"?"#f08b35":"#344e85");
  ball(0,-.10,-.46,.09,.09,.04,gold);
  box(0,-.46,.31,.55,.07,.04,"#f3d48b");
 }

 // MOTHER
 if(name==="Mother"){
  ring(0,.04,.37,.14,.025,"#e8b95c");
  ball(0,.04,.38,.06,.06,.035,"#e8b95c");
  box(0,-.48,.30,.75,.12,.05,"#f4a6bd");
 }

 // FATHER
 if(name==="Father"){
  box(0,-.46,.31,.65,.09,.06,"#243c58");
  ring(-.22,1.0,.47,.11,.014,"#4b5362");
  ring(.22,1.0,.47,.11,.014,"#4b5362");
  box(0,1.0,.47,.12,.02,.02,"#4b5362");
 }

 // ROHAN GLASSES
 if(name==="Rohan"){
  ring(-.22,1.0,.48,.12,.014,dark);
  ring(.22,1.0,.48,.12,.014,dark);
  box(0,1.0,.48,.13,.025,.02,dark);
 }

 // NISHA HAIR CLIP
 if(name==="Nisha"){
  ball(.42,1.34,.24,.10,.07,.05,"#f8d45c");
  ball(.42,1.34,.24,.045,.045,.035,"#fff0c0");
 }

 // DEV - TECH STUDENT

 if(name==="Dev"){
  // Recognizable school uniform.
  box(0,-.17,.35,.60,.43,.075,"#e8edf4");
  box(-.18,.09,.38,.15,.10,.035,"#dce5ee",-.28);
  box(.18,.09,.38,.15,.10,.035,"#dce5ee",.28);

  // Tie and collar.
  box(0,.02,.415,.075,.12,.025,"#315b91");
  box(0,-.18,.42,.065,.27,.03,"#315b91");
  cone(0,-.34,.43,.045,.09,"#315b91");

  // School badge and pocket.
  box(.21,-.08,.415,.13,.14,.025,"#f4f7fb");
  ball(.21,-.08,.435,.035,.035,.012,"#e3b94e");
  box(0,-.46,.34,.62,.08,.055,"#263b58");

  // Backpack straps and rear school bag.
  box(-.25,-.13,-.32,.09,.42,.05,"#315b91");
  box(.25,-.13,-.32,.09,.42,.05,"#315b91");
  box(0,-.18,-.39,.43,.38,.13,"#315b91");
  box(0,-.05,-.47,.16,.045,.02,"#e3b94e");

  // Small book held against the side.
  box(.40,-.30,.08,.17,.23,.045,"#d65b55");
  box(.40,-.30,.108,.13,.19,.012,"#fff1d5");
 }

 // FATHER AND MOTHER GET UNIQUE BODY PROPORTIONS
 if(name==="Father") h.root.scale.set(1.08,1.05,1.08);
 if(name==="Mother") h.root.scale.set(1.02,1.04,1.02);
}



function finishNextFiveCharacter(h,name){
 const profiles={
  Dadaji:{height:.92,head:1.03,limbs:.97},
  Mother:{height:1.00,head:1.00,limbs:1.00},
  Father:{height:1.06,head:1.00,limbs:1.02},
  Chotu:{height:.82,head:1.15,limbs:.88},
  Nisha:{height:.94,head:1.04,limbs:.96}
 };

 const q=profiles[name];
 if(!q)return;

 // Age-based height without stretching the body sideways.
 h.root.scale.set(1,q.height,1);
 h.head.scale.multiplyScalar(q.head);

 h.arms.forEach(a=>{a.scale.y=q.limbs});
 h.legs.forEach(a=>{a.scale.y=q.limbs});

 const b=h.body;
 const mat=c=>new THREE.MeshToonMaterial({color:c});

 function box(x,y,z,w,ht,d,color,rz=0){
  const o=new THREE.Mesh(new THREE.BoxGeometry(w,ht,d),mat(color));
  o.position.set(x,y,z);
  o.rotation.z=rz;
  o.castShadow=true;
  o.receiveShadow=true;
  b.add(o);
  return o;
 }

 function ball(x,y,z,sx,sy,sz,color){
  const o=new THREE.Mesh(new THREE.SphereGeometry(1,20,16),mat(color));
  o.position.set(x,y,z);
  o.scale.set(sx,sy,sz);
  o.castShadow=true;
  b.add(o);
  return o;
 }

 function ring(x,y,z,r,t,color,back=false){
  const o=new THREE.Mesh(new THREE.TorusGeometry(r,t,8,24),mat(color));
  o.position.set(x,y,z);
  if(back)o.rotation.y=Math.PI;
  b.add(o);
  return o;
 }

 const gold="#e9bd58";
 const cream="#fff0d8";

 if(name==="Dadaji"){
  // Traditional kurta, shawl and front buttons.
  box(-.29,-.17,.285,.13,.52,.045,"#eee6d6",-.20);
  box(-.31,-.17,-.285,.13,.52,.045,"#eee6d6",-.20);
  box(0,-.43,.30,.65,.09,.035,"#b58a55");
  for(let y of [-.10,-.25,-.40]){
   ball(0,y,.325,.018,.018,.012,gold);
  }
  // Back shawl decoration.
  box(0,-.15,-.305,.40,.36,.035,"#d8c9ad");
  ring(0,-.16,-.33,.12,.018,gold,true);
  // Gentle elderly moustache.
  ball(-.09,.72,.50,.09,.035,.025,"#eeeeee");
  ball(.09,.72,.50,.09,.035,.025,"#eeeeee");
 }


 if(name==="Mother"){
  // Traditional silk saree with a clearly visible drape.
  function cloth(points,color,z){
   const shape=new THREE.Shape();
   shape.moveTo(points[0][0],points[0][1]);
   for(let i=1;i<points.length;i++){
    shape.lineTo(points[i][0],points[i][1]);
   }
   shape.closePath();
   const mesh=new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshToonMaterial({
     color,
     side:THREE.DoubleSide
    })
   );
   mesh.position.z=z;
   mesh.castShadow=true;
   mesh.receiveShadow=true;
   b.add(mesh);
   return mesh;
  }

  const pink="#e98eae";
  const light="#f7c5d5";
  const gold="#e9bd58";
  const dark="#b85c83";

  // Main saree skirt wrapping the lower body.
  cloth([
   [-.34,-.48],[-.29,-.62],[.29,-.62],[.34,-.48],
   [.27,-.12],[-.27,-.12]
  ],pink,.335);

  // Pleat lines on the front.
  for(const x of [-.20,-.10,0,.10,.20]){
   cloth([
    [x-.025,-.58],[x-.045,-.18],
    [x+.015,-.18],[x+.035,-.58]
   ],light,.342);
  }

  // Diagonal pallu across the blouse and torso.
  cloth([
   [-.30,.35],[-.13,.38],[.30,-.39],
   [.20,-.48],[.08,-.40]
  ],light,.355);

  // Golden pallu border.
  cloth([
   [-.32,.35],[-.27,.37],[.25,-.39],
   [.20,-.43]
  ],gold,.36);

  // Decorative lower saree border.
  cloth([
   [-.34,-.57],[.34,-.57],[.32,-.62],[-.32,-.62]
  ],gold,.36);

  // Back pallu and rear saree border.
  cloth([
   [-.30,.34],[-.12,.37],[.28,-.38],
   [.18,-.47],[.02,-.35]
  ],pink,-.335);

  cloth([
   [.22,-.40],[.29,-.37],[-.17,.37],[-.23,.35]
  ],gold,-.36);

  // Blouse neckline and sleeve accents.
  cloth([
   [-.18,.27],[0,.19],[.18,.27],[.15,.34],[-.15,.34]
  ],dark,.365);

  // Traditional jewellery.
  ring(0,.07,.375,.12,.018,gold);
  ball(0,-.045,.39,.035,.045,.025,gold);

  // Small golden decorative details.
  for(const x of [-.22,-.11,0,.11,.22]){
   ball(x,-.53,.365,.018,.018,.012,gold);
  }
 }


 if(name==="Father"){
  // Smart shirt, collar, tie and pocket.
  box(0,-.20,.315,.045,.40,.025,"#f0f3f7");
  box(-.20,.12,.31,.16,.09,.035,"#dbe8f0",-.25);
  box(.20,.12,.31,.16,.09,.035,"#dbe8f0",.25);
  box(.20,-.12,.325,.13,.13,.025,"#eaf2f8");
  ball(.20,-.12,.345,.018,.018,.012,gold);
  // Back yoke and seam.
  box(0,.02,-.305,.55,.09,.035,"#294f70");
  box(0,-.23,-.31,.035,.34,.025,"#d8e5ee");
  box(0,-.46,.31,.66,.07,.035,"#243c58");
  // Watch on one wrist.
  const watch=new THREE.Mesh(
   new THREE.BoxGeometry(.105,.075,.07),mat("#d8bd70")
  );
  watch.position.set(.49,-.29,.04);
  h.arms[1].add(watch);
 }

 if(name==="Chotu"){
  // Child-sized school uniform with playful details.
  box(-.20,.10,.315,.13,.10,.035,"#fff5e6",-.35);
  box(.20,.10,.315,.13,.10,.035,"#fff5e6",.35);
  box(0,-.12,.322,.055,.28,.025,"#fff5e6");
  box(-.22,-.25,.325,.12,.13,.025,"#f08b35");
  ball(-.22,-.25,.345,.025,.025,.012,gold);
  // Small school emblem on front.
  ball(0,-.31,.35,.065,.065,.025,"#fff0a8");
  box(0,-.31,.38,.025,.065,.012,"#4779a8");
  // Back uniform panel, backpack is already provided by existing design.
  box(0,-.20,-.305,.40,.30,.035,"#e9a23b");
  ball(0,-.20,-.33,.075,.075,.018,"#fff0a8");
 }

 if(name==="Nisha"){
  // Teen fashion jacket with contrasting trims.
  box(-.27,-.17,.31,.09,.45,.035,"#f6c7dc");
  box(.27,-.17,.31,.09,.45,.035,"#f6c7dc");
  box(0,-.43,.31,.60,.07,.035,"#6d477f");
  box(0,.04,.32,.28,.06,.035,"#fff0f6");
  // Decorative back panel and star-like accents.
  box(0,-.16,-.305,.42,.38,.035,"#6d477f");
  box(0,-.16,-.33,.25,.21,.018,"#f2b4d0");
  ball(0,-.16,-.35,.055,.055,.015,gold);
  for(const x of [-.14,.14]){
   ball(x,-.40,-.33,.025,.025,.012,"#fff0f6");
  }
 }
}


function finishNewFiveCharacter(h,name){
 const b=h.body;
 const mat=c=>new THREE.MeshToonMaterial({color:c});
 function box(x,y,z,w,ht,d,color,rz=0){
  const o=new THREE.Mesh(new THREE.BoxGeometry(w,ht,d),mat(color));
  o.position.set(x,y,z);
  o.rotation.z=rz;
  o.castShadow=true;
  o.receiveShadow=true;
  b.add(o);
  return o;
 }
 function ball(x,y,z,sx,sy,sz,color){
  const o=new THREE.Mesh(new THREE.SphereGeometry(1,20,16),mat(color));
  o.position.set(x,y,z);
  o.scale.set(sx,sy,sz);
  o.castShadow=true;
  b.add(o);
  return o;
 }
 function cone(x,y,z,r,ht,color,rz=0){
  const o=new THREE.Mesh(new THREE.ConeGeometry(r,ht,8),mat(color));
  o.position.set(x,y,z);
  o.rotation.z=rz;
  o.castShadow=true;
  b.add(o);
  return o;
 }
 function cylinder(x,y,z,rt,rb,ht,color){
  const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,ht,16),mat(color));
  o.position.set(x,y,z);
  o.castShadow=true;
  b.add(o);
  return o;
 }
 function ring(x,y,z,r,t,color){
  const o=new THREE.Mesh(new THREE.TorusGeometry(r,t,8,28),mat(color));
  o.position.set(x,y,z);
  b.add(o);
  return o;
 }
 function cloth(points,color,z){
  const shape=new THREE.Shape();
  shape.moveTo(points[0][0],points[0][1]);
  for(let i=1;i<points.length;i++) shape.lineTo(points[i][0],points[i][1]);
  shape.closePath();
  const o=new THREE.Mesh(
   new THREE.ShapeGeometry(shape),
   new THREE.MeshToonMaterial({color,side:THREE.DoubleSide})
  );
  o.position.z=z;
  o.castShadow=true;
  b.add(o);
  return o;
 }

 // ROBO - FUTURE GUARDIAN
 if(name==="Robo"){
  h.root.scale.set(1.02,1.04,1.02);
  const silver="#b9cbd2",dark="#405966",blue="#31c9ff",gold="#f5d36a";
  // Armoured chest and energy core.
  box(0,-.17,.335,.58,.48,.09,silver);
  box(0,-.17,.39,.34,.32,.035,dark);
  ball(0,-.15,.425,.105,.105,.045,blue);
  ring(0,-.15,.46,.14,.018,gold);
  // Shoulder armour and chest markings.
  ball(-.39,.10,.06,.19,.16,.20,silver);
  ball(.39,.10,.06,.19,.16,.20,silver);
  box(-.18,-.39,.39,.10,.07,.025,blue);
  box(.18,-.39,.39,.10,.07,.025,blue);
  // Mechanical face visor and glowing eyes.
  box(0,.98,.455,.72,.19,.055,dark);
  ball(-.18,.99,.49,.075,.045,.025,blue);
  ball(.18,.99,.49,.075,.045,.025,blue);
  // Side antenna.
  cylinder(.43,1.48,.02,.025,.035,.20,gold);
  ball(.43,1.59,.02,.055,.055,.055,blue);
  // Back battery and mechanical spine.
  box(0,-.12,-.34,.38,.48,.15,dark);
  box(0,-.12,-.43,.19,.32,.035,silver);
  for(const y of [.04,-.10,-.24]){
   box(0,y,-.46,.12,.035,.025,blue);
  }
  ball(0,-.42,-.42,.12,.10,.06,blue);
  // Knee and boot armour.
  for(const x of [-.19,.19]){
   ball(x,-.66,.12,.13,.12,.15,silver);
   box(x,-1.08,.10,.23,.12,.28,dark);
  }
 }

 // KAITO - ROYAL SHADOW NINJA
 if(name==="Kaito"){
  h.root.scale.set(1.00,1.08,1.00);
  const navy="#18243f",black="#101522",blue="#4779bb",silver="#cbd5e1",red="#b8324b";
  // Layered ninja jacket.
  box(0,-.18,.335,.61,.48,.065,navy);
  box(0,-.18,.38,.12,.43,.035,black);
  cloth([[-.30,.12],[-.17,.18],[0,-.12],[-.13,-.25]],blue,.405);
  // Waist sash and knot.
  box(0,-.47,.36,.68,.10,.07,red);
  ball(.32,-.45,.39,.09,.08,.07,red);
  cloth([[.28,-.44],[.52,-.78],[.40,-.82],[.20,-.50]],red,.30);
  // Forehead band and silver emblem.
  box(0,1.30,.47,.78,.095,.045,red);
  box(0,1.30,.50,.17,.065,.018,silver);
  ball(0,1.30,.52,.035,.035,.018,blue);
  // Shoulder and forearm wraps.
  for(const x of [-.40,.40]){
   ball(x,.08,.02,.17,.14,.17,navy);
   box(x*.98,-.17,.10,.12,.22,.10,blue,x<0?-.12:.12);
  }
  // Long rear scarf and layered back armour.
  cloth([[-.22,.48],[-.05,.53],[.10,.02],[.48,-.43],[.36,-.50],[.02,-.18]],red,-.37);
  box(0,-.15,-.34,.47,.43,.045,navy);
  box(0,-.17,-.38,.30,.24,.025,blue);
  // Two diagonal sword sheaths on the back.
  box(-.13,.12,-.43,.10,.78,.10,black,-.42);
  box(.12,.13,-.44,.10,.72,.10,silver,.42);
  ball(-.31,-.25,-.40,.07,.07,.07,red);
  ball(.31,-.25,-.40,.07,.07,.07,red);
  // Boot guards.
  for(const x of [-.19,.19]){
   box(x,-1.09,.10,.22,.13,.26,black);
   box(x,-1.00,.18,.18,.07,.035,blue);
  }
 }

 // AIRA - CRYSTAL FAIRY PRINCESS
 if(name==="Aira"){
  h.root.scale.set(1.00,.98,1.00);
  const purple="#9b75d8",pink="#f2a7d6",light="#d9c5ff",gold="#f5d477",white="#fff0fa";
  // Fitted magical bodice and layered skirt.
  box(0,-.15,.34,.40,.43,.07,purple);
  cloth([[-.18,-.34],[.18,-.34],[.38,-.70],[.29,-.77],[-.29,-.77],[-.38,-.70]],pink,.37);
  cloth([[-.22,-.39],[0,-.48],[.22,-.39],[.30,-.70],[-.30,-.70]],light,.39);
  box(0,.04,.39,.25,.07,.025,gold);
  ball(0,-.15,.43,.07,.09,.035,white);
  // Large crystal butterfly wings.
  const wingMat=new THREE.MeshToonMaterial({
   color:"#a9e6ff",transparent:true,opacity:.62,side:THREE.DoubleSide
  });
  function wing(points,x,flip){
   const sh=new THREE.Shape();
   sh.moveTo(points[0][0],points[0][1]);
   for(let i=1;i<points.length;i++) sh.lineTo(points[i][0],points[i][1]);
   sh.closePath();
   const m=new THREE.Mesh(new THREE.ShapeGeometry(sh),wingMat);
   m.position.set(x,.22,-.34);
   m.scale.x=flip;
   m.castShadow=true;
   b.add(m);
   return m;
  }
  const wingPoints=[[0,0],[.12,.30],[.38,.55],[.53,.34],[.42,.08],[.18,-.12]];
  wing(wingPoints,-.12,1);
  wing(wingPoints,.12,-1);
  wing([[0,0],[.15,.18],[.30,.23],[.25,-.04],[.10,-.16]],-.10,1);
  wing([[0,0],[.15,.18],[.30,.23],[.25,-.04],[.10,-.16]],.10,-1);
  // Wing vein crystals.
  for(const x of [-.42,-.27,.27,.42]){
   ball(x,.45,-.31,.035,.09,.025,white);
  }
  // Flower crystal tiara.
  ring(0,1.43,.03,.31,.025,gold);
  ball(0,1.52,.08,.09,.12,.06,pink);
  for(const x of [-.19,.19]){
   ball(x,1.46,.08,.055,.07,.04,light);
  }
  // Necklace and magical wand.
  ring(0,.16,.39,.13,.018,gold);
  ball(0,.02,.42,.045,.055,.025,pink);
  cylinder(.50,-.20,.24,.018,.025,.58,gold);
  ball(.50,.12,.24,.09,.09,.06,light);
  ball(.50,.12,.29,.045,.045,.025,pink);
  // Back crystal ornament.
  ball(0,.24,-.40,.13,.16,.07,purple);
  ball(0,.24,-.46,.07,.09,.035,light);
 }

 // FUFU - LITTLE FOX ADVENTURER
 if(name==="Fufu"){
  h.root.scale.set(1.00,.86,1.00);
  const orange="#e98235",cream="#fff0d8",brown="#9b4e2c",pink="#f6a9b5",gold="#e9bd58";
  // Soft fox ears with visible inner fur.
  for(const x of [-.31,.31]){
   const ear=cone(x,1.54,.015,.17,.42,orange,x<0?-.18:.18);
   ear.scale.z=.62;
   ball(x,1.52,.105,.075,.15,.035,pink);
   ball(x,1.39,.09,.10,.045,.035,cream);
  }
  // Cream adventure tunic and collar.
  box(0,-.18,.34,.55,.48,.07,cream);
  box(0,-.35,.385,.42,.13,.035,orange);
  box(0,.10,.39,.25,.09,.035,brown);
  // Belt and pouch.
  box(0,-.45,.40,.62,.085,.045,brown);
  box(.28,-.40,.43,.15,.16,.07,gold);
  box(.28,-.40,.47,.10,.10,.025,orange);
  // Fluffy tail visible from behind.
  ball(0,-.42,-.43,.22,.30,.22,orange);
  ball(.06,-.55,-.58,.17,.24,.17,orange);
  ball(.10,-.68,-.68,.14,.16,.13,cream);
  // Tail tip and fur tufts.
  cone(.10,-.77,-.68,.13,.20,cream,.10);
  // Fox paw boots.
  for(const x of [-.19,.19]){
   box(x,-1.09,.13,.24,.13,.28,brown);
   ball(x,-1.14,.25,.12,.055,.09,cream);
  }
  // Back mini travel pack.
  box(0,-.12,-.36,.38,.36,.13,brown);
  box(0,-.07,-.44,.23,.18,.035,orange);
  ball(0,-.20,-.45,.06,.06,.025,gold);
  // Tiny shoulder straps.
  box(-.22,-.08,-.31,.07,.34,.04,gold,-.15);
  box(.22,-.08,-.31,.07,.34,.04,gold,.15);
 }

 // ARIN - YOUNG EXPLORER
 if(name==="Arin"){
  h.root.scale.set(1.00,.94,1.00);
  const olive="#627c48",dark="#354b32",tan="#c89b62",cream="#f1e4c8",brown="#754a2d",gold="#e9bd58";
  // Explorer jacket with collar and front pockets.
  box(0,-.17,.34,.60,.47,.07,olive);
  box(0,-.17,.385,.075,.43,.025,dark);
  box(-.19,.08,.39,.16,.10,.035,cream,-.28);
  box(.19,.08,.39,.16,.10,.035,cream,.28);
  for(const x of [-.20,.20]){
   box(x,-.24,.40,.15,.16,.035,dark);
   box(x,-.19,.425,.09,.035,.018,tan);
  }
  // Utility belt, compass and map pouch.
  box(0,-.45,.38,.65,.085,.055,brown);
  box(.30,-.39,.42,.16,.17,.07,tan);
  ring(-.24,.10,.43,.065,.018,gold);
  ball(-.24,.10,.45,.035,.035,.02,cream);
  // Explorer cap with front badge.
  ball(0,1.47,.015,.34,.13,.30,olive);
  box(0,1.42,.27,.49,.055,.27,tan);
  ball(0,1.46,.32,.07,.07,.025,gold);
  // Backpack, straps and rolled sleeping mat.
  box(0,-.13,-.39,.43,.47,.17,brown);
  box(0,-.12,-.49,.29,.26,.035,olive);
  for(const x of [-.25,.25]){
   box(x,-.12,-.30,.07,.40,.045,tan,x<0?-.12:.12);
  }
  cylinder(0,.18,-.49,.09,.09,.36,olive);
  ball(0,-.34,-.49,.10,.08,.04,gold);
  // Water bottle on backpack side.
  cylinder(.27,-.10,-.39,.055,.055,.30,"#79b8c7");
  cylinder(.27,.07,-.39,.035,.035,.055,gold);
  // Cargo trouser pockets and hiking boots.
  for(const x of [-.22,.22]){
   box(x,-.65,.13,.14,.17,.045,tan);
   box(x,-1.10,.13,.24,.13,.28,dark);
  }
  // Back jacket panel and explorer emblem.
  box(0,-.18,-.32,.42,.28,.035,olive);
  ball(0,-.18,-.35,.08,.08,.025,gold);
 }
}


function addDetailedFiveCharacter(h,name){
 const b=h.body;
 const mat=c=>new THREE.MeshToonMaterial({color:c});
 function box(x,y,z,w,ht,d,c,rz=0){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,ht,d),mat(c));
  m.position.set(x,y,z);m.rotation.z=rz;
  m.castShadow=true;b.add(m);return m;
 }
 function ball(x,y,z,sx,sy,sz,c){
  const m=new THREE.Mesh(new THREE.SphereGeometry(1,20,16),mat(c));
  m.position.set(x,y,z);m.scale.set(sx,sy,sz);
  m.castShadow=true;b.add(m);return m;
 }
 function tube(points,r,c){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  const m=new THREE.Mesh(new THREE.TubeGeometry(curve,24,r,8,false),mat(c));
  m.castShadow=true;b.add(m);return m;
 }
 function cylinder(x,y,z,rt,rb,ht,c){
  const m=new THREE.Mesh(
   new THREE.CylinderGeometry(rt,rb,ht,16),
   mat(c)
  );
  m.position.set(x,y,z);
  m.castShadow=true;
  b.add(m);
  return m;
 }
 function ring(x,y,z,r,t,c){
  const m=new THREE.Mesh(new THREE.TorusGeometry(r,t,8,24),mat(c));
  m.position.set(x,y,z);b.add(m);return m;
 }

 if(name==="Robo"){
  const steel="#e0edf1",dark="#263b4b",blue="#36d9ff",gold="#ffd36c";
  // Layered shoulder plates and rivets.
  for(const x of [-.40,.40]){
   ball(x,.10,.20,.20,.13,.18,steel);
   ball(x,.10,.31,.12,.07,.035,dark);
   for(const dx of [-.055,.055]) ball(x+dx,.10,.35,.018,.018,.012,gold);
  }
  // Chest control panel, vents and bolts.
  box(0,-.29,.45,.30,.12,.035,dark);
  for(const x of [-.09,0,.09]) box(x,-.29,.475,.035,.055,.018,blue);
  for(const x of [-.24,.24]){
   ball(x,-.02,.44,.025,.025,.018,gold);
   box(x,-.38,.44,.07,.025,.02,steel);
  }
  // Arm joint covers and forearm plating.
  for(const arm of h.arms){
   ball(0,-.18,0,.12,.13,.12,dark).position.set(0,-.18,0);
   const plate=new THREE.Mesh(new THREE.BoxGeometry(.16,.25,.08),mat(steel));
   plate.position.set(0,-.34,.055);plate.castShadow=true;arm.add(plate);
   const light=new THREE.Mesh(new THREE.BoxGeometry(.09,.035,.02),mat(blue));
   light.position.set(0,-.34,.105);arm.add(light);
  }
  // Detailed shin guards and boot panels.
  for(const x of [-.19,.19]){
   box(x,-.70,.255,.15,.12,.035,steel);
   box(x,-1.09,.245,.16,.035,.025,blue);
   ball(x,-1.16,.20,.055,.035,.07,dark);
  }
  // Back reactor vents and screws.
  for(const y of [.08,-.04,-.16,-.28]){
   box(.24,y,-.43,.07,.045,.025,blue);
   ball(-.24,y,-.43,.025,.025,.02,gold);
  }
 }

 if(name==="Kaito"){
  const navy="#101b32",blue="#5b83c1",silver="#d7e2f2",red="#bd3b52",gold="#f7c948";
  // Layered jacket edging and fabric seam lines.
  tube([[-.28,.16,.43],[-.18,.02,.44],[0,-.16,.45],[.18,.02,.44],[.28,.16,.43]],.018,silver);
  tube([[-.29,-.38,.40],[0,-.42,.43],[.29,-.38,.40]],.014,blue);
  // Arm wraps and glove cuffs attached to articulated arms.
  h.arms.forEach((arm,i)=>{
   const side=i===0?-1:1;
   for(let j=0;j<3;j++){
    const band=new THREE.Mesh(new THREE.TorusGeometry(.09,.018,6,18),mat(j===1?red:silver));
    band.rotation.x=Math.PI/2;
    band.position.set(0,-.30-j*.055,.015);
    arm.add(band);
   }
   const glove=new THREE.Mesh(new THREE.BoxGeometry(.15,.10,.13),mat(navy));
   glove.position.set(0,-.48,.02);arm.add(glove);
  });
  // Sword sheath fittings and pommels.
  for(const x of [-.13,.12]){
   ball(x,.43,-.45,.075,.07,.07,red);
   box(x,.34,-.46,.12,.045,.045,silver);
   box(x,-.20,-.47,.13,.045,.045,gold);
  }
  // Scarf seam and tassels.
  tube([[.05,.35,-.39],[.20,.10,-.41],[.38,-.18,-.42],[.47,-.42,-.40]],.018,gold);
  ball(.47,-.44,-.40,.045,.07,.04,red);
  // Forehead plate engraving.
  box(-.045,1.30,.525,.025,.045,.012,gold);
  box(.045,1.30,.525,.025,.045,.012,gold);
 }

 if(name==="Aira"){
  const gold="#f4d477",pink="#f6b6df",ice="#bdeaff",purple="#9871d2";
  // Decorative bodice lace and centre gem.
  tube([[-.17,.20,.42],[0,.12,.44],[.17,.20,.42]],.014,gold);
  ball(0,-.01,.46,.045,.055,.025,ice);
  for(const x of [-.13,.13]){
   ball(x,-.22,.43,.025,.025,.015,gold);
  }
  // Layered skirt scallops and gold hem.
  for(let i=0;i<7;i++){
   const x=-.27+i*.09;
   ball(x,-.64,.405,.045,.075,.018,i%2?pink:ice);
  }
  tube([[-.32,-.70,.41],[-.16,-.74,.42],[0,-.75,.42],[.16,-.74,.42],[.32,-.70,.41]],.018,gold);
  // Crystal drops on wings.
  for(const x of [-.46,-.32,.32,.46]){
   ball(x,.28,-.30,.035,.06,.025,ice);
   ball(x,.18,-.30,.022,.035,.02,pink);
  }
  // Crown side chains and earrings.
  tube([[-.27,1.42,.12],[-.20,1.34,.20],[0,1.32,.23],[.20,1.34,.20],[.27,1.42,.12]],.012,gold);
  for(const x of [-.48,.48]){
   ring(x,.78,.10,.045,.012,gold);
   ball(x,.72,.12,.025,.04,.025,pink);
  }
  // Wand star ornament.
  ball(.50,.24,.27,.065,.065,.035,gold);
  ball(.50,.24,.30,.035,.035,.02,ice);
  // Back crystal clasp.
  ring(0,.24,-.49,.12,.025,gold);
  ball(0,.24,-.52,.07,.09,.04,pink);
 }

 if(name==="Fufu"){
  const orange="#f39a4e",cream="#fff1d9",brown="#9a552e",gold="#f0cb6b";
  // Soft muzzle and tiny fox nose.
  ball(0,.76,.48,.15,.09,.055,cream);
  ball(0,.80,.535,.035,.025,.02,brown);
  ball(-.10,.72,.52,.045,.025,.018,cream);
  ball(.10,.72,.52,.045,.025,.018,cream);
  // Tail fur rings and extra fluffy tip.
  for(let i=0;i<3;i++){
   const y=-.43-i*.075;
   const fur=ball(.04+i*.025,y,-.58-i*.045,.17-i*.018,.055,.15-i*.015,i===2?cream:orange);
  }
  // Tunic stitching and buttons.
  tube([[-.25,.05,.405],[-.22,-.20,.42],[-.20,-.39,.42]],.012,gold);
  tube([[.25,.05,.405],[.22,-.20,.42],[.20,-.39,.42]],.012,gold);
  for(const y of [-.12,-.25,-.37]) ball(.06,y,.43,.018,.018,.012,gold);
  // Backpack flap, buckles and travel emblem.
  box(0,.02,-.49,.27,.07,.025,gold);
  ball(0,-.14,-.50,.055,.055,.025,cream);
  box(-.18,-.12,-.45,.06,.19,.035,gold);
  box(.18,-.12,-.45,.06,.19,.035,gold);
  // Boot paw pads.
  for(const x of [-.19,.19]){
   ball(x,-1.15,.30,.065,.025,.035,cream);
   for(const dx of [-.045,0,.045]) ball(x+dx,-1.10,.31,.022,.025,.02,gold);
  }
  // Ear inner highlights.
  for(const x of [-.31,.31]) ball(x,1.55,.14,.035,.09,.018,cream);
 }

 if(name==="Arin"){
  const olive="#82995a",tan="#d9b47b",dark="#43543a",gold="#f0cc70",cream="#f1e4c8";
  // Jacket stitching and shoulder epaulettes.
  tube([[-.28,.12,.41],[-.25,-.12,.42],[-.27,-.39,.41]],.012,tan);
  tube([[.28,.12,.41],[.25,-.12,.42],[.27,-.39,.41]],.012,tan);
  for(const x of [-.23,.23]){
   box(x,.13,.40,.13,.045,.025,dark);
   ball(x,.13,.42,.025,.025,.015,gold);
  }
  // Pocket flaps, buttons and zipper.
  for(const x of [-.20,.20]){
   box(x,-.23,.445,.13,.045,.025,tan);
   ball(x,-.30,.45,.018,.018,.012,gold);
  }
  tube([[0,.02,.42],[0,-.20,.43],[0,-.42,.42]],.012,gold);
  // Backpack side pockets and straps.
  box(-.24,-.27,-.43,.10,.16,.09,olive);
  box(.24,-.27,-.43,.10,.16,.09,olive);
  for(const x of [-.25,.25]){
   ball(x,-.20,-.49,.035,.035,.025,gold);
  }
  // Compass needle and wrist watch.
  ring(-.24,.10,.475,.052,.012,gold);
  box(-.24,.10,.49,.012,.07,.012,dark);
  const watch=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.025,16),mat(gold));
  watch.rotation.x=Math.PI/2;watch.position.set(.48,-.30,.10);h.arms[1].add(watch);
  // Cap badge and stitched brim.
  ring(0,1.46,.37,.055,.012,gold);
  ball(0,1.46,.38,.025,.035,.02,cream);
  // Map roll and side bottle cap.
  cylinder(-.27,.10,-.43,.045,.045,.29,tan);
  cylinder(.27,.07,-.39,.035,.035,.045,gold);
  // Cargo pocket flap details.
  for(const x of [-.22,.22]){
   box(x,-.65,.17,.15,.045,.025,olive);
   ball(x,-.65,.19,.015,.015,.012,"#f0cc70");
  }
 }
}

function finishFirstTenCharacter(h,name){
 const heights={
  Aarav:1.08,
  Mintu:0.90,
  Meera:0.98,
  Tara:0.94,
  Arjun:1.15,
  Anaya:1.00,
  Rohan:1.07,
  Kiara:0.92,
  Zayan:1.12,
  Luma:0.88
 };
 const height=heights[name];
 if(height) h.root.scale.y=height;
}





function applyCharacterHairIdentity(h){
 const profiles={
  "Aarav":[-.12,.04,.37,.22,.22,.18,.08,"spike"],
  "Mintu":[.10,.00,.38,.25,.19,.20,.12,"curl"],
  "Meera":[-.18,.02,.35,.20,.24,.18,.12,"flower"],
  "Tara":[.16,.04,.36,.21,.22,.18,.10,"clip"],
  "Arjun":[-.20,.08,.34,.24,.24,.18,.06,"spike"],
  "Anaya":[.02,.06,.37,.24,.24,.19,.12,"flower"],
  "Rohan":[.20,.02,.35,.22,.20,.19,.08,"spike"],
  "Kiara":[-.14,.05,.38,.23,.25,.18,.14,"bow"],
  "Zayan":[.12,.09,.34,.24,.22,.18,.08,"spike"],
  "Luma":[-.04,.08,.39,.25,.25,.20,.15,"star"],
  "Dadaji":[.18,-.03,.34,.23,.17,.18,.05,"side"],
  "Mother":[-.16,.02,.37,.23,.23,.19,.14,"clip"],
  "Father":[.14,-.02,.34,.23,.18,.19,.05,"side"],
  "Chotu":[-.04,.10,.39,.25,.25,.20,.12,"curl"],
  "Nisha":[.12,.06,.37,.24,.24,.19,.14,"flower"],
  "Dev":[-.18,.04,.35,.22,.21,.18,.07,"spike"],
  "Dr Tara":[.16,.03,.37,.22,.22,.18,.12,"clip"],
  "Veer":[-.12,-.02,.34,.24,.18,.19,.05,"side"],
  "King Rey":[.08,.07,.36,.25,.23,.19,.08,"crown"],
  "Queen Mira":[-.16,.08,.39,.25,.25,.20,.15,"crown"],
  "Robo":[.02,.08,.37,.25,.23,.20,.08,"antenna"],
  "Kaito":[.18,.04,.35,.23,.21,.18,.07,"spike"],
  "Aira":[-.10,.08,.39,.25,.25,.20,.15,"bow"],
  "Fufu":[.10,.02,.38,.24,.23,.20,.10,"curl"],
  "Arin":[-.18,.03,.35,.23,.21,.18,.08,"leaf"]
 };

 const q=profiles[h.name];
 if(!q)return;

 const [x,y,z,sx,sy,sz,sideVolume,accessory]=q;
 const hairColor=h.base.hair;
 const body=h.body;

 function hairBall(px,py,pz,ax,ay,az){
  const o=new THREE.Mesh(
   new THREE.SphereGeometry(1,20,14),
   new THREE.MeshToonMaterial({color:hairColor})
  );
  o.position.set(px,py,pz);
  o.scale.set(ax,ay,az);
  o.castShadow=true;
  o.receiveShadow=true;
  o.userData.part="hair";
  body.add(o);
  return o;
 }

 function accentBall(px,py,pz,ax,ay,az,color){
  const o=new THREE.Mesh(
   new THREE.SphereGeometry(1,16,12),
   new THREE.MeshToonMaterial({color})
  );
  o.position.set(px,py,pz);
  o.scale.set(ax,ay,az);
  o.castShadow=true;
  body.add(o);
  return o;
 }

 // Individual front fringe / bangs.
 const fringe=hairBall(x,1.40+y,z,sx,sy,sz);
 fringe.rotation.z=x*.65;

 // Side volume gives every hairstyle a different silhouette.
 hairBall(-.43,1.17,.13,sideVolume,.27,.16);
 hairBall(.43,1.17,.13,sideVolume,.27,.16);

 // Extra top tuft for a more expressive anime hairstyle.
 if(accessory==="spike"){
  const spike=hairBall(x*.5,1.62+y,.20,.105,.27,.11);
  spike.rotation.z=-.35;
 }else if(accessory==="curl"){
  hairBall(x,1.62+y,.22,.15,.14,.14);
 }else if(accessory==="antenna"){
  const antenna=hairBall(0,1.69,.08,.055,.22,.055);
  antenna.rotation.z=-.18;
  accentBall(0,1.84,.08,.09,.09,.09,"#39e8ff");
 }

 // Signature accessories.
 if(accessory==="flower"){
  accentBall(.43,1.49,.34,.10,.10,.045,"#ff83bd");
  accentBall(.43,1.49,.39,.045,.045,.025,"#ffe27a");
 }else if(accessory==="clip"){
  accentBall(-.43,1.39,.35,.13,.045,.035,"#f4c6e0");
 }else if(accessory==="bow"){
  accentBall(-.42,1.48,.30,.13,.085,.045,"#ef77b5");
  accentBall(-.30,1.48,.33,.055,.055,.035,"#ffe39b");
 }else if(accessory==="star"){
  accentBall(.40,1.48,.34,.10,.10,.045,"#f8df75");
 }else if(accessory==="crown"){
  accentBall(0,1.68,-.02,.30,.065,.22,"#f7c948");
  for(const px of [-.19,0,.19]){
   accentBall(px,1.77,-.005,.055,.10,.055,"#fff0a6");
  }
 }else if(accessory==="leaf"){
  const leaf=hairBall(.40,1.51,.22,.08,.18,.045);
  leaf.rotation.z=-.5;
 }else if(accessory==="side"){
  hairBall(-.38,1.36,.24,.18,.10,.09);
 }
}


function applyCharacterFootwearIdentity(h){
 const profiles={
  "Aarav":["#263b59","#f6c85f","#e63946"],
  "Mintu":["#245c63","#54e2d1","#f5f5f5"],
  "Meera":["#f7e8ee","#65b98b","#ffffff"],
  "Tara":["#713c75","#f5c2dc","#ffda72"],
  "Arjun":["#29384e","#d5e1eb","#d65b55"],
  "Anaya":["#8e4772","#ffe0a6","#f7a8c8"],
  "Rohan":["#244c68","#e9c46a","#ffffff"],
  "Kiara":["#9a477e","#f8d7ed","#e49acb"],
  "Zayan":["#39345f","#e6c36b","#8c79d8"],
  "Luma":["#583d80","#f5d6ff","#b68bea"],
  "Dadaji":["#554c45","#e5cfaa","#a7a7a7"],
  "Mother":["#75445f","#f4d6a5","#e9a6c8"],
  "Father":["#354d60","#d8c59b","#ffffff"],
  "Chotu":["#80552d","#fff0b5","#e5a64c"],
  "Nisha":["#854d70","#ffe0a8","#e68eae"],
  "Dev":["#28536b","#f2d27a","#ffffff"],
  "Dr Tara":["#526d86","#ffffff","#5d91c9"],
  "Veer":["#51422f","#f5d77b","#b28b55"],
  "King Rey":["#552b39","#e6c36b","#d4aa49"],
  "Queen Mira":["#633d79","#ffe0a8","#bd79d5"],
  "Robo":["#263d46","#39e8ff","#39e8ff"],
  "Kaito":["#293440","#c2d8f5","#8da9c8"],
  "Aira":["#87465f","#ffd6e7","#e58bb5"],
  "Fufu":["#805027","#ffe18a","#d88928"],
  "Arin":["#435538","#e4d69a","#8ba95d"]
 };
 const q=profiles[h.name];
 if(!q)return;

 const [soleColor,lacesColor,accentColor]=q;
 h.ankles.forEach(ankle=>{
  ankle.traverse(o=>{
   if(!o.isMesh||!o.userData.shoeDetail)return;
   const detail=o.userData.shoeDetail;
   if(detail==="sole")o.material.color.set(soleColor);
   if(detail==="lace")o.material.color.set(lacesColor);
   if(detail==="toe"||detail==="tongue")o.material.color.set(accentColor);
  });
 });
}

function applyCharacterHandIdentity(h){
 const colors={
  "Aarav":"#ffd166","Mintu":"#51e2d1","Meera":"#ffe18a",
  "Tara":"#ffda72","Arjun":"#d5e1eb","Anaya":"#ffe0a6",
  "Rohan":"#e9c46a","Kiara":"#f8d7ed","Zayan":"#e6c36b",
  "Luma":"#f5d6ff","Dadaji":"#e5cfaa","Mother":"#f4d6a5",
  "Father":"#d8c59b","Chotu":"#fff0b5","Nisha":"#ffe0a8",
  "Dev":"#f2d27a","Dr Tara":"#ffffff","Veer":"#f5d77b",
  "King Rey":"#e6c36b","Queen Mira":"#ffe0a8","Robo":"#39e8ff",
  "Kaito":"#c2d8f5","Aira":"#ffd6e7","Fufu":"#ffe18a",
  "Arin":"#e4d69a"
 };
 const color=colors[h.name];
 if(!color)return;

 h.wrists.forEach(w=>{
  w.traverse(o=>{
   if(o.isMesh&&o.geometry?.type==="TorusGeometry"){
    o.material.color.set(color);
   }
  });
 });
}

function applyCharacterOutfitIdentity(h){
 const profiles={
  "Aarav":["#e63946","#ffd166","adventure"],
  "Mintu":["#d48a39","#51e2d1","inventor"],
  "Meera":["#3caa76","#ffe18a","nature"],
  "Tara":["#ec83ba","#ffda72","royal"],
  "Arjun":["#9e3442","#d5e1eb","warrior"],
  "Anaya":["#e58ab7","#ffe0a6","flower"],
  "Rohan":["#367b9b","#e9c46a","sport"],
  "Kiara":["#d76ba5","#f8d7ed","fashion"],
  "Zayan":["#6656a8","#e6c36b","adventure"],
  "Luma":["#9364c9","#f5d6ff","magic"],
  "Dadaji":["#8a745e","#e5cfaa","classic"],
  "Mother":["#b65f91","#f4d6a5","elegant"],
  "Father":["#426b83","#d8c59b","classic"],
  "Chotu":["#e5a64c","#fff0b5","cute"],
  "Nisha":["#cf6d9d","#ffe0a8","flower"],
  "Dev":["#397b9b","#f2d27a","sport"],
  "Dr Tara":["#547b9b","#ffffff","medical"],
  "Veer":["#a77a43","#f5d77b","police"],
  "King Rey":["#a72e43","#e6c36b","royal"],
  "Queen Mira":["#a75bd1","#ffe0a8","royal"],
  "Robo":["#527d83","#39e8ff","robot"],
  "Kaito":["#343a40","#c2d8f5","cool"],
  "Aira":["#c1121f","#ffd6e7","magic"],
  "Fufu":["#d88928","#ffe18a","cute"],
  "Arin":["#718b4d","#e4d69a","nature"]
 };

 const q=profiles[h.name];
 if(!q)return;

 const [accent,trim,style]=q;
 const b=h.body;

 const material=c=>new THREE.MeshToonMaterial({color:c});

 function box(x,y,z,w,ht,d,c){
  const o=new THREE.Mesh(new THREE.BoxGeometry(w,ht,d),material(c));
  o.position.set(x,y,z);
  o.castShadow=true;
  o.receiveShadow=true;
  b.add(o);
  return o;
 }

 function ball(x,y,z,sx,sy,sz,c){
  const o=new THREE.Mesh(new THREE.SphereGeometry(1,18,14),material(c));
  o.position.set(x,y,z);
  o.scale.set(sx,sy,sz);
  o.castShadow=true;
  b.add(o);
  return o;
 }

 function ring(x,y,z,r,t,c){
  const o=new THREE.Mesh(new THREE.TorusGeometry(r,t,8,24),material(c));
  o.position.set(x,y,z);
  o.rotation.x=Math.PI/2;
  b.add(o);
  return o;
 }

 // Character-specific chest emblem.
 ball(0,-.12,.326,.105,.105,.035,trim);

 // Costume-specific front decoration.
 if(style==="royal"||style==="elegant"||style==="magic"){
  ring(0,.29,.22,.145,.018,trim);
  ball(0,.12,.34,.055,.075,.035,accent);
 }else if(style==="inventor"||style==="medical"||style==="robot"){
  box(0,-.16,.337,.20,.17,.035,accent);
  ball(0,-.16,.36,.045,.045,.025,trim);
 }else if(style==="police"||style==="warrior"||style==="adventure"){
  box(0,-.43,.325,.58,.075,.045,accent);
  box(0,-.43,.355,.105,.09,.025,trim);
 }else if(style==="nature"||style==="flower"||style==="cute"){
  ball(0,-.43,.30,.16,.07,.045,accent);
  ball(0,-.43,.35,.055,.055,.025,trim);
 }else{
  box(0,-.43,.325,.56,.065,.04,accent);
  box(0,-.43,.35,.10,.075,.025,trim);
 }

 // Two small costume pockets / decorative panels.
 for(const side of [-1,1]){
  if(style==="royal"||style==="elegant"){
   ball(side*.23,-.12,.335,.045,.055,.025,trim);
  }else{
   box(side*.22,-.22,.325,.105,.12,.025,accent);
   ball(side*.22,-.22,.345,.018,.018,.012,trim);
  }
 }

 // Small shoulder highlights.
 if(style==="warrior"||style==="adventure"||style==="police"){
  for(const side of [-1,1]){
   ball(side*.37,.045,.12,.12,.105,.10,accent);
   ball(side*.37,.045,.205,.035,.035,.02,trim);
  }
 }

 // A small signature pendant for selected characters.
 if(["Meera","Tara","Anaya","Kiara","Luma","Mother","Nisha","Queen Mira","Aira"].includes(h.name)){
  ring(0,.30,.245,.105,.014,trim);
  ball(0,.16,.34,.045,.06,.025,accent);
 }
}

function applyCharacterFaceIdentity(h){
 const profiles={
  "Aarav":[1.08,1.06,1.00,1.00,1.00,1.00,"#ff9eae",1.00,1.00,1.08,.02],
  "Mintu":[1.12,.94,1.12,1.04,1.12,1.00,"#f59cab",1.00,.92,1.12,-.04],
  "Meera":[1.02,1.14,.92,1.00,1.08,1.04,"#ff91b5",1.12,1.12,1.02,.05],
  "Tara":[1.10,1.08,.94,.94,1.04,1.00,"#f49ac2",1.18,1.12,1.06,.08],
  "Arjun":[.96,1.02,1.12,1.08,.96,.94,"#e98c9a",.92,.96,.96,-.08],
  "Anaya":[1.14,1.12,.92,.94,1.10,1.04,"#ff9fbd",1.16,1.14,1.10,.06],
  "Rohan":[1.02,.96,1.08,1.02,1.00,.96,"#ee9a9e",.96,.94,1.02,-.03],
  "Kiara":[1.16,1.10,.90,.92,1.14,1.08,"#ff8fbd",1.22,1.16,1.12,.10],
  "Zayan":[.98,1.08,1.06,1.00,.94,.96,"#e994a8",.94,1.04,.98,-.10],
  "Luma":[1.20,1.16,.88,.92,1.12,1.10,"#ffa0d0",1.24,1.20,1.14,.12],
  "Dadaji":[.92,.90,1.12,1.10,.90,.88,"#c98286",.82,.82,.92,-.12],
  "Mother":[1.10,1.08,.94,.96,1.08,1.04,"#ff9cbd",1.12,1.10,1.08,.06],
  "Father":[.94,.96,1.12,1.08,.92,.92,"#d98d91",.88,.90,.96,-.08],
  "Chotu":[1.20,1.14,.88,.90,1.16,1.12,"#ff9ab8",1.12,1.08,1.16,.02],
  "Nisha":[1.16,1.12,.90,.92,1.12,1.08,"#ffa0c3",1.20,1.16,1.12,.08],
  "Dev":[1.04,1.00,1.04,1.00,.98,.96,"#ec9aa2",1.00,.98,1.02,-.02],
  "Dr Tara":[1.08,1.08,.94,.96,1.02,1.00,"#f19bb5",1.12,1.10,1.06,.06],
  "Veer":[.92,.96,1.14,1.12,.90,.90,"#d98b85",.86,.90,.94,-.12],
  "King Rey":[1.02,1.04,1.08,1.08,.94,.94,"#e49b83",.94,.96,1.00,-.06],
  "Queen Mira":[1.16,1.14,.90,.92,1.14,1.10,"#ffa0c8",1.22,1.18,1.14,.10],
  "Robo":[1.10,1.08,.96,1.00,.92,.92,"#7de7ed",.90,.94,1.02,0],
  "Kaito":[.96,1.02,1.04,1.02,.94,.94,"#d4a0a2",.92,.98,.98,-.06],
  "Aira":[1.18,1.16,.88,.90,1.14,1.10,"#ff9bc6",1.24,1.18,1.14,.12],
  "Fufu":[1.12,1.00,1.10,1.04,1.08,1.02,"#ffb16f",.98,.96,1.08,-.02],
  "Arin":[1.00,1.02,1.06,1.04,.96,.96,"#d9a17e",.94,.98,1.00,-.04]
 };

 const q=profiles[h.name];
 if(!q)return;

 const [ew,eh,nw,nh,cw,ch,cheekColor,lw,lh,mw,browTilt]=q;

 h.eyeWhites.forEach(o=>{o.scale.x*=ew;o.scale.y*=eh});
 h.eyes.forEach(o=>{o.scale.x*=ew;o.scale.y*=eh});
 h.pupils.forEach(o=>{o.scale.x*=ew;o.scale.y*=eh});
 h.lids.forEach(o=>{o.scale.x*=ew;o.scale.y*=eh});
 h.glints.forEach(pair=>pair.forEach(o=>{o.scale.x*=ew;o.scale.y*=eh}));

 h.noses.forEach(o=>{o.scale.x*=nw;o.scale.y*=nh});
 h.cheeks.forEach(o=>{
  o.scale.x*=cw;
  o.scale.y*=ch;
  o.material.color.set(cheekColor);
 });
 h.lashes.forEach(o=>{o.scale.x*=lw;o.scale.y*=lh});
 h.brows.forEach((o,i)=>{o.rotation.z+=(i===0?-browTilt:browTilt)});
 h.mouth.scale.x*=mw;
}


function applyCharacterBodyShape(h){
 const profiles={
  "Aarav":[1.02,1.02,1.00,1.00,1.00,1.00,1.00],
  "Mintu":[1.04,1.00,1.12,1.06,1.08,1.06,1.02],
  "Meera":[.98,1.04,.96,.98,.96,.96,.98],
  "Tara":[1.04,1.02,1.00,.98,1.00,1.00,.98],
  "Arjun":[.98,1.00,1.08,1.06,1.06,1.08,1.06],
  "Anaya":[1.02,1.04,.98,.98,.98,.98,.98],
  "Rohan":[1.00,1.00,1.04,1.02,1.04,1.02,1.04],
  "Kiara":[1.04,1.04,.98,.96,.98,.98,.96],
  "Zayan":[.98,1.02,1.02,1.00,1.02,1.02,1.02],
  "Luma":[1.06,1.08,.94,.94,.94,.94,.94],
  "Dadaji":[1.04,1.00,1.04,1.04,1.02,.98,.96],
  "Mother":[1.02,1.04,1.02,1.00,1.02,1.00,.98],
  "Father":[.98,1.00,1.10,1.08,1.08,1.06,1.06],
  "Chotu":[1.10,1.08,1.08,1.06,1.04,1.02,.96],
  "Nisha":[1.04,1.06,.98,.96,.98,.96,.96],
  "Dev":[1.00,1.00,1.00,1.00,1.00,1.00,1.00],
  "Dr Tara":[1.02,1.04,.98,.98,1.00,.98,.98],
  "Veer":[.98,1.00,1.10,1.08,1.08,1.08,1.06],
  "King Rey":[1.04,1.04,1.12,1.08,1.10,1.06,1.04],
  "Queen Mira":[1.06,1.08,1.00,.98,1.00,1.00,.98],
  "Robo":[1.02,1.02,1.12,1.10,1.12,1.08,1.08],
  "Kaito":[.98,1.02,.96,.96,.98,.96,1.02],
  "Aira":[1.06,1.08,.96,.94,.96,.94,.94],
  "Fufu":[1.10,1.04,1.12,1.10,1.08,1.04,1.00],
  "Arin":[1.00,1.02,1.04,1.02,1.04,1.02,1.02]
 };

 const q=profiles[h.name];
 if(!q)return;

 const [headX,headY,bodyX,bodyY,bodyZ,armX,legX]=q;

 h.head.scale.x*=headX;
 h.head.scale.y*=headY;

 h.torso.scale.x*=bodyX;
 h.torso.scale.y*=bodyY;
 h.torso.scale.z*=bodyZ;

 // Keep limbs attached to their existing animation hierarchy.
 h.arms.forEach(a=>a.scale.x*=armX);
 h.legs.forEach(l=>l.scale.x*=legX);
}

function applyCharacterSkinIdentity(h){
 const tones={
  "Aarav":"#f0bd98",
  "Mintu":"#d99b72",
  "Meera":"#f5c6a8",
  "Tara":"#c98b68",
  "Arjun":"#b97855",
  "Anaya":"#e8b99b",
  "Rohan":"#c98d68",
  "Kiara":"#f0c4a8",
  "Zayan":"#9d684d",
  "Luma":"#f4d3c9",
  "Dadaji":"#b77e5d",
  "Mother":"#e2ad8e",
  "Father":"#a96f50",
  "Chotu":"#e7b38c",
  "Nisha":"#d99b83",
  "Dev":"#bd805d",
  "Dr Tara":"#efc3aa",
  "Veer":"#986044",
  "King Rey":"#bd815c",
  "Queen Mira":"#e7b5a3",
  "Robo":"#d9e5e8",
  "Kaito":"#d2a184",
  "Aira":"#f1c9b8",
  "Fufu":"#e5ad70",
  "Arin":"#b9825d"
 };

 const skin=tones[h.name];
 if(!skin)return;

 h.body.traverse(o=>{
  if(o.isMesh&&o.userData.part==="skin"){
   o.material.color.set(skin);
  }
 });

 h.base.skin=skin;
}

function applyCharacterDiversity(h){
 const profiles={
  "Aarav":[1.00,1.04,.98,1.02,1.00,1.00,1.00,1.02,1.00,1.02,1.04],
  "Mintu":[1.08,1.02,1.06,1.08,1.00,1.04,1.04,1.00,1.02,.98,1.08],
  "Meera":[1.02,1.06,.98,.94,1.00,.98,.96,1.00,.96,1.00,1.00],
  "Tara":[1.04,1.02,1.00,.96,1.02,.98,.98,1.00,.96,.98,1.04],
  "Arjun":[.96,1.02,1.00,1.08,1.02,1.06,1.08,1.04,1.06,1.04,.96],
  "Anaya":[1.04,1.04,.98,.98,1.00,.98,.98,1.00,.98,1.00,1.04],
  "Rohan":[1.02,.98,1.04,1.04,1.00,1.02,1.02,1.00,1.02,1.00,1.00],
  "Kiara":[1.04,1.02,1.00,.96,1.00,.98,.98,1.00,.96,.98,1.05],
  "Zayan":[.96,1.04,1.00,.98,1.00,1.02,1.00,1.02,1.02,1.02,.96],
  "Luma":[1.02,1.08,.98,.92,.98,.94,.94,.98,.94,.98,1.02],
  "Dadaji":[1.04,1.00,1.02,1.02,.98,1.02,.98,.98,.98,.98,.98],
  "Mother":[1.02,1.04,1.00,.98,1.00,.98,.98,1.00,.98,1.00,1.02],
  "Father":[.98,1.02,1.04,1.08,1.02,1.06,1.06,1.02,1.06,1.04,.98],
  "Chotu":[1.12,1.08,1.00,.94,.96,.96,.92,.94,.92,.92,1.08],
  "Nisha":[1.06,1.04,.98,.96,1.00,.98,.96,.98,.96,.98,1.04],
  "Dev":[1.00,1.00,1.02,1.00,1.00,1.00,1.00,1.00,1.00,1.00,1.00],
  "Dr Tara":[1.02,1.04,1.00,.98,1.00,.98,.98,1.00,.98,1.00,1.02],
  "Veer":[.98,1.00,1.04,1.08,1.02,1.06,1.06,1.04,1.06,1.04,.98],
  "King Rey":[1.04,1.04,1.02,1.08,1.02,1.06,1.04,1.02,1.04,1.02,1.02],
  "Queen Mira":[1.06,1.06,1.00,.96,1.00,.98,.96,1.00,.96,.98,1.06],
  "Robo":[1.04,1.00,1.06,1.10,1.04,1.08,1.08,1.04,1.06,1.04,1.00],
  "Kaito":[.98,1.04,1.02,.98,1.00,1.02,1.00,1.02,1.02,1.02,.98],
  "Aira":[1.04,1.08,.98,.92,.98,.94,.94,.98,.94,.98,1.04],
  "Fufu":[1.10,1.06,1.02,1.04,1.06,1.04,1.00,1.00,.98,.96,1.08],
  "Arin":[1.00,1.02,1.04,1.04,1.00,1.04,1.02,1.02,1.02,1.02,1.00]
 };

 const q=profiles[h.name];
 if(!q)return;

 const [hx,hy,hz,tx,ty,tz,ax,ay,lx,ly,eyeGap]=q;

 // Different head silhouettes and torso builds.
 h.head.scale.x*=hx;
 h.head.scale.y*=hy;
 h.head.scale.z*=hz;

 h.torso.scale.x*=tx;
 h.torso.scale.y*=ty;
 h.torso.scale.z*=tz;

 // Preserve the animated limb hierarchy.
 h.arms.forEach(a=>{
  a.scale.x*=ax;
  a.scale.y*=ay;
 });
 h.legs.forEach(l=>{
  l.scale.x*=lx;
  l.scale.y*=ly;
 });

 // Character-specific eye spacing and iris proportions.
 h.eyes.forEach(e=>{e.position.x*=eyeGap});
 h.pupils.forEach(e=>{e.position.x*=eyeGap});
 h.brows.forEach(e=>{e.position.x*=eyeGap});
 h.lids.forEach(e=>{e.position.x*=eyeGap});
 h.glints.forEach(pair=>pair.forEach(e=>{e.position.x*=eyeGap}));

 h.mouth.scale.x*=hx;
}

function applyAnimeEyeStyle(h){
 const profiles={
  "Aarav":["#24c9d8",1.08,1.08],
  "Mintu":["#65bd83",1.12,1.04],
  "Meera":["#62a8ed",1.04,1.12],
  "Tara":["#a77be8",1.10,1.10],
  "Arjun":["#d65b55",1.04,1.02],
  "Anaya":["#35a9c5",1.12,1.12],
  "Rohan":["#65b99b",1.02,1.04],
  "Kiara":["#e49acb",1.13,1.10],
  "Zayan":["#8c79d8",1.03,1.06],
  "Luma":["#b68bea",1.16,1.16],
  "Dadaji":["#8796a5",0.94,0.94],
  "Mother":["#bd83c5",1.08,1.08],
  "Father":["#648eae",0.98,1.00],
  "Chotu":["#e5a64c",1.18,1.12],
  "Nisha":["#e68eae",1.14,1.12],
  "Dev":["#4d9bc2",1.04,1.02],
  "Dr Tara":["#5d91c9",1.08,1.08],
  "Veer":["#b28b55",0.98,1.00],
  "King Rey":["#d4aa49",1.02,1.04],
  "Queen Mira":["#bd79d5",1.12,1.14],
  "Robo":["#39e8ff",1.08,1.08],
  "Kaito":["#c2d8f5",1.02,1.04],
  "Aira":["#e58bb5",1.14,1.12],
  "Fufu":["#d88928",1.12,1.06],
  "Arin":["#8ba95d",1.06,1.04]
 };

 const profile=profiles[h.name];
 if(!profile)return;

 const [color,width,height]=profile;
 h.eyes.forEach(eye=>{
  eye.material.color.set(color);
  eye.scale.x*=width;
  eye.scale.y*=height;
  eye.userData.baseScaleY=eye.scale.y;
 });
}
function captureCharacterFaceBases(h){
 h.eyes.forEach(o=>{
  o.userData.faceBasePosition=o.position.clone();
  o.userData.baseScaleY=o.scale.y;
 });
 h.pupils.forEach(o=>o.userData.faceBasePosition=o.position.clone());
 h.glints.forEach(pair=>pair.forEach(o=>{
  o.userData.faceBasePosition=o.position.clone();
 }));
 h.brows.forEach(o=>{
  o.userData.faceBasePosition=o.position.clone();
  o.userData.faceBaseRotation=o.rotation.z;
 });
}
function applyTallAnimeProportions(h){
 const profiles = {"Aarav": [1.14, 0.91, 1.06, 1.08], "Mintu": [1.12, 0.9, 1.05, 1.08], "Meera": [1.12, 0.91, 1.06, 1.08], "Tara": [1.12, 0.91, 1.06, 1.08], "Arjun": [1.16, 0.9, 1.06, 1.1], "Anaya": [1.13, 0.91, 1.06, 1.08], "Rohan": [1.15, 0.91, 1.06, 1.09], "Kiara": [1.12, 0.91, 1.06, 1.08], "Zayan": [1.16, 0.9, 1.06, 1.1], "Luma": [1.1, 0.92, 1.05, 1.07], "Dadaji": [1.08, 0.94, 1.04, 1.05], "Mother": [1.13, 0.92, 1.06, 1.08], "Father": [1.16, 0.91, 1.07, 1.09], "Chotu": [1.0, 0.98, 1.02, 1.03], "Nisha": [1.1, 0.93, 1.05, 1.07], "Dev": [1.15, 0.91, 1.06, 1.09], "Dr Tara": [1.13, 0.92, 1.06, 1.08], "Veer": [1.17, 0.9, 1.07, 1.1], "King Rey": [1.17, 0.9, 1.07, 1.1], "Queen Mira": [1.14, 0.91, 1.06, 1.09], "Robo": [1.15, 0.92, 1.07, 1.09], "Kaito": [1.15, 0.91, 1.06, 1.09], "Aira": [1.12, 0.92, 1.05, 1.08], "Fufu": [1.08, 0.94, 1.04, 1.05], "Arin": [1.13, 0.92, 1.06, 1.08]};

 const q=profiles[h.name];
 if(!q)return;

 const [stature,head,torso,legs]=q;

 // Increase overall height while preserving individual height differences.
 h.root.scale.y*=stature;

 // Reduce the head silhouette relative to the body.
 h.head.scale.multiplyScalar(head);

 // Slightly lengthen the upper body.
 h.torso.scale.y*=torso;

 // Lengthen the animated leg rigs without replacing their joints.
 h.legs.forEach(l=>{l.scale.y*=legs});
}

function createBuiltInCharacters(targetScene){
 scene=targetScene;
 heroes=[];
 const first=[
  makeHero(0,"#ff9b62","#f3c5a4","#593b35","boy"),
  makeHero(0,"#82b9f2","#e9b99a","#49352b","boy"),
  makeHero(0,"#f28eb5","#f5c9b5","#57364b","girl"),
  makeHero(0,"#a78be8","#dca987","#3d2c3e","girl")
 ];
 ["Aarav","Mintu","Meera","Tara"].forEach((n,i)=>{
  first[i].name=n;
  decorateStarterCharacter(first[i],n);
  finishFirstTenCharacter(first[i],n);
  heroes.push(first[i]);
 });
 const extra=[
 ["Arjun","#e63946","#e9b99a","#20243a","boy"],
 ["Anaya","#277da1","#f5c9b5","#174a78","girl"],
 ["Rohan","#43aa8b","#e9b99a","#382d25","boy"],
 ["Kiara","#f9c74f","#f5c9b5","#6a356e","girl"],
 ["Zayan","#533483","#dca987","#171525","boy"],
 ["Luma","#b8a1ff","#ffe0d6","#f4a7d8","girl"],
 ["Dadaji","#a9a9a9","#dca987","#eeeeee","boy"],
 ["Mother","#e76f9a","#f5c9b5","#40243c","girl"],
 ["Father","#457b9d","#dca987","#342b28","boy"],
 ["Chotu","#f4d35e","#f3c5a4","#754c24","boy"],
 ["Nisha","#ff8fab","#f5c9b5","#35204a","girl"],
 ["Dev","#577590","#e9b99a","#252b3a","boy"],
 ["Dr Tara","#f1f5f9","#f5c9b5","#55334c","girl"],
 ["Veer","#264653","#dca987","#252525","boy"],
 ["King Rey","#d4a017","#e9b99a","#38251b","boy"],
 ["Queen Mira","#b565a7","#f5c9b5","#402044","girl"],
 ["Robo","#a8dadc","#d9e5e8","#52666b","boy"],
 ["Kaito","#343a40","#e9b99a","#151515","boy"],
 ["Aira","#c1121f","#f5c9b5","#39243b","girl"],
 ["Fufu","#e9a23b","#f7d6ad","#a64b20","boy"],
 ["Arin","#718b4d","#e9b99a","#69452d","boy"]
 ];
 extra.forEach(c=>{
  const h=makeHero(0,c[1],c[2],c[3],c[4]);
  h.name=c[0];
  if(["Arjun","Anaya","Rohan","Kiara","Zayan","Luma"].includes(c[0]))
   decorateStarterCharacter(h,c[0]);
  decorateCharacter(h,c[0]);
  finishFirstTenCharacter(h,c[0]);
  finishNextFiveCharacter(h,c[0]);
  finishNewFiveCharacter(h,c[0]);
  addDetailedFiveCharacter(h,c[0]);
  heroes.push(h);
 });
 heroes.forEach(applyCharacterDiversity);
 heroes.forEach(applyCharacterBodyShape);
 heroes.forEach(applyAnimeEyeStyle);
 heroes.forEach(applyCharacterFaceIdentity);
 heroes.forEach(applyCharacterHairIdentity);
 heroes.forEach(applyCharacterOutfitIdentity);
 heroes.forEach(applyCharacterHandIdentity);
 heroes.forEach(applyCharacterFootwearIdentity);
 heroes.forEach(captureCharacterFaceBases);
 heroes.forEach(applyCharacterSkinIdentity);
 heroes.forEach(applyTallAnimeProportions);
 return heroes;
}
window.HemantaCharacterBuilder={createBuiltInCharacters};
})();
