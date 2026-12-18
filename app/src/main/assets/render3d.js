'use strict';
/* Velora City Runner v3.0 — real 3D renderer (Three.js, bundled locally, MIT licence
   in THREE-LICENSE.txt). True 3D scene: articulated courier, 3D trains/buildings,
   lighting + shadows, fog, pooled/instanced objects for low-end phones. */
(function(){
const LANE=2.3;
let renderer,scene,camera,clockT=0,ready=false,failed=false;
let hemi,dirLight,skyMat,stars,sunMesh;
let player,parts={},drone,droneRotors=[],shieldBubble,flame,pulseRings=[],blobShadow;
let pools={},coinMesh,coreMesh,sleeperMesh,pillarMesh,particlePts,particleData;
let buildings=[],lamps=[],gantries=[],signs=[],props=[];
let curPalette=null,targetPalette=null,districtIdx=-1;
let camX=0,camY=5.4,fovCur=62,quality='auto',pixelCap=1.35,frameEma=16,frameN=0,shadowOn=true;
let runnerId='',trailColor='#ffd166',landSquash=0,prevVy=0,prevY=0;
const dummy=(typeof THREE!=='undefined')?new THREE.Object3D():null;
const tmpColor=(typeof THREE!=='undefined')?new THREE.Color():null;

function hash(n){const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}
function mat(color,opts){return new THREE.MeshStandardMaterial(Object.assign({color:color,roughness:.62,metalness:.08,flatShading:true},opts||{}))}
function box(w,h,d,color,opts){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color,opts));m.castShadow=true;m.receiveShadow=true;return m}
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}

let windowTex,signTexs=[];
function makeTextures(){
 windowTex=canvasTex(128,256,(g,w,h)=>{g.fillStyle='#141033';g.fillRect(0,0,w,h);
  for(let x=0;x<6;x++)for(let y=0;y<14;y++){const r=hash(x*37+y*91);
   g.fillStyle=r>.45?'rgba(255,226,154,.95)':(r>.3?'rgba(126,240,255,.8)':'rgba(40,30,80,.9)');
   g.fillRect(8+x*20,10+y*17,12,10)}});
 const words=[['◆ CORE','#f72585'],['VELORA','#4cc9f0'],['⚡ PULSE','#ffb703'],['CITY ➜','#06d6a0']];
 signTexs=words.map(function(wd){return canvasTex(256,96,(g,w,h)=>{
  g.fillStyle='#12082e';g.fillRect(0,0,w,h);g.strokeStyle=wd[1];g.lineWidth=6;g.strokeRect(4,4,w-8,h-8);
  g.fillStyle=wd[1];g.font='900 44px Arial';g.textAlign='center';g.textBaseline='middle';
  g.shadowColor=wd[1];g.shadowBlur=16;g.fillText(wd[0],w/2,h/2+2)})});
}
function paletteOf(d){return{
 skyTop:new THREE.Color(d.sky[0]),skyMid:new THREE.Color(d.sky[1]),skyBot:new THREE.Color(d.sky[2]),
 sun:new THREE.Color(d.sun),fog:new THREE.Color(d.sky[1]),
 ground:new THREE.Color(d.ground),accent:new THREE.Color(d.accent),
 trainA:new THREE.Color(d.train[0]),trainB:new THREE.Color(d.train[1]),
 building:new THREE.Color(d.near)}}

