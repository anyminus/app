import * as T from 'three';
import {FPS,SPEED_FACTOR,CUTS as cuts,FRAMES,SHOTS,TRANSITION_FRAMES,smoothstep} from './timeline.mjs';
const W=1920,H=1080;
const specs=[
 ['ЛЮБИМАЯ','ПЕСНЯ','01 / ОТКРОЙ МУЗЫКУ','Любимые песни и исполнители','home'],
 ['НАЙДИ','СВОЮ','02 / ПОИСК','Выбери готовое караоке или создай новое','search'],
 ['МУЗЫКА','ОСТАЁТСЯ','03 / РАЗДЕЛЕНИЕ ЗВУКА','Главный голос — твой',null],
 ['УПРАВЛЯЙ','ВОКАЛОМ','04 / МИКШЕР','Музыка и голос артиста — отдельно','mixer-off'],
 ['ТОНАЛЬНОСТЬ','И ТЕМП','05 / ТВОЙ РИТМ','Подстрой песню под свой голос','mixer'],
 ['ПОЙ','В СВОЁМ РИТМЕ','06 / СИНХРОННЫЙ ТЕКСТ','Следи за словами в такт музыке','lyrics'],
 ['ТВОЯ','СТУДИЯ','07 / КАМЕРА','Караоке и видеозапись в телефоне','camera'],
 ['ТВОЁ','ЗВУЧАНИЕ','08 / НАСТРОЙКИ ЗВУКА','Громкость голоса • эхо • реверберация','settings'],
 ['ЗАПИСЫВАЙ','ВИДЕО','09 / REC','Исполнение, музыка и текст в кадре','record'],
 ['СОЗДАВАЙ','СВОИ КЛИПЫ','10 / ВИДЕО','Сохраняй выступление','result'],
 ['СОХРАНЯЙ','И ДЕЛИСЬ','11 / TELEGRAM','Видео друзьям • Stories с Premium','result'],
 ['ТВОЯ ПЕСНЯ','ТВОЯ СЦЕНА','12 / КУЛЬМИНАЦИЯ','Твой голос. Твоё исполнение.','lyrics'],
 ['AnyMinus','Karaoke','13 / ФИНАЛ','Музыка остаётся. Главный голос — твой.','lyrics']
];
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.setSize(W,H,false);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;document.querySelector('#scene').append(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color('#101019');const cam=new T.PerspectiveCamera(42,W/H,.1,100);cam.position.set(0,0,9.3);
scene.add(new T.AmbientLight(0xc5acff,2.4));const key=new T.DirectionalLight(0xffffff,3.8);key.position.set(-4,6,5);scene.add(key);const rim=new T.PointLight(0x8837f8,90,25);rim.position.set(4,-1,3);scene.add(rim);
const root=new T.Group();scene.add(root);const v=new T.Color('#8837f8'),pink=new T.Color('#e92be7'),lav=new T.Color('#cbb2ff');const loader=new T.TextureLoader();const screens={};
await Promise.all([...new Set(specs.map(s=>s[4]).filter(Boolean))].map(async n=>{let tex=await loader.loadAsync(window.__videoAssets?.[n]||'/video/captures/'+n+'.png');tex.colorSpace=T.SRGBColorSpace;screens[n]=tex;}));
const round=(w,h,r)=>{const s=new T.Shape();let x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s};
const phone=new T.Group();root.add(phone);
const chassis=new T.Mesh(new T.ExtrudeGeometry(round(2.07,4.36,.22),{depth:.13,bevelEnabled:true,bevelSegments:4,steps:1,bevelSize:.045,bevelThickness:.045}),new T.MeshStandardMaterial({color:0x24212f,metalness:.85,roughness:.27}));chassis.position.z=-.12;phone.add(chassis);
const screenMat=new T.MeshBasicMaterial({map:screens.home,toneMapped:false});
const sg=new T.ShapeGeometry(round(1.95,4.22,.15));const uv=sg.attributes.uv;for(let i=0;i<uv.count;i++){uv.setXY(i,(uv.getX(i)+.975)/1.95,(uv.getY(i)+2.11)/4.22)}uv.needsUpdate=true;
const screen=new T.Mesh(sg,screenMat);screen.position.z=.068;phone.add(screen);
const screenBlend=new T.Mesh(sg,new T.MeshBasicMaterial({map:screens['mixer-off'],toneMapped:false,transparent:true,opacity:0,depthWrite:false}));screenBlend.position.z=.069;screenBlend.visible=false;phone.add(screenBlend);
const band=new T.Group();root.add(band);
const rings=[];for(let i=0;i<7;i++){const m=new T.Mesh(new T.TorusGeometry(1.1+i*.36,.012,8,128),new T.MeshBasicMaterial({color:i%2?v:lav,transparent:true,opacity:.32,depthWrite:false}));rings.push(m);band.add(m);}
const waves=[];for(let j=0;j<2;j++){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(181*3),3));const l=new T.Line(g,new T.LineBasicMaterial({color:j?pink:lav,transparent:true,opacity:1}));waves.push(l);root.add(l);}
const bars=new T.Group();root.add(bars);const bg=new T.BoxGeometry(.045,1,.045);for(let i=0;i<84;i++){const m=new T.Mesh(bg,new T.MeshStandardMaterial({color:i%5===0?pink:v,emissive:i%5===0?pink:v,emissiveIntensity:.6,roughness:.33}));bars.add(m);}
const pts=new Float32Array(1000*3);for(let i=0;i<1000;i++){const a=i*2.399963,rr=.8+(i%67)*.09;pts[i*3]=Math.cos(a)*rr;pts[i*3+1]=Math.sin(a)*rr;pts[i*3+2]=-1.5-(i%19)*.17;}const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(pts,3));const stars=new T.Points(pg,new T.PointsMaterial({color:0xa66aff,size:.034,transparent:true,opacity:.6,depthWrite:false}));scene.add(stars);
const tiles=[];for(let i=0;i<16;i++){const cn=document.createElement('canvas');cn.width=cn.height=256;let ctx=cn.getContext('2d');const grad=ctx.createLinearGradient(0,0,256,256);grad.addColorStop(0,['#8837f8','#251078','#ff467d','#ffb34d'][i%4]);grad.addColorStop(1,'#101019');ctx.fillStyle=grad;ctx.fillRect(0,0,256,256);ctx.strokeStyle='#ffffff88';ctx.lineWidth=2;for(let j=0;j<9;j++){ctx.beginPath();ctx.arc(128,128,18+j*13,0,Math.PI*2);ctx.stroke()}ctx.font='bold 30px Arial';ctx.fillStyle='white';ctx.fillText('0'+(i+1),18,38);const tex=new T.CanvasTexture(cn);tex.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(.76,.76),new T.MeshBasicMaterial({map:tex}));root.add(m);tiles.push(m)}
const copies=[];for(let i=0;i<3;i++){const m=new T.Mesh(new T.PlaneGeometry(1.25,2.7),new T.MeshBasicMaterial({map:screens.result,toneMapped:false}));root.add(m);copies.push(m)}
const performerCanvases=[],performerTextures=[],performerCards=[];
for(let i=0;i<3;i++){const cv=document.createElement('canvas');cv.width=720;cv.height=1280;const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;const card=new T.Mesh(new T.PlaneGeometry(1.7,3.02),new T.MeshBasicMaterial({map:tex,toneMapped:false}));root.add(card);performerCanvases.push(cv);performerTextures.push(tex);performerCards.push(card);}
const shotAt=frame=>cuts.findIndex((c,i)=>i<SHOTS&&frame>=c&&frame<cuts[i+1]);
const drawShot=(frame,k)=>{
 const dur=cuts[k+1]-cuts[k],f=Math.max(0,Math.min(dur-1,frame-cuts[k])),u=f/(dur-1),e=smoothstep(f/Math.min(FPS*.625,dur*.22)),t=frame/FPS/SPEED_FACTOR,s=specs[k];
 const light=k===1||k===4;scene.background.set(light?'#ddd0fa':k===6?'#251344':k===8?'#23113a':k===11?'#1c103c':'#101019');stars.visible=!light;stars.rotation.z=t*.055;cam.position.set(0,0,9.3);cam.lookAt(0,0,0);
 phone.visible=!!s[4];if(phone.visible)screenMat.map=screens[s[4]];
 const left=[3,5,8,10].includes(k), px=left?-2.6:2.55;
 phone.position.set(px+(left?-1:1)*(1-e)*.48,Math.sin(t*2)*.10,0);phone.rotation.set(-.05+Math.sin(t*1.6)*.07,(left?.26:-.26)+.17*Math.sin(u*Math.PI),(left?.12:-.12)+.07*Math.sin(u*Math.PI));phone.scale.setScalar(k===12?1.12:k===9?1.28:k===5?1.34:1.22);
 band.visible=[0,2,6,9,11,12].includes(k);band.position.set(k===2?0:2.1,0,-.8);band.rotation.set(.28,t*.21,.24);rings.forEach((m,i)=>{m.scale.setScalar(1+.1*Math.sin(t*4-i*.6));m.material.opacity=(k===11?.55:.24)*(1-i*.045)});
 waves.forEach((l,j)=>{l.visible=[2,3,4,5,7,8,11].includes(k);const a=l.geometry.attributes.position;const sep=k===2?(.5+e*1.35):.42;for(let i=0;i<=180;i++){const x=-5.8+i*11.6/180;const env=.25+.75*Math.pow(Math.sin(i/180*Math.PI),2);const amp=j===1&&k===2?1-u*.92:1;const y=(j?1:-1)*sep+.45*amp*env*(Math.sin(x*(j?7:4)+t*8)+.5*Math.sin(x*11-t*5));a.setXYZ(i,x,y,-.4)}a.needsUpdate=true;l.material.opacity=j===1&&k===2?1-u*.8:.7});
 bars.visible=[0,3,4,7,8,11].includes(k);bars.position.set(0,-2.35,-.3);bars.children.forEach((m,i)=>{m.position.x=-6+i*.145;m.scale.y=.12+(.2+.75*Math.abs(Math.sin(i*.22+t*6)))*(.4+.6*Math.abs(Math.sin(i*.7-t*9)))});
 tiles.forEach((m,i)=>{m.visible=k===0||k===1;if(m.visible){const a=i*2.39996+t*.22,rr=1.2+(i%5)*.8;m.position.set(2.3+Math.cos(a)*rr,Math.sin(a)*rr,-1.7-(i%3)*.6);m.rotation.set(.1*Math.sin(a),.3*Math.cos(a),a*.07)}});
 copies.forEach((m,i)=>{m.visible=k===9||k===10||k===11;m.position.set(2.6+(i-1)*1.34,.1+(i%2)*.38,-1.2-Math.abs(i-1)*.25);m.rotation.y=(i-1)*-.28;m.rotation.z=(i-1)*-.13});
 if(k===2){band.position.x=0;band.scale.setScalar(1.5)}else band.scale.setScalar(1);
 performerCards.forEach((card,i)=>{card.visible=k===6&&i===0||k===8&&i===0||k===11;if(card.visible){window.anyminusPerformer.draw(performerCanvases[i],t,i);performerTextures[i].needsUpdate=true;card.position.set(k===11?1.15+i*1.45:k===8?-4.1:4.15,k===11?(i===1?.38:-.1):.05,-1.7-(i%2)*.3);card.rotation.set(0,i===0?.28:i===2?-.25:0,i===0?.10:i===2?-.08:0);card.scale.setScalar(k===11?1.3:1.15);}});
 if(k===11){phone.position.x=2.8;phone.scale.setScalar(.97+.08*Math.sin(u*Math.PI));copies.forEach(c=>c.visible=false);}
 if(k===12){phone.position.x=2.7;phone.rotation.y=-.12;phone.rotation.z=-.06;}
 // Distinct lens motion on each shot, with a settled end card.
 const zooms=[.11,.055,.08,.14,.12,.08,.07,.07,.1,.11,.08,.13,0];
 cam.position.z=9.3-zooms[k]*Math.sin(u*Math.PI);cam.lookAt(0,0,0);
 screenBlend.visible=k===3; if(k===3){screenMat.map=screens.mixer;screenBlend.material.opacity=smoothstep((u-.24)/.16);}
 if(k===8){rim.intensity=80+35*Math.pow(Math.max(0,Math.sin(t*7.9)),2);rim.color.set('#ff467d');}else{rim.intensity=90;rim.color.set('#8837f8');}
 renderer.render(scene,cam);
 const type=document.getElementById('type');type.dataset.light=String(light);type.dataset.shot=String(k);if(k===12){type.innerHTML='<div class="final"><img src="'+(window.__videoAssets?.logo||'/public/icons/logo-v1.2.svg')+'" alt=""><div>AnyMinus<br>Karaoke</div><div class="sub" style="font-size:32px">Музыка остаётся.<br>Главный голос — твой.</div><div class="cta">Открой @anyminusbot</div><div class="sub">Пой прямо в Telegram</div></div>';}else{const cls='copy '+(k===2?'center ':'')+(left?'right ':'')+(s[0].length>10||s[1].length>13?'small ':'')+(light?'light':'');type.innerHTML='<div class="header" style="color:'+(light?'#4b276f':'#e3d4ff')+'">ANYMINUS / KARAOKE</div><div class="index" style="color:'+(light?'#4b276f':'#c0a3ef')+'">'+String(k+1).padStart(2,'0')+' / 13</div><div class="'+cls+'" style="transform:translateX('+((1-e)*(left?12:-12))+'px);opacity:'+(.98+.02*e)+'"><div class="eyebrow">'+s[2]+'</div>'+s[0]+'<span>'+s[1]+'</span><div class="sub">'+s[3]+'</div></div><div class="footer">YOUR VOICE / YOUR STAGE</div><div class="tag">@anyminusbot</div>';}
};
// The previous shot is evaluated on the same continuous clock, then dissolved
// over the next shot. No frame interpolation, repeated frames or time-stretched audio.
const transition=document.createElement('div');transition.id='transition';transition.style.cssText='position:absolute;inset:0;pointer-events:none;display:none;';const previousCanvas=document.createElement('canvas'),previousType=document.createElement('div');previousType.className='transition-copy';previousType.style.cssText='position:absolute;inset:0;';transition.append(previousCanvas,previousType);document.getElementById('type').after(transition);
const setFrame=frame=>{
 frame=Math.max(0,Math.min(FRAMES-1,frame));const k=shotAt(frame),offset=frame-cuts[k],blend=k>0&&offset<TRANSITION_FRAMES;
 if(blend){drawShot(frame,k-1);const src=renderer.domElement;if(previousCanvas.width!==src.width||previousCanvas.height!==src.height){previousCanvas.width=src.width;previousCanvas.height=src.height;}previousCanvas.getContext('2d').drawImage(src,0,0);const type=document.getElementById('type');previousType.innerHTML=type.innerHTML;previousType.dataset.light=type.dataset.light;previousType.dataset.shot=type.dataset.shot;transition.style.display='block';transition.style.opacity=String(1-smoothstep(offset/TRANSITION_FRAMES));}
 else{transition.style.display='none';previousType.replaceChildren();}
 drawShot(frame,k);
};
window.renderFrame=setFrame;window.videoReady=true;setFrame(0);
