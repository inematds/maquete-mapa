import * as T from 'three';
const json=async path=>(await fetch(path)).json();
const F=await json('ficha.json'), map=await json('dados/mapa.json');
const {predio:P,marca:M,terreno_m:lot}=F, C=P.cores, R=P.telhado;
const W=P.frente_m,D=P.fundo_m,H=P.altura_andar_m,G=P.terreo.altura_m,N=P.andares;
const rad=Math.PI/180, mix=T.MathUtils.lerp, col=x=>new T.Color(x);
const blend=(a,b,f)=>'#'+col(a).lerp(col(b),f).getHexString();
function ease(a,b,t){let x=T.MathUtils.clamp((t-a)/(b-a),0,1);return x*x*(3-2*x)}
const font=(size,w=500)=>w+' '+size+'px "'+M.fonte+'", Sora';
await Promise.all([350,500,600,700].map(w=>document.fonts.load(font(80,w))));
function canvas(w,h){let a=document.createElement('canvas');a.width=w;a.height=h;return a}
const L=1080,A=1920,screen=canvas(L,A),ctx=screen.getContext('2d');
document.body.append(screen);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(L,A,false);renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,L/A,6,700);
scene.background=col(M.fundo);
scene.fog=new T.FogExp2(M.fundo,.004);
const sun=new T.DirectionalLight(blend(M.texto,M.destaque,.31),3.1);
sun.position.set(-44,37,31);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-34,right:34,top:36,bottom:-30,near:1,far:130});
sun.shadow.normalBias=.022;sun.shadow.bias=-.00012;sun.shadow.radius=3;
const rim=new T.DirectionalLight(blend(M.texto,C.vidro,.32),1.46);rim.position.set(22,24,-32);
scene.add(rim,sun,new T.HemisphereLight(blend(M.texto,C.vidro,.24),C.parede,2.13));
function put(parent,obj,x=0,y=0,z=0){parent.add(obj);obj.position.set(x,y,z);return obj}
const group=(...a)=>put(a[0],new T.Group(),...a.slice(1));
const materials=new Map(),cube=new T.BoxGeometry();
function mat(color){
 if(typeof color!=='string')return color;
 if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.68}));
 return materials.get(color)
}
function mesh(parent,geometry,m,...pos){
 const o=put(parent,new T.Mesh(geometry,mat(m)),...pos);
 o.castShadow=o.receiveShadow=true;return o
}
function box(p,m,x,y,z,w,h,d){const o=mesh(p,cube,m,x,y,z);o.scale.set(w,h,d);return o}
function texture(a){let t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
function plane(parent,m,w,d,y){
 const o=put(parent,new T.Mesh(new T.PlaneGeometry(w,d),m),0,y,0);
 o.rotation.x=-Math.PI/2;o.receiveShadow=true;return o
}
const site=group(scene);site.rotation.y=P.giro_graus*rad;
const ink=M.fundo, chalk=M.texto,gold=M.destaque;
let seed=21;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
// Mapa em metros. As divisões internas são uma trama gráfica.
function streets(labels){
 const a=canvas(4096,4096),c=a.getContext('2d'),s=4096/180;
 c.translate(2048,2048);c.scale(s,s);c.fillStyle=M.chao;c.fillRect(-90,-90,180,180);
 if(!labels){
 c.save();c.rotate(-.095);
 for(let x=-100;x<100;x+=9)for(let z=-100;z<100;z+=12){
   c.fillStyle=blend(M.chao,ink,.03+random()*.19);
   c.fillRect(x,z,8.83,11.84);
   c.strokeStyle=blend(M.chao,C.parede,.11);c.lineWidth=.075;
   c.strokeRect(x+.8,z+.8,7.2,10.2);
 }
 c.restore();
 }else c.clearRect(-90,-90,180,180);
 const roads=map.ruas.filter(r=>r.pontos.some(([x,z])=>Math.hypot(x,z)<180));
 c.lineCap=c.lineJoin='round';
 if(!labels)for(const [extra,color] of [[1.45,M.chao],[.36,blend(M.chao,C.parede,.42)],[0,blend(M.chao,ink,.57)]]){
   for(const r of roads){
    c.beginPath();for(const v of r.pontos)c.lineTo(...v);
    c.lineWidth=r.largura*.65+extra;c.strokeStyle=color;c.stroke()
   }
 }
 for(const r of roads){
  c.beginPath();for(const v of r.pontos)c.lineTo(...v);
  c.lineWidth=.065;c.strokeStyle=blend(M.chao,C.parede,.4);c.setLineDash([1.1,.75]);c.stroke();c.setLineDash([]);
  if(!labels||!r.nome)continue;
  for(let i=1;i<r.pontos.length;i++){
   const [x,z]=r.pontos[i-1],[u,v]=r.pontos[i],len=Math.hypot(u-x,v-z);
   if(len<33)continue;
   const k=T.MathUtils.clamp(-(x*(u-x)+z*(v-z))/len**2,15/len,1-15/len);
   if(Math.hypot(mix(x,u,k),mix(z,v,k))>30)continue;
   c.save();c.translate(mix(x,u,k),mix(z,v,k));c.rotate(Math.atan2(v-z,u-x)+(u<x?Math.PI:0));
   c.scale(.01,.01);c.font=font(168,500);c.textAlign='center';c.textBaseline='middle';
   c.fillStyle=blend(M.chao,ink,.57);c.fillRect(-1350,-120,2700,240);
   c.fillStyle=blend(C.estrutura,M.chao,.28);c.fillText(r.nome,0,0,2530);c.restore()
  }
 }
 c.globalCompositeOperation='destination-in';
 const fade=c.createRadialGradient(0,0,33,0,0,88);fade.addColorStop(0,chalk);fade.addColorStop(1,chalk+'00');
 c.fillStyle=fade;c.fillRect(-90,-90,180,180);
 return texture(a)
}
plane(scene,new T.MeshLambertMaterial({map:streets(false),transparent:true}),180,180,0);
const streetNames=new T.MeshLambertMaterial({map:streets(true),transparent:true,depthWrite:false});
plane(scene,streetNames,180,180,.014).renderOrder=1;
const lw=lot.frente,ld=lot.fundo;
const base=box(site,blend(M.chao,C.parede,.12),0,.015,0,lw,.03,ld);base.castShadow=false;
const border=new T.MeshBasicMaterial({color:gold});
for(let side of [-1,1]){
 for(let i=0;i<24;i++)box(site,border,(i-11.5)*lw/24,.045,side*ld/2,lw/36,.02,.095);
 for(let i=0;i<20;i++)box(site,border,side*lw/2,.045,(i-9.5)*ld/20,.095,.02,ld/30)
}
const label=canvas(2048,512),lc=label.getContext('2d');
lc.fillStyle=chalk;lc.textAlign='center';lc.textBaseline='middle';lc.font=font(326,500);lc.fillText(F.nome,1024,263,1930);
const nameMat=new T.MeshBasicMaterial({map:texture(label),transparent:true,depthWrite:false});
plane(site,nameMat,lw*.94,lw*.235,.066).position.z=-ld*.30;
const ring=(radius,width,m)=>{let o=put(site,new T.Mesh(new T.RingGeometry(radius-width,radius,128),m),0,.075,ld*.255);o.rotation.x=-Math.PI/2;return o};
const target=new T.MeshBasicMaterial({color:chalk,transparent:true});
ring(1.55,.16,target);ring(.44,.43,target);
const wave=new T.MeshBasicMaterial({color:gold,transparent:true,depthWrite:false}),pulse=ring(1,.064,wave);
const pin=group(site),enamel=new T.MeshStandardMaterial({color:gold,emissive:gold,emissiveIntensity:.35,roughness:.27,metalness:.22});
const outline=[[0,0],[.06,.02],[.23,.54],[.59,1.23],[1.04,1.96]];
for(let i=-32;i<=90;i+=2)outline.push([1.25*Math.cos(i*rad),2.65+1.25*Math.sin(i*rad)]);
mesh(pin,new T.LatheGeometry(outline.map(v=>new T.Vector2(...v)),64),enamel);
mesh(pin,new T.CylinderGeometry(.56,.56,.18,48),ink,0,2.65,1.19).rotation.x=Math.PI/2;
mesh(pin,new T.TorusGeometry(.56,.056,10,48),C.estrutura,0,2.65,1.29);
// Fachada modular
const frame=C.estrutura,wood=C.madeira,metal=C.telhado,wall=C.parede;
const dark=blend(wood,ink,.52),leaf=blend(C.vidro,gold,.19);
const glassCanvas=canvas(64,512),gc=glassCanvas.getContext('2d'),grad=gc.createLinearGradient(0,0,0,512);
for(let [u,k] of [[0,.54],[.42,.19],[.58,.09],[.59,.035],[1,0]])grad.addColorStop(u,blend(C.vidro,frame,k));
gc.fillStyle=grad;gc.fillRect(0,0,64,512);
const gt=texture(glassCanvas);const glass=new T.MeshStandardMaterial({map:gt,emissiveMap:gt,emissive:frame,emissiveIntensity:.37,roughness:.23,metalness:.22});
const rail=new T.MeshStandardMaterial({color:C.vidro,transparent:true,opacity:.44,roughness:.28,depthWrite:false});
const shrub=new T.IcosahedronGeometry(1,1);
function plants(p,x,y,z,w){
 box(p,wall,x,y+.16,z,w,.32,.47);
 for(let j=0;j<5;j++){
  let o=mesh(p,shrub,j%2?leaf:blend(leaf,ink,.27),x+w*(j-2)*.185,y+.39,z);
  o.scale.set(w*.16,.17+random()*.2,.23);o.rotation.y=j
 }
}
const garden=group(site);
const shade=canvas(256,256),sc=shade.getContext('2d'),soft=sc.createRadialGradient(128,128,0,128,128,128);
soft.addColorStop(0,ink+'dc');soft.addColorStop(1,ink+'00');sc.fillStyle=soft;sc.fillRect(0,0,256,256);
const ao=new T.MeshBasicMaterial({map:texture(shade),transparent:true,depthWrite:false});
plane(garden,ao,W*1.67,D*1.83,.043);
for(const side of [-1,1]){
 for(const z of [-.33,.06,.31]){
  const x=side*(W+lw)/4,tree=group(garden,x,.05,z*ld);
  const size=.78+random()*.38;
  plane(tree,ao,4,4,.01);
  mesh(tree,new T.CylinderGeometry(.084,.14,1.9,8),dark,0,.95,0);
  for(let j=0;j<7;j++){
   const a=j*2.4,rr=j===0?0:.53;
   const o=mesh(tree,shrub,blend(leaf,C.parede,random()*.19),rr*Math.sin(a),j===0?2.95:2.2+random()*.32,rr*Math.cos(a));
   o.scale.set(.76,.93,.76);o.rotation.y=a
  }
  tree.scale.setScalar(size)
 }
 for(let j=0;j<4;j++)box(garden,wall,side*W*.089,.061,D/2+2.6+j*.59,W*.175,.055,.53)
}
const floors=[];
function floor(i,h){
 const p=group(site);floors.push({p,h});
 const lobby=i===0,vitrine=lobby&&P.terreo.tipo==='vitrine';
 box(p,wall,0,h/2,0,W-.12,h,D-.12);
 for(let j=0;j<4;j++){
  const side=j%2,w=side?D:W,d=side?W:D,n=side?P.janelas_por_andar_lado:P.janelas_por_andar_frente;
  const face=group(p);face.rotation.y=j*Math.PI/2;
  const facade=group(face,0,0,d/2),bay=(w-.6)/n;
  const balcony=!lobby&&P.sacadas&&!side;
  for(let k=0;k<n;k++){
   const b=group(facade,(k-(n-1)/2)*bay,0,0);
   const bw=bay*(vitrine?.94:side?.54:.76),bottom=side&&!lobby?.68:.13,top=h-.33;
   box(b,metal,0,(bottom+top)/2,0,bw+.14,top-bottom+.12,.16);
   box(b,glass,0,(bottom+top)/2,.098,bw,top-bottom,.06);
   box(b,metal,0,(bottom+top)/2,.15,.065,top-bottom,.08);
   if(vitrine)box(b,metal,0,h*.74,.15,bw,.09,.09);
   if(!side&&!lobby){
    const sign=k<n/2?-1:1;
    for(let l=0;l<6;l++)box(b,l%2?wood:blend(wood,wall,.13),sign*(bay*.5-.1-l*.135),h/2,.22,.104,h-.23,.26);
   }
   if(side&&!lobby)box(b,frame,0,bottom-.09,.12,bw+.4,.14,.43);
   if(balcony){
    box(b,rail,0,.71,1.11,bay-.03,.86,.04);
    for(let x of [-.5,0,.5])box(b,metal,x*bay,.68,1.11,.045,1,.055);
    if((i+k)%3===0)plants(b,0,.2,.73,bay*.53)
   }
  }
  for(const sign of [-1,1])box(facade,frame,sign*(w/2-.15),h/2,.07,.28,h,.32);
  if(balcony){
   box(facade,frame,0,.075,.6,w+.12,.19,1.48);
   box(facade,metal,0,1.18,1.11,w-.54,.065,.085);
   for(const s of [-1,1])box(facade,frame,s*(w/2-.15),h/2,.64,.26,h,1.36);
  }
 }
 box(p,frame,0,h-.1,0,W+.46,.2,D+.46);
 if(lobby){
  box(p,dark,0,h-.27,0,W+1.4,.25,D+2.9);
  box(p,wood,0,h-.17,0,W+1.5,.17,D+3);
  for(let s of [-1,1]){
   box(p,wood,s*W*.245,h/2,D/2+.48,.42,h,.95);
   plants(p,s*W*.37,0,D/2+.79,W*.195)
  }
  if(vitrine){
   const door=group(p,0,0,D/2+.25);
   box(door,metal,0,G*.39,0,W*.23,G*.78,.15);
   for(let s of [-1,1]){
    box(door,glass,s*W*.056,G*.39,.09,W*.106,G*.72,.08);
    box(door,frame,s*.15,G*.37,.21,.048,G*.25,.08)
   }
   box(door,wood,0,G*.79,.41,W*.25,.17,1.08);
   box(door,new T.MeshBasicMaterial({color:blend(gold,chalk,.44)}),0,G*.76,.9,W*.24,.04,.04)
  }
  box(p,frame,0,.09,D/2+.98,W*.4,.18,1.95);
  box(p,wall,0,.045,D/2+2,W*.44,.09,.45)
 }
}
floor(0,G);for(let i=0;i<N;i++)floor(i+1,H);
const roof=group(site),e=R.beiral_m,rh=R.altura_m;
const pitched=/duas|2|gable/i.test(R.tipo);
if(pitched){
 const shape=new T.Shape();shape.moveTo(-W/2,0);shape.lineTo(W/2,0);shape.lineTo(0,rh);shape.closePath();
 mesh(roof,new T.ExtrudeGeometry(shape,{depth:D,bevelEnabled:false}),wood,0,0,-D/2);
 const angle=Math.atan2(rh,W/2),length=(W/2+e)/Math.cos(angle);
 for(let s of [-1,1]){
  const half=group(roof,0,rh,0);half.rotation.z=-s*angle;
  box(half,wood,s*length/2,0,0,length,.3,D+2*e);
  box(half,metal,s*length/2,.18,0,length,.18,D+2*e+.14);
  for(let z=-D/2-e;z<=D/2+e;z+=.56)box(half,metal,s*length/2,.3,z,length,.085,.055);
  for(let z of [-D*.26,D*.26]){
   box(half,metal,s*length*.56,.38,z,2,.19,1.52);
   box(half,glass,s*length*.56,.49,z,1.8,.065,1.34)
  }
 }
 box(roof,metal,0,rh+.21,0,.32,.28,D+2*e+.14);
 for(let i=-8;i<=8;i++){
  const x=i*W/22,h=rh*(1-Math.abs(x)*2/W)-.41;
  if(h>.1){
   box(roof,glass,x,h/2,D/2+.035,W/22-.055,h,.08);
   box(roof,dark,x-W/44,h/2,D/2+.12,.063,h,.16)
  }
 }
}else{
 box(roof,wall,0,rh/2,0,W,rh,D);
 box(roof,metal,0,rh,0,W+2*e,.26,D+2*e)
}
const topY=G+N*H+rh,span=Math.max(W+2*e,D+2*e);
function animate(t){
 const travel=ease(.04,3.65,t),dive=ease(.07,2.13,t);
 const az=mix(2,25,travel)*rad,el=mix(78,16,.72*dive+.28*travel)*rad;
 const width=mix(Math.max(lw*2.15,ld*1.8),Math.max(span*1.72,(topY+5)*1.25),.54*dive+.46*travel);
 const distance=width/(2*Math.tan(cam.fov*rad/2)*cam.aspect);
 const focus=topY*.49*ease(1.05,3.65,t);
 cam.position.set(Math.sin(az)*Math.cos(el)*distance,focus+distance*Math.sin(el),Math.cos(az)*Math.cos(el)*distance);
 cam.lookAt(0,focus,0);cam.setViewOffset(L,A,0,-A*(.025+.065*travel),L,A);
 scene.fog.density=.39/distance;
 streetNames.opacity=1-ease(1.48,2.22,t);nameMat.opacity=1-ease(.84,1.05,t);target.opacity=1-ease(.84,1.09,t);
 let impact=ease(.8,1.37,t);wave.opacity=t<.8?0:1-impact**2;pulse.scale.setScalar(.55+impact*ld*.42);
 garden.visible=t>1.13;garden.scale.y=.12+.88*ease(1.05,1.79,t);
 let y=.06;
 floors.forEach(({p,h},i)=>{
  const u=(t-1.05)*(N+1)/1.91-i;
  p.visible=u>.034;p.position.y=y;p.scale.y=Math.max(.001,ease(0,1.26,u));y+=h*ease(0,1.26,u)
 });
 const cap=ease(2.99,3.49,t);
 roof.visible=cap>.018;roof.position.y=y;roof.scale.y=Math.max(.001,cap);
 pin.visible=t>.42;pin.scale.setScalar(Math.max(.001,ease(.42,.51,t))*(1-.21*travel));
 pin.position.set(0,y+.09+14.5*(1-ease(.46,.8,t))+cap*(rh+.38),ld*(.19*(1-ease(.93,1.52,t))+.012*(1-ease(.42,.78,t))));
 pin.rotation.order='YXZ';pin.rotation.y=az-site.rotation.y;pin.rotation.x=-el*.79;
}
function overlay(t){
 ctx.drawImage(renderer.domElement,0,0);
 const shade=ctx.createLinearGradient(0,0,0,A);
 for(const [v,alpha] of [[0,'ff'],[.15,'ed'],[.26,'c9'],[.35,'00'],[.8,'00'],[1,'e6']])shade.addColorStop(v,ink+alpha);
 ctx.fillStyle=shade;ctx.fillRect(0,0,L,A);
 const vignette=ctx.createRadialGradient(540,1040,400,540,1040,1130);
 vignette.addColorStop(0,ink+'00');vignette.addColorStop(1,ink+'66');ctx.fillStyle=vignette;ctx.fillRect(0,0,L,A);
 function line(text,y,size,w,color,start){
  let a=ease(start,start+.26,t);
  ctx.save();ctx.font=font(size,w);
  ctx.font=font(Math.min(size,size*958/ctx.measureText(text).width),w);
  ctx.globalAlpha=a;ctx.fillStyle=color;ctx.textAlign='center';ctx.shadowColor=ink;ctx.shadowBlur=14;
  ctx.fillText(text,540,y+23*(1-a));ctx.restore()
 }
 line(F.texto.linha1,301,72,350,chalk,.32);
 line(F.texto.linha2,411,94,700,gold,1.31);
 line(F.texto.nota,482,34,400,C.estrutura,1.51);
 line(map.credito,1836,30,400,chalk,-1)
}
window.FILME={duracao:5,fps:30,async foto(t,q=.95){
 animate(t);renderer.render(scene,cam);overlay(t);return screen.toDataURL('image/jpeg',q)
}};
window.PRONTO=true;