function buildWorld(){
 scene=new THREE.Scene();
 scene.fog=new THREE.Fog(0x3a0ca3,26,118);
 camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,320);
 hemi=new THREE.HemisphereLight(0xd8ecff,0x3a2260,1.2);scene.add(hemi);
 dirLight=new THREE.DirectionalLight(0xffe9c4,2.25);
 dirLight.position.set(-14,26,10);dirLight.castShadow=true;
 dirLight.shadow.mapSize.set(1024,1024);
 dirLight.shadow.camera.left=-16;dirLight.shadow.camera.right=16;
 dirLight.shadow.camera.top=22;dirLight.shadow.camera.bottom=-30;
 dirLight.shadow.camera.near=2;dirLight.shadow.camera.far=80;dirLight.shadow.bias=-0.0006;
 scene.add(dirLight);scene.add(dirLight.target);
 const rim=new THREE.DirectionalLight(0x7ef0ff,.55);rim.position.set(10,8,-30);scene.add(rim);
 /* sky dome */
 skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{top:{value:new THREE.Color(0x0d0221)},mid:{value:new THREE.Color(0x3a0ca3)},bot:{value:new THREE.Color(0x7209b7)}},
  vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform vec3 top;uniform vec3 mid;uniform vec3 bot;varying vec3 vP;'+
   'void main(){float h=normalize(vP).y;vec3 c=h>0.12?mix(mid,top,smoothstep(0.12,0.65,h)):mix(bot,mid,smoothstep(-0.25,0.12,h));gl_FragColor=vec4(c,1.0);}'});
 scene.add(new THREE.Mesh(new THREE.SphereGeometry(240,24,14),skyMat));
 /* stars */
 const sp=new Float32Array(420*3);
 for(let i=0;i<420;i++){const a=hash(i*3)*Math.PI*2,e=hash(i*7)*1.1+.12,r=225;
  sp[i*3]=Math.cos(a)*Math.cos(e)*r;sp[i*3+1]=Math.sin(e)*r;sp[i*3+2]=Math.sin(a)*Math.cos(e)*r-40}
 const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(sp,3));
 stars=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:1.5,sizeAttenuation:false,transparent:true,opacity:.85,fog:false}));
 scene.add(stars);
 sunMesh=new THREE.Mesh(new THREE.SphereGeometry(7,20,14),
  new THREE.MeshBasicMaterial({color:0xffd9a0,fog:false}));
 sunMesh.position.set(38,26,-190);scene.add(sunMesh);
 const sunGlow=new THREE.Mesh(new THREE.SphereGeometry(13,20,14),
  new THREE.MeshBasicMaterial({color:0xffd9a0,transparent:true,opacity:.22,fog:false}));
 sunGlow.position.copy(sunMesh.position);scene.add(sunGlow);sunMesh.userData.glow=sunGlow;
 /* city floor far below */
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(340,340),mat(0x180b38,{roughness:.95}));
 floor.rotation.x=-Math.PI/2;floor.position.set(0,-7,-70);floor.receiveShadow=true;scene.add(floor);
 /* elevated deck + track bed */
 const deck=box(10.6,.7,170,0x2c1c5c);deck.position.set(0,-.48,-62);deck.castShadow=false;scene.add(deck);
 pools.deck=deck;
 const bed=box(8.3,.22,170,0x3a2c66);bed.position.set(0,-.1,-62);bed.castShadow=false;scene.add(bed);
 pools.bed=bed;
 for(const side of[-1,1]){const plat=box(2.4,.34,170,0x241450);
  plat.position.set(side*6.1,-.05,-62);plat.castShadow=false;scene.add(plat);
  const strip=new THREE.Mesh(new THREE.BoxGeometry(.14,.1,170),
   new THREE.MeshStandardMaterial({color:0x111111,emissive:0xffb703,emissiveIntensity:1.6}));
  strip.position.set(side*4.32,.08,-62);scene.add(strip);
  (pools.strips=pools.strips||[]).push(strip)}
 /* rails: two per lane, metallic */
 const railMat=new THREE.MeshStandardMaterial({color:0xd9e6ff,roughness:.28,metalness:.85});
 for(const lx of[-LANE,0,LANE])for(const o of[-.55,.55]){
  const rail=new THREE.Mesh(new THREE.BoxGeometry(.1,.12,170),railMat);
  rail.position.set(lx+o,.07,-62);rail.receiveShadow=true;scene.add(rail)}
 /* sleepers instanced */
 sleeperMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(7.7,.09,.5),
  mat(0x241a4a,{roughness:.9}),72);
 sleeperMesh.receiveShadow=true;scene.add(sleeperMesh);
 /* support pillars instanced */
 pillarMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1.1,7,1.1),mat(0x1d1245),16);
 scene.add(pillarMesh);
 /* buildings pooled */
 const bGeo=new THREE.BoxGeometry(1,1,1);
 for(let i=0;i<30;i++){const side=i%2?1:-1;
  const m=new THREE.Mesh(bGeo,new THREE.MeshStandardMaterial({map:windowTex,roughness:.85,metalness:.05}));
  m.castShadow=false;m.receiveShadow=false;scene.add(m);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(1.04,.22,1.04),
   new THREE.MeshStandardMaterial({color:0x111111,emissive:0xffb703,emissiveIntensity:.9}));
  scene.add(roof);
  buildings.push({mesh:m,roof:roof,side:side,slot:(i/2)|0})}
 /* lamps pooled */
 for(let i=0;i<18;i++){const g=new THREE.Group();const side=i%2?1:-1;
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.06,.09,4.6,6),mat(0x1b1638));
  pole.position.y=2.3;pole.castShadow=true;g.add(pole);
  const arm=box(1.1,.09,.09,0x1b1638);arm.position.set(-side*.5,4.55,0);g.add(arm);
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.21,12,8),
   new THREE.MeshStandardMaterial({color:0x222222,emissive:0xffb703,emissiveIntensity:2.4}));
  bulb.position.set(-side*1.0,4.42,0);g.add(bulb);
  scene.add(g);lamps.push({g:g,side:side,slot:(i/2)|0,bulb:bulb})}
 /* gantries across track */
 for(let i=0;i<5;i++){const g=new THREE.Group();
  for(const side of[-1,1]){const p=box(.34,6.4,.34,0x241450);p.position.set(side*5.4,3.2,0);g.add(p)}
  const beam=box(11.2,.5,.4,0x2c1c5c);beam.position.y=6.2;g.add(beam);
  const strip=new THREE.Mesh(new THREE.BoxGeometry(11.2,.13,.13),
   new THREE.MeshStandardMaterial({color:0x111111,emissive:0x39d5e8,emissiveIntensity:1.8}));
  strip.position.set(0,5.9,.24);g.add(strip);
  for(let k=-1;k<=1;k++){const sig=new THREE.Mesh(new THREE.SphereGeometry(.17,10,8),
    new THREE.MeshStandardMaterial({color:0x111111,emissive:k===0?0x06d6a0:0xff2e4d,emissiveIntensity:2}));
   sig.position.set(k*LANE,5.62,.28);g.add(sig)}
  scene.add(g);gantries.push({g:g,slot:i,strip:strip})}
 /* neon signs on side buildings */
 for(let i=0;i<10;i++){const side=i%2?1:-1;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(4.6,1.72),
   new THREE.MeshBasicMaterial({map:signTexs[i%signTexs.length],transparent:false}));
  scene.add(m);signs.push({mesh:m,side:side,slot:(i/2)|0})}
 /* district props: containers / cranes / market stalls (one pooled set, recoloured) */
 for(let i=0;i<12;i++){const g=new THREE.Group();const side=i%2?1:-1;
  const cont=box(2.2,1.5,4.4,0xe4572e);cont.position.y=.75;g.add(cont);
  const cont2=box(2.2,1.5,4.4,0x118ab2);cont2.position.set(.25,2.25,.3);cont2.rotation.y=.12;g.add(cont2);
  scene.add(g);props.push({g:g,side:side,slot:(i/2)|0,a:cont,b:cont2})}
 buildPools();buildPlayer();buildDrone();buildParticles();buildSpeedLines();
}
function buildPools(){
 /* trains */
 pools.train=[];
 for(let i=0;i<8;i++){const g=new THREE.Group();
  const bodyMat=mat(0xff7b54,{roughness:.38,metalness:.25});
  const body=new THREE.Mesh(new THREE.BoxGeometry(2.05,2.15,1),bodyMat);
  body.position.y=1.55;body.castShadow=true;body.receiveShadow=true;g.add(body);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(1.86,.2,1),mat(0xf4f1ff,{roughness:.5}));
  roof.position.y=2.72;roof.castShadow=true;g.add(roof);
  const skirt=new THREE.Mesh(new THREE.BoxGeometry(1.9,.5,1),mat(0x1b1638));
  skirt.position.y=.32;g.add(skirt);
  const stripe=new THREE.Mesh(new THREE.BoxGeometry(2.09,.3,1),
   new THREE.MeshStandardMaterial({color:0x111111,emissive:0x7ef0ff,emissiveIntensity:1.1}));
  stripe.position.y=1.02;g.add(stripe);
  const winTex=canvasTex(256,64,(c,w,h)=>{c.fillStyle='rgba(0,0,0,0)';c.clearRect(0,0,w,h);
   for(let x=0;x<6;x++){c.fillStyle='rgba(190,235,255,.96)';c.fillRect(8+x*42,10,32,42)}});
  const wins=[];
  for(const side of[-1,1]){const wm=new THREE.Mesh(new THREE.PlaneGeometry(1,.62),
    new THREE.MeshBasicMaterial({map:winTex.clone(),transparent:true}));
   wm.material.map.needsUpdate=true;
   wm.position.set(side*1.035,2.0,0);wm.rotation.y=side*Math.PI/2;g.add(wm);wins.push(wm)}
  /* cab front (faces player, +z end) */
  const cab=new THREE.Group();
  const shield=new THREE.Mesh(new THREE.BoxGeometry(1.55,.78,.08),mat(0x10203f,{roughness:.15,metalness:.5}));
  shield.position.set(0,2.05,0);cab.add(shield);
  const glass=new THREE.Mesh(new THREE.PlaneGeometry(.62,.6),
   new THREE.MeshBasicMaterial({color:0xa8e6ff}));glass.position.set(-.38,2.08,.05);cab.add(glass);
  for(const s of[-1,1]){const lamp=new THREE.Mesh(new THREE.SphereGeometry(.15,12,8),
    new THREE.MeshStandardMaterial({color:0x222222,emissive:0xffd166,emissiveIntensity:2.6}));
   lamp.position.set(s*.66,.82,.06);cab.add(lamp)}
  const vmark=new THREE.Mesh(new THREE.ConeGeometry(.3,.55,3),
   new THREE.MeshStandardMaterial({color:0x111111,emissive:0xffffff,emissiveIntensity:.85}));
  vmark.rotation.x=Math.PI;vmark.position.set(0,1.38,.07);cab.add(vmark);
  g.add(cab);
  const wheels=[];
  for(const wx of[-.72,.72])for(const wz of[-.38,.38]){
   const wh=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.18,12),mat(0x14102c));
   wh.rotation.z=Math.PI/2;wh.position.set(wx,.3,wz);g.add(wh);wheels.push(wh)}
  g.visible=false;scene.add(g);
  pools.train.push({g:g,body:body,roof:roof,skirt:skirt,stripe:stripe,wins:wins,cab:cab,wheels:wheels,bodyMat:bodyMat})}
 /* barriers */
 pools.barrier=[];
 const stripeTex=canvasTex(128,32,(c,w,h)=>{c.fillStyle='#f8f9fa';c.fillRect(0,0,w,h);c.fillStyle='#ff2e7e';
  for(let i=-1;i<6;i++){c.beginPath();c.moveTo(i*28,h);c.lineTo(i*28+14,0);c.lineTo(i*28+28,0);c.lineTo(i*28+14,h);c.fill()}});
 for(let i=0;i<12;i++){const g=new THREE.Group();
  for(const s of[-1,1]){const leg=box(.14,.8,.14,0x241447);leg.position.set(s*.92,.4,0);g.add(leg);
   const foot=box(.4,.09,.5,0x241447);foot.position.set(s*.92,.05,0);g.add(foot)}
  const board=new THREE.Mesh(new THREE.BoxGeometry(2.1,.42,.12),
   new THREE.MeshStandardMaterial({map:stripeTex,roughness:.5}));
  board.position.y=.68;board.castShadow=true;g.add(board);
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(.11,10,8),
   new THREE.MeshStandardMaterial({color:0x222222,emissive:0xffb703,emissiveIntensity:2.2}));
  lamp.position.y=1.0;g.add(lamp);
  g.visible=false;scene.add(g);pools.barrier.push({g:g,lamp:lamp})}
 /* gates */
 pools.gate=[];
 for(let i=0;i<12;i++){const g=new THREE.Group();
  for(const s of[-1,1]){const p=box(.22,2.5,.22,0x1d0f45);p.position.set(s*1.08,1.25,0);g.add(p)}
  const panel=box(2.35,.95,.16,0x5a189a);panel.position.y=2.02;g.add(panel);
  const edge=new THREE.Mesh(new THREE.BoxGeometry(2.4,.1,.2),
   new THREE.MeshStandardMaterial({color:0x111111,emissive:0xf72585,emissiveIntensity:1.9}));
  edge.position.y=1.52;g.add(edge);
  for(let k=-1;k<=1;k++){const tri=new THREE.Mesh(new THREE.ConeGeometry(.2,.34,3),
    new THREE.MeshBasicMaterial({color:0xffffff}));
   tri.rotation.x=Math.PI;tri.position.set(k*.62,2.02,.12);g.add(tri)}
  g.visible=false;scene.add(g);pools.gate.push({g:g})}
 /* crates */
 pools.crate=[];
 const crateTex=canvasTex(128,128,(c,w,h)=>{c.fillStyle='#cd7f32';c.fillRect(0,0,w,h);
  c.strokeStyle='rgba(70,35,5,.85)';c.lineWidth=10;c.strokeRect(5,5,w-10,h-10);
  c.beginPath();c.moveTo(0,0);c.lineTo(w,h);c.moveTo(w,0);c.lineTo(0,h);c.stroke();
  c.fillStyle='rgba(255,255,255,.16)';c.fillRect(0,0,w,26)});
 for(let i=0;i<16;i++){const g=new THREE.Group();
  const c1=new THREE.Mesh(new THREE.BoxGeometry(1.45,1.05,1.45),
   new THREE.MeshStandardMaterial({map:crateTex,roughness:.8}));
  c1.position.y=.53;c1.castShadow=true;c1.receiveShadow=true;g.add(c1);
  const c2=new THREE.Mesh(new THREE.BoxGeometry(1.2,.95,1.2),
   new THREE.MeshStandardMaterial({map:crateTex,roughness:.8}));
  c2.position.set(.08,1.52,.05);c2.rotation.y=.3;c2.castShadow=true;g.add(c2);
  g.visible=false;scene.add(g);pools.crate.push({g:g,top:c2})}
 /* ramps: wedge */
 pools.ramp=[];
 const wedgeGeo=(()=>{const geo=new THREE.BufferGeometry();
  const v=new Float32Array([
   -1,0,0, 1,0,0, 1,0,-1, -1,0,0, 1,0,-1, -1,0,-1,          /* base */
   -1,0,0, -1,1,-1, 1,1,-1, -1,0,0, 1,1,-1, 1,0,0,          /* slope */
   -1,0,-1, 1,0,-1, 1,1,-1, -1,0,-1, 1,1,-1, -1,1,-1,      /* back */
   -1,0,0, -1,0,-1, -1,1,-1,                                  /* left */
   1,0,0, 1,1,-1, 1,0,-1]);                                   /* right */
  geo.setAttribute('position',new THREE.BufferAttribute(v,3));geo.computeVertexNormals();return geo})();
 for(let i=0;i<6;i++){const g=new THREE.Group();
  const wedge=new THREE.Mesh(wedgeGeo,mat(0x3b2d7a,{roughness:.55}));
  wedge.scale.set(1.02,2.62,5);wedge.castShadow=true;wedge.receiveShadow=true;g.add(wedge);
  for(let k=1;k<4;k++){const strip=new THREE.Mesh(new THREE.BoxGeometry(2.06,.07,.14),
    new THREE.MeshStandardMaterial({color:0x111111,emissive:0x39d5e8,emissiveIntensity:1.7}));
   strip.position.set(0,2.62*k/4,-5*k/4);strip.rotation.x=Math.atan2(2.62,5);g.add(strip)}
  g.visible=false;scene.add(g);pools.ramp.push({g:g})}
 /* coins + cores instanced */
 coinMesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.3,.3,.09,18),
  new THREE.MeshStandardMaterial({color:0xffd94d,roughness:.3,metalness:.45,emissive:0xb97e00,emissiveIntensity:.7}),240);
 coinMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(coinMesh);
 coreMesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.34),
  new THREE.MeshStandardMaterial({color:0x39d5e8,roughness:.15,metalness:.2,emissive:0x0e7c9c,emissiveIntensity:1.5}),48);
 coreMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(coreMesh);
 /* power-ups */
 pools.power=[];
 const emojiTex={};for(const k of['magnet','shield','boost','x2']){
  emojiTex[k]=canvasTex(128,128,(c)=>{c.clearRect(0,0,128,128);c.font='84px Arial';
   c.textAlign='center';c.textBaseline='middle';
   c.fillText({magnet:'🧲',shield:'🛡️',boost:'🚀',x2:'✖️'}[k],64,70)})}
 const pCols={magnet:0xff2e7e,shield:0x39d5e8,boost:0xff8500,x2:0xc77dff};
 for(let i=0;i<8;i++){const g=new THREE.Group();
  const orb=new THREE.Mesh(new THREE.SphereGeometry(.42,18,12),
   new THREE.MeshStandardMaterial({color:0x1b0f3d,roughness:.2,metalness:.3,transparent:true,opacity:.82,
    emissive:0x39d5e8,emissiveIntensity:.7}));
  g.add(orb);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.58,.045,8,28),
   new THREE.MeshBasicMaterial({color:0x39d5e8}));
  ring.rotation.x=Math.PI/2.4;g.add(ring);
  const spr=new THREE.Sprite(new THREE.SpriteMaterial({map:emojiTex.magnet,transparent:true,depthWrite:false}));
  spr.scale.set(.72,.72,1);g.add(spr);
  g.visible=false;scene.add(g);
  pools.power.push({g:g,orb:orb,ring:ring,spr:spr,tex:emojiTex,cols:pCols})}
}
/* ---- v3.0 humanoid character: proportioned, articulated, smooth-shaded ---- */
function smat(color,rough,metal){return new THREE.MeshStandardMaterial({color:color,roughness:rough==null?.62:rough,metalness:metal||0})}
function capsuleMesh(r,len,material){const m=new THREE.Mesh(new THREE.CapsuleGeometry(r,len,6,14),material);m.castShadow=true;return m}
function taperedSeg(rTop,rBot,len,material){const g=new THREE.Group();
 const m=new THREE.Mesh(new THREE.CylinderGeometry(rTop,rBot,len,14),material);
 m.position.y=-len/2;m.castShadow=true;g.add(m);
 const cap=new THREE.Mesh(new THREE.SphereGeometry(rTop,14,10),material);cap.castShadow=true;g.add(cap);
 g.userData.mesh=m;return g}
function ball(r,material,sx,sy,sz){const m=new THREE.Mesh(new THREE.SphereGeometry(r,18,14),material);
 m.scale.set(sx||1,sy||1,sz||1);m.castShadow=true;return m}
function buildPlayer(){
 player=new THREE.Group();parts={};
 const M=parts.mats={skin:smat(0xc68642,.58),jacket:smat(0xff2e7e,.52),jacketDark:smat(0xb81c58,.58),
  pants:smat(0x23235f,.72),shoe:smat(0xffffff,.42),accent:smat(0xffd166,.45),hair:smat(0x241432,.82),
  sock:smat(0xf4f4ff,.8),dark:smat(0x1d1440,.5,.25),core:new THREE.MeshStandardMaterial({color:0x39d5e8,emissive:0x0e7c9c,emissiveIntensity:1.9,roughness:.15})};
 const hips=new THREE.Group();hips.position.y=1.0;player.add(hips);parts.hips=hips;
 /* pelvis + belt */
 const pelvis=ball(.27,M.pants,1.22,.82,.92);pelvis.position.y=-.02;hips.add(pelvis);
 const belt=new THREE.Mesh(new THREE.CylinderGeometry(.30,.32,.13,18),M.dark);
 belt.position.y=.10;belt.scale.z=.8;belt.castShadow=true;hips.add(belt);
 const buckle=box(.14,.09,.04,0xffd166);buckle.position.set(0,.10,-.25);hips.add(buckle);
 /* spine + torso (jacket) */
 const spine=new THREE.Group();spine.position.y=.12;hips.add(spine);parts.spine=spine;
 const abdomen=capsuleMesh(.215,.16,M.jacketDark);abdomen.position.y=.14;abdomen.scale.set(1.28,1,.8);spine.add(abdomen);
 const chest=capsuleMesh(.265,.24,M.jacket);chest.position.y=.42;chest.scale.set(1.3,1,.82);spine.add(chest);parts.torso=chest;
 const chestPanel=capsuleMesh(.19,.2,M.jacketDark);chestPanel.position.set(0,.42,-.17);chestPanel.scale.set(1.05,1,.42);spine.add(chestPanel);
 for(const sd of[-1,1]){const stripe=box(.05,.4,.03,0xffffff);stripe.material=M.accent;
  stripe.position.set(sd*.17,.42,-.235);stripe.rotation.z=sd*.1;spine.add(stripe)}
 const zipper=box(.035,.52,.03,0xffffff);zipper.material=M.accent;zipper.position.set(0,.36,-.245);spine.add(zipper);
 const collar=new THREE.Mesh(new THREE.TorusGeometry(.17,.055,10,20),M.jacketDark);
 collar.position.y=.68;collar.rotation.x=Math.PI/2.25;collar.castShadow=true;spine.add(collar);
 /* backpack with glowing core (faces camera) */
 const packG=new THREE.Group();packG.position.set(0,.40,.30);spine.add(packG);parts.pack=packG;
 const pack=capsuleMesh(.24,.3,M.dark);pack.scale.set(1.12,1,.62);packG.add(pack);
 const flap=capsuleMesh(.20,.12,M.jacket);flap.position.set(0,.22,.10);flap.scale.set(1.1,1,.5);packG.add(flap);
 const core=new THREE.Mesh(new THREE.OctahedronGeometry(.17),M.core);
 core.position.set(0,-.02,.17);packG.add(core);parts.packCore=core;
 for(const s of[-1,1]){const strap=box(.09,.5,.035,0x1d1440);
  strap.position.set(s*.20,.44,-.22);strap.rotation.z=s*.16;spine.add(strap)}
 /* neck + head */
 const neck=new THREE.Mesh(new THREE.CylinderGeometry(.085,.10,.16,12),M.skin);
 neck.position.y=.74;neck.castShadow=true;spine.add(neck);
 const headG=new THREE.Group();headG.position.y=.82;spine.add(headG);parts.head=headG;
 const head=ball(.235,M.skin,.92,1.1,.98);head.position.y=.17;headG.add(head);parts.headMesh=head;
 const jaw=ball(.16,M.skin,.9,.8,.9);jaw.position.set(0,.02,-.05);headG.add(jaw);
 for(const s of[-1,1]){const ear=ball(.055,M.skin,.55,1,.8);ear.position.set(s*.215,.16,0);headG.add(ear);
  const eye=ball(.03,smat(0x1a1026,.3),1,1.25,.6);eye.position.set(s*.085,.21,-.205);headG.add(eye);
  const brow=box(.085,.022,.02,0x241432);brow.position.set(s*.088,.275,-.21);brow.rotation.z=-s*.12;headG.add(brow)}
 const nose=new THREE.Mesh(new THREE.ConeGeometry(.032,.09,10),M.skin);
 nose.rotation.x=-Math.PI/2.2;nose.position.set(0,.13,-.24);headG.add(nose);
 const mouth=box(.09,.02,.02,0x8a4a3a);mouth.position.set(0,.015,-.20);headG.add(mouth);
 /* hair variants (toggled per character) */
 parts.hairStyles={};
 const hairCap=(r,y,z,sy)=>{const h=new THREE.Mesh(new THREE.SphereGeometry(r,20,14,0,Math.PI*2,0,Math.PI*.5),M.hair);
  h.position.set(0,y,z);h.scale.set(.96,sy||1,1);h.castShadow=true;return h};
 /* ponytail (Velora) */
 const pony=new THREE.Group();
 pony.add(hairCap(.25,.20,.03,1.05));
 const backPanel=capsuleMesh(.17,.3,M.hair);backPanel.position.set(0,.02,.17);backPanel.scale.set(1.05,1,.55);pony.add(backPanel);
 const tailG=new THREE.Group();tailG.position.set(0,.38,.20);pony.add(tailG);parts.ponytail=tailG;
 const tie=ball(.05,M.accent);tailG.add(tie);
 const tail=capsuleMesh(.072,.42,M.hair);tail.position.y=-.30;tailG.add(tail);
 const tailTip=capsuleMesh(.06,.16,M.hair);tailTip.position.y=-.62;tailG.add(tailTip);
 headG.add(pony);parts.hairStyles.ponytail=pony;
 /* short crop + headband (Nova) */
 const shortH=new THREE.Group();shortH.add(hairCap(.248,.21,.02,.92));
 const fade=ball(.238,M.hair,.95,.95,.98);fade.position.set(0,.17,.045);fade.scale.y=.9;shortH.add(fade);
 const band=new THREE.Mesh(new THREE.TorusGeometry(.235,.045,10,22),
  new THREE.MeshStandardMaterial({color:0x111111,emissive:0x39d5e8,emissiveIntensity:1.15}));
 band.position.y=.27;band.rotation.x=Math.PI/2.12;shortH.add(band);parts.band=band;
 headG.add(shortH);parts.hairStyles.short=shortH;
 /* spiky (Kite) */
 const spiky=new THREE.Group();spiky.add(hairCap(.245,.21,.03,.95));
 for(let i=0;i<6;i++){const a=(i/5-.5)*1.7;
  const spike=new THREE.Mesh(new THREE.ConeGeometry(.075,.26,8),M.hair);
  spike.position.set(Math.sin(a)*.16,.46,Math.cos(a)*.08-.02);
  spike.rotation.z=-Math.sin(a)*.55;spike.rotation.x=-.25;spike.castShadow=true;spiky.add(spike)}
 headG.add(spiky);parts.hairStyles.spiky=spiky;
 /* bob + bun (Orion) */
 const bob=new THREE.Group();
 const bobMain=ball(.26,M.hair,.98,1.12,1);bobMain.position.set(0,.19,.085);bob.add(bobMain);
 for(const sd of[-1,1]){const sidePanel=capsuleMesh(.085,.2,M.hair);
  sidePanel.position.set(sd*.205,.02,.02);bob.add(sidePanel)}
 const bun=ball(.11,M.hair);bun.position.set(0,.47,.10);bob.add(bun);
 const bunTie=new THREE.Mesh(new THREE.TorusGeometry(.085,.028,8,16),M.accent);
 bunTie.position.set(0,.43,.10);bunTie.rotation.x=Math.PI/2.4;bob.add(bunTie);
 headG.add(bob);parts.hairStyles.bob=bob;
 /* arms */
 parts.arms=[];
 for(const side of[-1,1]){
  const sh=new THREE.Group();sh.position.set(side*.385,.56,0);spine.add(sh);
  const delt=ball(.115,M.jacket,1,1.12,1);delt.position.y=-.02;sh.add(delt);
  const upper=taperedSeg(.105,.082,.32,M.jacket);sh.add(upper);
  const el=new THREE.Group();el.position.y=-.34;sh.add(el);
  const fore=taperedSeg(.078,.058,.30,M.skin);el.add(fore);
  const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.088,.082,.09,12),M.jacketDark);
  cuff.position.y=-.03;cuff.castShadow=true;el.add(cuff);
  const wrist=new THREE.Mesh(new THREE.TorusGeometry(.062,.026,8,16),M.accent);
  wrist.position.y=-.27;wrist.rotation.x=Math.PI/2;el.add(wrist);
  const handG=new THREE.Group();handG.position.y=-.36;el.add(handG);
  const palm=ball(.085,M.skin,.82,1.15,.55);palm.position.y=-.05;handG.add(palm);
  const fingers=capsuleMesh(.055,.07,M.skin);fingers.position.set(0,-.15,-.01);fingers.scale.z=.6;handG.add(fingers);
  const thumb=ball(.04,M.skin,.8,1.3,.8);thumb.position.set(-side*.07,-.07,-.03);handG.add(thumb);
  parts.arms.push({sh:sh,el:el,hand:handG,side:side})}
 /* legs */
 parts.legs=[];
 for(const side of[-1,1]){
  const hip=new THREE.Group();hip.position.set(side*.17,-.06,0);hips.add(hip);
  const thigh=taperedSeg(.135,.098,.42,M.pants);hip.add(thigh);
  const stripe=box(.035,.34,.02,0xffffff);stripe.position.set(side*.125,-.20,0);hip.add(stripe);
  const knee=new THREE.Group();knee.position.y=-.44;hip.add(knee);
  const kneeBall=ball(.095,M.pants,1,.9,1);knee.add(kneeBall);
  const shin=taperedSeg(.09,.062,.40,M.pants);knee.add(shin);
  const sock=new THREE.Mesh(new THREE.CylinderGeometry(.068,.072,.12,12),M.sock);
  sock.position.y=-.36;sock.castShadow=true;knee.add(sock);
  const ankle=new THREE.Group();ankle.position.y=-.44;knee.add(ankle);
  const sole=capsuleMesh(.082,.20,M.dark);sole.rotation.x=Math.PI/2;sole.scale.set(1.12,1,.5);
  sole.position.set(0,-.088,-.07);ankle.add(sole);
  const shoeTop=capsuleMesh(.08,.17,M.shoe);shoeTop.rotation.x=Math.PI/2;shoeTop.scale.set(1.02,1,.82);
  shoeTop.position.set(0,-.032,-.06);ankle.add(shoeTop);
  const toe=ball(.068,M.accent,1.02,.72,1);toe.position.set(0,-.045,-.205);ankle.add(toe);
  const heel=box(.15,.1,.08,0x1d1440);heel.position.set(0,-.05,.09);ankle.add(heel);
  parts.legs.push({hip:hip,knee:knee,ankle:ankle,shin:shin,side:side})}
 /* scarf ribbon */
 const scarf=capsuleMesh(.055,.34,M.jacketDark);scarf.scale.set(1.3,1,.45);
 scarf.position.set(.15,.66,.32);scarf.rotation.x=.72;spine.add(scarf);parts.scarf=scarf;
 /* hover board glow disc */
 const board=new THREE.Mesh(new THREE.CylinderGeometry(.4,.46,.08,24),
  new THREE.MeshStandardMaterial({color:0x1d1440,roughness:.35,metalness:.4,emissive:0xffd166,emissiveIntensity:.45}));
 board.position.y=.05;board.scale.z=1.35;player.add(board);parts.board=board;
 /* shield bubble + flame + pulse rings + blob shadow */
 shieldBubble=new THREE.Mesh(new THREE.SphereGeometry(1.08,22,16),
  new THREE.MeshStandardMaterial({color:0x7ef0ff,transparent:true,opacity:.2,roughness:.1,metalness:0,
   emissive:0x39d5e8,emissiveIntensity:.7,depthWrite:false}));
 shieldBubble.position.y=1.25;shieldBubble.visible=false;player.add(shieldBubble);
 flame=new THREE.Mesh(new THREE.ConeGeometry(.34,1.5,14),
  new THREE.MeshBasicMaterial({color:0xff8500,transparent:true,opacity:.88}));
 flame.rotation.x=Math.PI;flame.position.y=-.55;flame.visible=false;player.add(flame);
 for(let i=0;i<3;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(.95+i*.3,.035,8,36),
   new THREE.MeshBasicMaterial({color:0x7ef0ff,transparent:true,opacity:.75-i*.18}));
  ring.rotation.x=Math.PI/2;ring.position.y=1.15;ring.visible=false;player.add(ring);pulseRings.push(ring)}
 blobShadow=new THREE.Mesh(new THREE.CircleGeometry(.62,22),
  new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.36,depthWrite:false}));
 blobShadow.rotation.x=-Math.PI/2;blobShadow.position.y=.03;scene.add(blobShadow);
 scene.add(player);
}
function buildDrone(){
 drone=new THREE.Group();
 const body=new THREE.Mesh(new THREE.SphereGeometry(.42,18,12),mat(0x1b1638,{roughness:.35,metalness:.45}));
 body.scale.set(1.25,.78,1);body.castShadow=true;drone.add(body);
 const eye=new THREE.Mesh(new THREE.SphereGeometry(.16,14,10),
  new THREE.MeshStandardMaterial({color:0x220000,emissive:0xff2e4d,emissiveIntensity:2.6}));
 eye.position.set(0,0,.4);drone.add(eye);drone.userData.eye=eye;
 const pupil=new THREE.Mesh(new THREE.SphereGeometry(.06,10,8),new THREE.MeshBasicMaterial({color:0xffffff}));
 pupil.position.set(0,0,.54);drone.add(pupil);
 for(const sx of[-1,1])for(const sz of[-1,1]){
  const arm=box(.62,.07,.07,0x1b1638);arm.position.set(sx*.55,.18,sz*.34);
  arm.rotation.y=sx*sz*.55;drone.add(arm);
  const rotor=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.03,18),
   new THREE.MeshBasicMaterial({color:0xcfe6ff,transparent:true,opacity:.42}));
  rotor.position.set(sx*.88,.26,sz*.52);drone.add(rotor);droneRotors.push(rotor);
  const hub=new THREE.Mesh(new THREE.SphereGeometry(.07,8,6),mat(0x39d5e8));
  hub.position.copy(rotor.position);drone.add(hub)}
 const under=new THREE.Mesh(new THREE.ConeGeometry(.3,.8,14,1,true),
  new THREE.MeshBasicMaterial({color:0xff2e4d,transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide}));
 under.position.y=-.62;drone.add(under);
 scene.add(drone);
}
function buildParticles(){
 const N=340;particleData=[];
 const pos=new Float32Array(N*3),col=new Float32Array(N*3);
 for(let i=0;i<N;i++){particleData.push({life:0,t:0,x:0,y:-10,z:0,vx:0,vy:0,vz:0});
  pos[i*3+1]=-10}
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
 geo.setAttribute('color',new THREE.BufferAttribute(col,3));
 particlePts=new THREE.Points(geo,new THREE.PointsMaterial({size:.17,vertexColors:true,transparent:true,opacity:.95,depthWrite:false}));
 particlePts.frustumCulled=false;scene.add(particlePts);
}
let particleCursor=0;
function spawnParticle(x,y,z,colorHex,spread,up){
 const p=particleData[particleCursor];particleCursor=(particleCursor+1)%particleData.length;
 p.x=x;p.y=y;p.z=z;p.t=0;p.life=.45+Math.random()*.5;
 p.vx=(Math.random()-.5)*spread;p.vy=Math.random()*up;p.vz=1.5+Math.random()*2.5;
 tmpColor.set(colorHex);
 const col=particlePts.geometry.attributes.color;
 col.setXYZ(particleData.indexOf(p),tmpColor.r,tmpColor.g,tmpColor.b);
}
function applyRunner(def,board){
 const key=def.id+'|'+(board?board.color:'');
 if(runnerId===key)return;
 runnerId=key;if(board)trailColor=board.color;
 const M=parts.mats;
 M.skin.color.set(def.skin);M.jacket.color.set(def.jacket);
 M.jacketDark.color.set(def.jacket).multiplyScalar(.68);
 M.pants.color.set(def.pants);M.hair.color.set(def.hair);
 M.accent.color.set(def.accent||def.color);M.shoe.color.set(def.shoe||'#ffffff');
 if(parts.band)parts.band.material.emissive.set(def.color);
 for(const k in parts.hairStyles)parts.hairStyles[k].visible=(k===(def.hairStyle||'ponytail'));
 for(const l of parts.legs)l.shin.userData.mesh.material=def.shorts?M.skin:M.pants;
 parts.board.material.emissive.set(trailColor);
 parts.buildScale=def.build||1;parts.shoulderW=def.shoulder||1;
 for(const a of parts.arms)a.sh.position.x=a.side*.385*(def.shoulder||1);
}
function setDistrict(d,idx,instant){
 targetPalette=paletteOf(d);districtIdx=idx;
 if(instant||!curPalette){curPalette=paletteOf(d);applyPalette(1)}
}
function applyPalette(k){
 const c=curPalette,t=targetPalette;if(!c||!t)return;
 for(const key in c)c[key].lerp(t[key],k);
 skyMat.uniforms.top.value.copy(c.skyTop);
 skyMat.uniforms.mid.value.copy(c.skyMid);
 skyMat.uniforms.bot.value.copy(c.skyBot);
 scene.fog.color.copy(c.fog);
 sunMesh.material.color.copy(c.sun);sunMesh.userData.glow.material.color.copy(c.sun);
 pools.deck.material.color.copy(c.ground).multiplyScalar(.72);
 pools.bed.material.color.copy(c.ground);
 for(const s of pools.strips)s.material.emissive.copy(c.accent);
 for(const l of lamps)l.bulb.material.emissive.copy(c.accent);
 for(const g of gantries)g.strip.material.emissive.copy(c.accent);
 for(const b of buildings){b.mesh.material.color.copy(c.building).lerp(tmpColor.set(0xffffff),.55);
  b.roof.material.emissive.copy(c.accent)}
 for(const tr of pools.train)tr.bodyMat.color.copy(c.trainA);
 hemi.color.copy(c.skyBot).lerp(tmpColor.set(0xffffff),.45);
 dirLight.color.copy(c.sun).lerp(tmpColor.set(0xffffff),.35);
}

let speedLines=null,speedLineData=[];
function buildSpeedLines(){
 const N=44,pos=new Float32Array(N*6);
 for(let i=0;i<N;i++){speedLineData.push({x:(Math.random()<.5?-1:1)*(2.6+Math.random()*3.4),
  y:.4+Math.random()*3.6,z:-Math.random()*46,len:1.2+Math.random()*2.2})}
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
 speedLines=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0xbfefff,transparent:true,opacity:0}));
 speedLines.frustumCulled=false;scene.add(speedLines);
}
function updateSpeedLines(dt,intensity,worldSpeed){
 if(!speedLines)return;
 speedLines.material.opacity+= (clampNum(intensity,0,1)*.5-speedLines.material.opacity)*Math.min(1,dt*5);
 const pos=speedLines.geometry.attributes.position;
 for(let i=0;i<speedLineData.length;i++){const d=speedLineData[i];
  d.z+=(worldSpeed*1.9+14)*dt;
  if(d.z>7){d.z=-46-Math.random()*8;d.x=(Math.random()<.5?-1:1)*(2.6+Math.random()*3.4);d.y=.4+Math.random()*3.6}
  pos.setXYZ(i*2,d.x,d.y,d.z);pos.setXYZ(i*2+1,d.x,d.y,d.z+d.len)}
 pos.needsUpdate=true;
}
function syncWorld(dist,dt,time){
 /* sleepers */
 for(let i=0;i<72;i++){const dz=i*1.9-(dist%1.9);
  dummy.position.set(0,.015,-dz+3);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);
  dummy.updateMatrix();sleeperMesh.setMatrixAt(i,dummy.matrix)}
 sleeperMesh.instanceMatrix.needsUpdate=true;
 for(let i=0;i<16;i++){const dz=i*18-(dist%18);
  dummy.position.set(i%2?3.4:-3.4,-3.9,-dz);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);
  dummy.updateMatrix();pillarMesh.setMatrixAt(i,dummy.matrix)}
 pillarMesh.instanceMatrix.needsUpdate=true;
 /* buildings */
 for(const b of buildings){const seg=13,idx=Math.floor(dist/seg)+b.slot;
  const dz=b.slot*seg-(dist%seg)+4;const r=hash(idx*131+b.side*17);
  const w=6.5+r*4.5,h=9+hash(idx*57)*20,d=7+hash(idx*91)*5;
  const x=b.side*(11.5+hash(idx*33)*5.5);
  b.mesh.position.set(x,h/2-6.6,-dz);b.mesh.scale.set(w,h,d);
  b.mesh.rotation.y=(hash(idx*71)-.5)*.14;
  b.roof.position.set(x,h-6.45,-dz);b.roof.scale.set(w,1,d);b.roof.rotation.y=b.mesh.rotation.y}
 for(const l of lamps){const seg=13,idx=Math.floor(dist/seg)+l.slot;
  const dz=l.slot*seg-(dist%seg)+8;
  l.g.position.set(l.side*5.15,0,-dz)}
 for(const g of gantries){const seg=39;const dz=g.slot*seg-(dist%seg)+16;
  g.g.position.set(0,0,-dz)}
 for(const s of signs){const seg=26,idx=Math.floor(dist/seg)+s.slot;
  const dz=s.slot*seg-(dist%seg)+12;
  s.mesh.position.set(s.side*8.15,4.6+hash(idx*43)*3.4,-dz);
  s.mesh.rotation.y=s.side>0?-.5:.5;
  s.mesh.visible=hash(idx*29)>.18}
 const propCols=[[0xe4572e,0x118ab2],[0x7209b7,0xf72585],[0x06d6a0,0x118ab2],[0x5a189a,0xff8500]];
 for(const p of props){const seg=21,idx=Math.floor(dist/seg)+p.slot;
  const dz=p.slot*seg-(dist%seg)+10;
  p.g.position.set(p.side*7.3,0,-dz);p.g.rotation.y=p.side>0?.1:-.1;
  const cols=propCols[((districtIdx%4)+4)%4];
  p.a.material.color.set(cols[idx%2]);p.b.material.color.set(cols[(idx+1)%2])}
 stars.rotation.y=time*.004;
}
function syncEntities(G,time){
 const counters={train:0,barrier:0,gate:0,crate:0,ramp:0,power:0};
 let coinN=0,coreN=0;
 if(G){for(const e of G.ents){if(e.done)continue;const dz=e.z-G.dist;
   if(dz>105||dz<-9-e.len)continue;
   const x=e.lane*LANE;
   if(e.type==='coin'){if(coinN<240){dummy.position.set(x,e.h+Math.sin(time*4+e.seed)*.07,-dz);
     dummy.rotation.set(Math.PI/2,0,time*4+e.seed);dummy.scale.set(1,1,1);
     dummy.updateMatrix();coinMesh.setMatrixAt(coinN++,dummy.matrix)}continue}
   if(e.type==='core'){if(coreN<48){dummy.position.set(x,e.h+Math.sin(time*3.4+e.seed)*.1,-dz);
     dummy.rotation.set(time*2.4+e.seed,time*3.1,0);
     const s=1+Math.sin(time*5+e.seed)*.14;dummy.scale.set(s,s*1.35,s);
     dummy.updateMatrix();coreMesh.setMatrixAt(coreN++,dummy.matrix)}continue}
   const pool=pools[e.type];if(!pool)continue;
   const item=pool[counters[e.type]++];if(!item)continue;
   item.g.visible=true;
   if(e.type==='train'){
     const len=e.len;
     item.g.position.set(x,0,-dz-len/2);
     item.body.scale.z=len;item.roof.scale.z=len+.15;item.skirt.scale.z=len;item.stripe.scale.z=len;
     for(const wm of item.wins){wm.scale.x=len;wm.material.map.repeat.set(Math.max(1,len/4.4),1)}
     item.cab.position.z=len/2+.03;
     item.wheels.forEach(function(wh,i){wh.position.z=(i%2?1:-1)*(len/2-1.1)});
   }else if(e.type==='ramp'){
     item.g.position.set(x,0,-dz);
   }else if(e.type==='crate'){
     item.g.position.set(x,0,-dz);item.top.visible=(e.stack||1)>1;
     item.g.rotation.y=e.seed;
   }else if(e.type==='power'){
     item.g.position.set(x,e.h+Math.sin(time*3+e.seed)*.12,-dz);
     item.ring.rotation.z=time*2.6;
     item.orb.material.emissive.set(item.cols[e.kind]);
     item.ring.material.color.set(item.cols[e.kind]);
     item.spr.material.map=item.tex[e.kind];
   }else{
     item.g.position.set(x,0,-dz);
     if(e.type==='barrier'&&item.lamp)
      item.lamp.material.emissiveIntensity=1.6+Math.sin(time*7+e.seed)*1.1;
   }
 }}
 coinMesh.count=coinN;coreMesh.count=coreN;
 coinMesh.instanceMatrix.needsUpdate=true;coreMesh.instanceMatrix.needsUpdate=true;
 for(const type in counters){const pool=pools[type];
  for(let i=counters[type];i<pool.length;i++)pool[i].g.visible=false}
}
/* ---- v3.0 procedural gait + blended pose system ---- */
let animPhase=0,poseCur=null,rollSpin=0,crashT=0,stumbleT=0,prevDrone=0;
function blankPose(){return{hipY:1.0,hipRX:0,hipRY:0,hipRZ:0,spineRX:.16,spineRY:0,spineRZ:0,
 headRX:-.1,headRY:0,shLX:0,shLZ:.14,elLX:-.9,shRX:0,shRZ:-.14,elRX:-.9,
 thighLX:0,kneeLX:.15,ankleLX:0,thighRX:0,kneeRX:.15,ankleRX:0}}
function runPose(p,speed,lean){
 const s=Math.sin(p),c=Math.cos(p);
 const amp=clampNum(.82+speed*.012,.82,1.02);
 const leg=function(ph){const sn=Math.sin(ph);
  return{thigh:sn*amp-.06,
   knee:.14+1.28*Math.pow(Math.max(0,Math.sin(ph-Math.PI/2)),1.35)+.22*Math.max(0,-sn)*Math.max(0,-Math.cos(ph)),
   ankle:.62*Math.pow(Math.max(0,sn),3)-.34*Math.max(0,Math.sin(ph-Math.PI/2))+.08}};
 const arm=function(ph){const sn=Math.sin(ph);
  return{sh:sn*.8,el:-.82-.5*Math.max(0,-sn)+.18*Math.max(0,sn)}};
 const L=leg(p),R=leg(p+Math.PI),aL=arm(p+Math.PI),aR=arm(p);
 return{hipY:1.0+.055*(.5-.5*Math.cos(2*p))+.02,
  hipRX:.10,hipRY:s*.15,hipRZ:c*.055-lean*.5,
  spineRX:.15+clampNum(speed-11,0,15)*.006,spineRY:-s*.12,spineRZ:-lean*.35,
  headRX:-.16,headRY:s*.05,
  shLX:aL.sh,shLZ:.16+lean*.4,elLX:aL.el,
  shRX:aR.sh,shRZ:-.16+lean*.4,elRX:aR.el,
  thighLX:L.thigh,kneeLX:L.knee,ankleLX:L.ankle,
  thighRX:R.thigh,kneeRX:R.knee,ankleRX:R.ankle};
}
function blendPose(a,b,t){const o={};for(const k in a)o[k]=a[k]+(b[k]-a[k])*t;return o}
function animatePlayer(G,dt,time,menuMode,profileMode){
 const def=runnerDefSafe();applyRunner(def,boardDefSafe());
 const inGame=!!G;
 const laneX=profileMode?0:(inGame?G.laneX:.42+Math.sin(time*.55)*.18);
 const y=inGame?G.y:0;
 const rolling=inGame&&G.rolling>0;
 const boosting=inGame&&G.fx&&G.fx.boost>0;
 const jumping=inGame&&G.y>.06&&!G.roof&&!boosting;
 const over=inGame&&G.state==='over';
 const won=over&&G.finished;
 const speed=inGame?G.speed:11;
 const lean=inGame?(G.lean||0):0;
 /* gait phase tied to ground speed (anti-skate) */
 const slowF=inGame&&G.pulseT>0?.42:1;
 if(!over&&!rolling)animPhase+=dt*(inGame?(7.2+speed*.6)*slowF:11.2);
 const p=animPhase;
 /* landing absorption */
 if(prevVy<-4&&y<=.01&&prevY>.01){landSquash=1;
  for(let i=0;i<14;i++)spawnParticle(laneX*LANE+(Math.random()-.5)*.7,.08,.25,'#b8a8e8',2.4,.8)}
 prevVy=inGame?G.vy:0;prevY=y;
 landSquash=Math.max(0,landSquash-dt*5.2);
 /* stumble trigger */
 const droneAmt=inGame?G.drone:.55;
 if(inGame&&droneAmt>.85&&prevDrone<=.85&&G.state==='run')stumbleT=1;
 prevDrone=droneAmt;stumbleT=Math.max(0,stumbleT-dt*1.7);
 /* ---- target pose ---- */
 let target;
 if(profileMode){
   target=runPose(p,10.5,0);
   target.spineRX=.07;target.headRX=-.05;
 }else if(over&&!won){
   crashT=Math.min(1,crashT+dt*2.6);
   target={hipY:.42,hipRX:0,hipRY:.25,hipRZ:.1,spineRX:.5,spineRY:.2,spineRZ:.15,
    headRX:.45,headRY:.3,shLX:-2.4,shLZ:.9,elLX:-.3,shRX:.7,shRZ:-1.0,elRX:-.5,
    thighLX:-.35,kneeLX:.75,ankleLX:.4,thighRX:.45,kneeRX:.35,ankleRX:.55};
 }else if(won){
   const b=Math.abs(Math.sin(time*6));
   target={hipY:1.0+b*.16,hipRX:-.05,hipRY:0,hipRZ:0,spineRX:-.1,spineRY:0,spineRZ:0,
    headRX:-.28,headRY:0,shLX:-2.9,shLZ:.45,elLX:-.25,shRX:-2.9,shRZ:-.45,elRX:-.25,
    thighLX:-.25,kneeLX:.4,ankleLX:.5,thighRX:.2,kneeRX:.3,ankleRX:.5};
 }else if(rolling){
   target={hipY:.58,hipRX:0,hipRY:0,hipRZ:0,spineRX:.85,spineRY:0,spineRZ:0,
    headRX:.5,headRY:0,shLX:-1.7,shLZ:.3,elLX:-1.9,shRX:-1.7,shRZ:-.3,elRX:-1.9,
    thighLX:-2.0,kneeLX:2.25,ankleLX:.5,thighRX:-1.75,kneeRX:2.3,ankleRX:.5};
 }else if(boosting){
   target={hipY:1.02,hipRX:.3,hipRY:0,hipRZ:-lean*.4,spineRX:.38,spineRY:0,spineRZ:-lean*.3,
    headRX:-.32,headRY:0,shLX:.85,shLZ:.3,elLX:-.2,shRX:.85,shRZ:-.3,elRX:-.2,
    thighLX:.3,kneeLX:.22,ankleLX:.65,thighRX:.42,kneeRX:.3,ankleRX:.65};
 }else if(jumping){
   const rise=clampNum(G.vy/8.6,-1,1);
   if(rise>0){ /* takeoff / rising: front knee drive, arms reach */
     target={hipY:1.0,hipRX:.02,hipRY:.1,hipRZ:-lean*.45,spineRX:.1,spineRY:-.08,spineRZ:-lean*.3,
      headRX:-.2,headRY:0,shLX:-2.55,shLZ:.5,elLX:-.35,shRX:-1.5,shRZ:-.65,elRX:-.7,
      thighLX:-1.25,kneeLX:1.85,ankleLX:.25,thighRX:.72,kneeRX:.42,ankleRX:.7};
   }else{ /* falling: prepare landing */
     target={hipY:.98,hipRX:.08,hipRY:0,hipRZ:-lean*.45,spineRX:.22,spineRY:0,spineRZ:-lean*.3,
      headRX:-.12,headRY:0,shLX:-.7,shLZ:.85,elLX:-.45,shRX:-.7,shRZ:-.85,elRX:-.45,
      thighLX:-.55,kneeLX:.85,ankleLX:-.15,thighRX:-.3,kneeRX:.7,ankleRX:-.1};
   }
 }else{
   target=runPose(p,speed,lean);
   if(inGame&&G.roof){target.hipY=1.0}
   if(stumbleT>0){const f=stumbleT;
     const flail={hipY:.93,hipRX:-.28,hipRY:.3,hipRZ:.22,spineRX:-.34,spineRY:.35,spineRZ:.3,
      headRX:.3,headRY:-.4,shLX:-2.7,shLZ:1.1,elLX:-.4,shRX:-.4,shRZ:-1.25,elRX:-1.6,
      thighLX:-.7,kneeLX:1.1,ankleLX:.3,thighRX:.55,kneeRX:.5,ankleRX:.5};
     target=blendPose(target,flail,Math.min(1,f*1.4))}
   if(inGame&&G.pulseT>0){target.shLZ+=.55;target.shRZ-=.55;target.hipY+=.1;target.spineRX-=.12}
 }
 if(!over)crashT=0;
 /* landing crouch overlay */
 if(landSquash>0&&!rolling){const s=landSquash;
   target.hipY-=.17*s;target.thighLX-=.5*s;target.thighRX-=.42*s;
   target.kneeLX+=.85*s;target.kneeRX+=.8*s;target.spineRX+=.3*s;
   target.shLX-=.5*s;target.shRX-=.5*s}
 /* ---- smooth blend (no pops) ---- */
 if(!poseCur)poseCur=target;
 const k=1-Math.exp(-dt*(rolling?20:15));
 for(const key in target)poseCur[key]+=(target[key]-poseCur[key])*k;
 const P=poseCur;
 /* roll spin overlay */
 if(rolling){rollSpin=Math.min(1,rollSpin+dt/.62)}else rollSpin=0;
 const rollAngle=rolling?-Math.PI*2*(rollSpin*rollSpin*(3-2*rollSpin)):0;
 /* ---- apply ---- */
 const build=parts.buildScale||1;
 player.position.set(laneX*LANE,y+(inGame&&G.pulseT>0?.12:0),0);
 player.rotation.y=profileMode?Math.PI+Math.sin(time*.55)*.68:(menuMode?Math.sin(time*.55)*.22:-lean*.35);
 player.rotation.x=over&&!won?-crashT*1.32:0;
 const squash=1-landSquash*.13;
 player.scale.set(build*(1+landSquash*.06),build*squash,build);
 parts.hips.position.y=P.hipY;
 parts.hips.rotation.set(P.hipRX+rollAngle,P.hipRY,P.hipRZ);
 parts.spine.rotation.set(P.spineRX,P.spineRY,P.spineRZ);
 parts.head.rotation.set(P.headRX,P.headRY,0);
 const aL=parts.arms[0],aR=parts.arms[1],lL=parts.legs[0],lR=parts.legs[1];
 aL.sh.rotation.set(P.shLX,0,P.shLZ);aL.el.rotation.x=P.elLX;
 aR.sh.rotation.set(P.shRX,0,P.shRZ);aR.el.rotation.x=P.elRX;
 lL.hip.rotation.x=P.thighLX;lL.knee.rotation.x=P.kneeLX;lL.ankle.rotation.x=P.ankleLX;
 lR.hip.rotation.x=P.thighRX;lR.knee.rotation.x=P.kneeRX;lR.ankle.rotation.x=P.ankleRX;
 /* hair / scarf secondary motion */
 if(parts.ponytail){parts.ponytail.rotation.x=.55+Math.sin(p-Math.PI/2)*.34+(boosting?.8:0);
  parts.ponytail.rotation.z=Math.sin(p)*.16-lean*.5}
 parts.scarf.rotation.x=.72+Math.sin(p*.5)*.18+(boosting?.6:0);
 parts.packCore.rotation.y=time*3.2;
 parts.board.position.y=.06+Math.sin(time*6)*.025;
 parts.board.rotation.z=-lean*.5;
 parts.board.visible=!profileMode;
 shieldBubble.visible=!!(inGame&&G.fx&&G.fx.shield>0);
 if(shieldBubble.visible){const s=1+Math.sin(time*6)*.05;shieldBubble.scale.set(s,s*1.12,s)}
 flame.visible=!!boosting;
 if(flame.visible)flame.scale.set(1,.85+Math.random()*.5,1);
 const pulse=inGame&&G.pulseT>0;
 pulseRings.forEach(function(r,i){r.visible=!!pulse;
  if(pulse){const s=1+Math.sin(time*10-i*1.4)*.14;r.scale.set(s,s,s);r.rotation.z=time*2.2+i}});
 blobShadow.position.set(laneX*LANE,(inGame&&G.roof?2.86:.03),0);
 const shScale=1-Math.min(.55,y/7);blobShadow.scale.set(shScale,shScale*1.35,1);
 blobShadow.material.opacity=.36*shScale;
 /* trail particles */
 if(!profileMode&&(!inGame||G.state==='run')&&Math.random()<.75)
  spawnParticle(laneX*LANE+(Math.random()-.5)*.4,y+.14,.65,trailColor,.5,.7);
 if(boosting)for(let i=0;i<3;i++)
  spawnParticle(laneX*LANE+(Math.random()-.5)*.5,y+.25,.8,'#ff8500',1,0);
 /* drone */
 drone.visible=!profileMode&&(droneAmt>.02||!inGame);
 if(drone.visible){
  const dx=inGame?laneX*LANE-2.7*droneAmt-1.1:3.4+Math.sin(time*.8)*.5;
  const dy=inGame?2.5+droneAmt*1.5+Math.sin(time*5)*.14:3.5+Math.sin(time*1.7)*.3;
  const dz=inGame?2.6-droneAmt*1.7:-8.5;
  drone.position.set(dx,dy,dz);
  drone.lookAt(laneX*LANE,1.4,0);
  const s=inGame?.75+droneAmt*.65:.8;drone.scale.set(s,s,s);
  drone.userData.eye.material.emissive.set(inGame&&droneAmt>.55?0xff2e4d:0xffd166);
  for(const r of droneRotors)r.rotation.y+=dt*46;
 }
 player.visible=!(inGame&&G.invuln>0&&stumbleT<=0&&Math.floor(G.time*14)%2===0);
}
let _runnerDef=null,_boardDef=null;
function runnerDefSafe(){return _runnerDef||{id:'velora',jacket:'#ff2e7e',color:'#ff2e7e',pants:'#23235f',skin:'#c68642',hair:'#241432'}}
function boardDefSafe(){return _boardDef||{color:'#ffd166'}}
function updateParticles(dt,worldSpeed){
 const pos=particlePts.geometry.attributes.position;
 for(let i=0;i<particleData.length;i++){const p=particleData[i];
  if(p.t<p.life){p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy-=3.4*dt;p.z+=(p.vz+worldSpeed*.55)*dt;
   if(p.t>=p.life)p.y=-10}
  pos.setXYZ(i,p.x,p.y,p.z)}
 pos.needsUpdate=true;
 particlePts.geometry.attributes.color.needsUpdate=true;
}
function frame(state){
 if(failed)return;
 if(!ready){init(state);if(!ready)return}
 const dt=Math.min(.05,state.dt||.016);clockT+=dt;
 const G=state.G,menuT=state.menuT;const profileMode=!!state.profile;
 _runnerDef=state.runner;_boardDef=state.board;
 const inGame=!!G&&(G.state==='run'||G.state==='count'||G.state==='pause'||G.state==='over'||G.state==='tut');
 const dist=inGame?G.dist:menuT*(profileMode?2.2:7.5);
 const di=inGame?G.district:Math.floor(menuT/9)%4;
 if(di!==districtIdx)setDistrict(state.districts[di],di,false);
 if(curPalette&&targetPalette)applyPalette(Math.min(1,dt*1.7));
 syncWorld(dist,dt,clockT);
 syncEntities(inGame&&!profileMode?G:null,clockT);
 if(state.freezePhase!=null)animPhase=state.freezePhase;
 animatePlayer(inGame?G:null,dt,clockT,!inGame,profileMode);
 updateSpeedLines(dt,profileMode?0:(inGame&&G.state==='run'?clampNum((G.speed-13)/13,0,1)+(G.pulseT>0?.7:0)+(G.fx.boost>0?.6:0):0),
  inGame?G.speed:7.5);
 /* game particles from logic layer */
 if(inGame&&G.parts){for(const p of G.parts){if(!p._s){p._s=true;
   spawnParticle(p.x*LANE,p.y+.5,-p.z,p.color,2.2,2.6)}}}
 updateParticles(dt,inGame&&G.state==='run'?G.speed:7.5);
 /* camera */
 let tx,ty,tz,lookX,lookY,lookZ=-16,fovT=62;
 if(inGame){
  const boost=G.fx&&G.fx.boost>0;
  tx=G.laneX*LANE*.58;ty=4.55+G.y*.34+(boost?1.15:0);tz=8.0;
  lookX=G.laneX*LANE*.82;lookY=1.42+G.y*.4;
  fovT=G.pulseT>0?54:62+clampNum((G.speed-11)/15,0,1)*9+(boost?5:0);
  if(G.state==='count'){const k=Math.min(1,G.countT/2.2);tz=lerpNum(13.5,8.0,k);ty=lerpNum(7.4,4.55,k)}
  if(G.state==='over'){tz=9.8;ty=5.6}
 }else if(profileMode){
  tx=Math.sin(menuT*.45)*1.15;ty=1.82+Math.sin(menuT*.7)*.12;tz=5.7;
  lookX=0;lookY=1.08;lookZ=0;fovT=46;
 }else{
  tx=-1.05+Math.sin(menuT*.3)*.5;ty=2.55+Math.sin(menuT*.5)*.22;tz=7.1;
  lookX=.55;lookY=1.28;lookZ=-6;fovT=55;
 }
 if(state.view==='side'){tx=7.6;ty=1.7;tz=.4;lookX=0;lookY=1.05;lookZ=0;fovT=42}
 const lag=(profileMode||state.view==='side')?1:1-Math.exp(-dt*7);
 camX+=(tx-camX)*lag;camY+=(ty-camY)*lag;
 camera.position.x=camX;camera.position.y=camY;
 camera.position.z+=(tz-camera.position.z)*lag;
 if(inGame&&G.shake>0){camera.position.x+=(Math.random()-.5)*.55*G.shake;
  camera.position.y+=(Math.random()-.5)*.4*G.shake}
 camera.lookAt(lookX,lookY,lookZ);
 fovCur+=(fovT-fovCur)*Math.min(1,dt*4.5);
 if(Math.abs(camera.fov-fovCur)>.05){camera.fov=fovCur;camera.updateProjectionMatrix()}
 dirLight.position.set(camX-14,26,8);dirLight.target.position.set(camX,0,-14);
 /* pulse vignette overlay */
 const fx=document.getElementById('pulseFx');
 if(fx)fx.style.opacity=(inGame&&G.pulseT>0)?.85:0;
 /* adaptive quality */
 if(quality==='auto'&&inGame&&G.state==='run'){
  frameEma=frameEma*.94+(dt*1000)*.06;
  if(++frameN>110){frameN=0;
   if(frameEma>27){if(shadowOn){shadowOn=false;dirLight.castShadow=false}
    else if(pixelCap>1){pixelCap=Math.max(1,pixelCap-.3);applySize()}}
   else if(frameEma<17.5&&pixelCap<1.35){pixelCap=Math.min(1.35,pixelCap+.15);applySize()}}}
 renderer.render(scene,camera);
}
function clampNum(v,a,b){return v<a?a:v>b?b:v}
function lerpNum(a,b,t){return a+(b-a)*t}
function applySize(){
 if(!renderer)return;
 const cap=quality==='low'?1:quality==='high'?2:pixelCap;
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,cap));
 renderer.setSize(innerWidth,innerHeight);
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
function init(state){
 try{
  if(typeof THREE==='undefined')throw new Error('three missing');
  const canvas=document.getElementById('game');
  renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.24;
  canvas.addEventListener('webglcontextlost',function(e){e.preventDefault();showFallback()});
  makeTextures();buildWorld();camera.position.set(0,4.55,8.0);camX=0;camY=4.55;
  setDistrict(state.districts[0],0,true);
  quality=state.quality||'auto';applySize();ready=true;
 }catch(err){failed=true;showFallback()}
}
function showFallback(){
 const el=document.getElementById('glFallback');if(el)el.style.display='flex';
}
window.Velora3D={frame:frame,debug:function(){return{pos:player?player.position.toArray():null,scale:player?player.scale.toArray():null,visible:player?player.visible:null,pose:poseCur,phase:animPhase,hipsY:parts.hips?parts.hips.position.y:null,ready:ready,failed:failed,cam:camera?camera.position.toArray():null,fov:camera?camera.fov:null}},
 resize:function(q){if(q)quality=q;applySize()},
 setQuality:function(q){quality=q;shadowOn=q!=='low';
  if(dirLight)dirLight.castShadow=shadowOn;applySize()},
 stats:function(){return{ready:ready,failed:failed,pixelCap:pixelCap,shadowOn:shadowOn,
  frameEma:Math.round(frameEma*10)/10,
  drawCalls:renderer?renderer.info.render.calls:0,
  triangles:renderer?renderer.info.render.triangles:0}}};
})();
