/* Original procedural illustration; no generated images or external media. */
(function(){
 const TAU=Math.PI*2;
 function draw(canvas,t=0,variant=0){
  const c=canvas.getContext('2d');const w=canvas.width,h=canvas.height;
  c.setTransform(w/720,0,0,h/1280,0,0);c.clearRect(0,0,720,1280);
  const grad=(x,y,x2,y2,stops)=>{let g=c.createLinearGradient(x,y,x2,y2);stops.forEach(([p,s])=>g.addColorStop(p,s));return g};
  const fill=(d,color)=>{c.fillStyle=color;c.fill(new Path2D(d))};
  const stroke=(d,color,width=4)=>{c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke(new Path2D(d))};
  const oval=(x,y,rx,ry,col,angle=0)=>{c.beginPath();c.ellipse(x,y,rx,ry,angle,0,TAU);c.fillStyle=col;c.fill()};
  const pal=[{back:'#29145c',light:'#aa64ff',hair:'#33204e',skin:'#e6ab8e',shadow:'#a65d72',jacket:'#a88aff'},{back:'#3d174f',light:'#f45baf',hair:'#302139',skin:'#b77e66',shadow:'#713a52',jacket:'#e5a5db'},{back:'#242150',light:'#7f8fff',hair:'#221b40',skin:'#efc1a0',shadow:'#b47783',jacket:'#a9c1ff'}][variant%3];
  c.fillStyle=grad(0,0,720,1280,[[0,'#100d20'],[.47,pal.back],[1,'#0b0917']]);c.fillRect(0,0,720,1280);
  const glow=c.createRadialGradient(360,465,30,360,465,560);glow.addColorStop(0,pal.light+'66');glow.addColorStop(1,pal.light+'00');c.fillStyle=glow;c.fillRect(0,0,720,1280);
  c.save();c.translate(360,455);c.rotate(-.16+t*.025);for(let i=0;i<8;i++){c.beginPath();c.ellipse(0,0,154+i*49,230+i*56,0,0,TAU);c.strokeStyle=i%2?'#e7d7ff32':pal.light+'68';c.lineWidth=i===2?3:1.5;c.stroke()}c.restore();
  for(let i=0;i<58;i++){let x=(i*137.508+t*(i%3+1)*8)%790-35,y=(i*211.63)%1280,r=1.5+i%4;oval(x,y,r,r,i%6===0?'#ffe9d9a8':'#d7c1ff44')}
  fill('M0 950 L720 105 L720 265 L0 1110Z','#ad77ff13');fill('M0 1020 L720 175 L720 193 L0 1038Z','#f2dfff22');
  c.save();c.translate(360,650+Math.sin(t*5)*8);c.rotate(Math.sin(t*3)*.035);c.translate(-360,-650);
  // hair silhouette and long strands behind the shoulders
  fill('M180 420 Q168 255 269 207 Q350 151 447 203 Q542 250 539 401 L560 641 Q555 750 484 806 L203 787 Q136 744 154 627Z',grad(175,220,560,780,[[0,'#130d26'],[.5,pal.hair],[1,'#0f0b22']]));
  fill('M194 420 Q170 490 184 646 Q198 722 238 764 L269 736 Q222 620 246 496Z','#544070');
  fill('M485 396 Q538 483 514 684 Q495 730 470 767 L438 722 Q475 615 459 478Z','#5d3b80');
  // jacket and neck
  fill('M335 595 L387 595 L397 683 Q477 711 523 752 Q603 812 642 1039 L662 1280 L58 1280 L83 1030 Q111 831 194 759 Q244 715 325 683Z',grad(90,710,625,1260,[[0,'#ede3ff'],[.35,pal.jacket],[.72,'#6751b0'],[1,'#30244e']]));
  fill('M325 595 L390 595 L405 678 L359 732 L308 679Z',grad(310,600,405,731,[[0,pal.shadow],[.5,pal.skin],[1,'#f9c5ac']]));
  fill('M309 678 Q358 726 406 677 L445 748 L398 1280 L304 1280 L269 749Z','#161225');
  fill('M314 682 Q360 738 406 682 L391 755 L337 755Z','#eee5ff');
  fill('M305 690 L218 746 L269 854 L323 803 L306 1267 L119 1267 L145 901 L196 771Z',grad(130,720,320,1120,[[0,'#f3edff'],[.5,pal.jacket],[1,'#6453a0']]));
  fill('M412 688 L503 749 L451 852 L397 805 L411 1280 L607 1280 L566 900 L520 770Z',grad(420,730,606,1160,[[0,'#c7aeff'],[.55,'#8861c9'],[1,'#48366d']]));
  stroke('M212 760 L264 850 L307 807 M510 760 L457 848 L412 804','#f9f4ff99',5);
  stroke('M140 983 Q186 957 205 1069 M577 992 Q532 969 514 1073','#30264d99',5);
  stroke('M360 791 L360 1260','#a88aff80',3);
  for(let i=0;i<8;i++)stroke('M355 '+(815+i*40)+' h10','#dac7ff70',2);
  // face, ears, cheeks, expressive linework
  oval(237,457,26,45,pal.skin,-.13);oval(483,457,26,45,pal.skin,.13);
  fill('M247 368 Q251 290 360 278 Q465 280 475 364 L478 457 Q467 546 412 586 Q377 616 360 617 Q341 616 307 587 Q254 548 244 457Z',grad(250,300,464,615,[[0,'#ffe0bf'],[.48,pal.skin],[1,pal.shadow]]));
  fill('M459 359 Q486 436 455 523 Q430 567 397 586 L408 567 Q447 522 449 457Z','#a45a6d40');
  oval(278,490,30,12,'#e26f8950',-.2);oval(443,490,30,12,'#e26f8950',.2);
  stroke('M269 402 Q291 389 321 401 M399 401 Q429 389 451 402','#382239',7);
  const blink=Math.pow(Math.max(0,Math.sin(t*1.6+1.7)),35),eye=12*(1-blink)+1;
  for(let x of [295,425]){oval(x,429,22,eye+2,'#2c2037');if(blink<.7){oval(x,430,18,eye,'#f8eee9');oval(x+2,430,9,eye*.85,'#7550b4');oval(x+3,430,4,eye*.72,'#20162e');oval(x,425,3,3,'#fff')}}
  stroke('M358 431 Q351 458 346 468 Q355 476 366 469','#975968',3);
  const m=7+14*Math.abs(Math.sin(t*7.5+.6));oval(360,521,23,m,'#54253e');if(m>12){oval(360,521+m*.55,13,m*.30,'#dc8491');fill('M342 514 Q360 519 378 514 L377 520 Q360 524 343 520Z','#fff2e9')}
  stroke('M344 552 Q359 559 376 552','#b77778',2);
  // swept hair and violet rim, not a copied character
  fill('M228 391 Q207 298 269 239 Q330 187 408 213 Q495 226 512 317 Q524 369 482 422 L462 366 Q432 358 410 308 Q364 364 311 372 L327 331 Q278 373 247 430Z',grad(220,225,506,424,[[0,'#21152f'],[.47,pal.hair],[1,'#150c24']]));
  fill('M239 367 Q238 271 333 236 Q397 213 462 266 Q365 235 318 299 Q278 347 239 367Z','#76569b');
  stroke('M251 306 Q299 229 372 232 Q438 233 470 278','#c38aff88',5);
  stroke('M265 350 Q312 306 337 268 M388 248 Q425 270 436 303','#aa7ade70',3);
  // headphones: headband and padded cups
  stroke('M213 431 Q203 276 281 227 Q360 173 441 231 Q511 280 507 431','#0c0b1c',29);
  stroke('M213 425 Q212 279 287 232 Q360 188 436 236 Q503 282 507 425','#d2b7ff',12);
  for(let x of [205,515]){c.save();c.translate(x,443);c.rotate(x<360?-.13:.13);c.fillStyle='#100e20';c.beginPath();c.roundRect(-26,-55,52,111,21);c.fill();c.fillStyle=grad(-20,-45,25,48,[[0,'#f4ebff'],[.5,pal.jacket],[1,'#7255b7']]);c.beginPath();c.roundRect(-23,-49,36,98,17);c.fill();c.restore()}
  // expressive hand raised to the headphones, in front of the jacket
  c.save();c.translate(538,718);c.rotate(-.16+Math.sin(t*3.1)*.07);c.translate(-538,-718);
  fill('M531 825 Q556 761 557 707 L545 600 Q543 571 535 548 Q528 532 516 541 L505 573 L495 536 Q489 522 479 529 Q469 534 474 552 L482 586 Q472 563 459 566 Q449 573 462 599 L487 656 L480 726 L448 806Z',grad(465,533,559,810,[[0,'#ffd7bc'],[.6,pal.skin],[1,pal.shadow]]));
  stroke('M495 536 L511 590 M516 541 L525 586 M482 586 L497 616','#9b5b69',3);
  fill('M449 801 L479 724 L557 741 L579 858 L552 1017 Q515 1086 468 1030 L441 957Z',grad(450,735,580,1050,[[0,'#ded1ff'],[.45,pal.jacket],[1,'#57418d']]));
  stroke('M480 729 L556 748 M464 758 L560 779','#f8efffb3',4);c.restore();
  c.restore();
  // editorial light and film details, behind the actual app lyrics
  c.fillStyle=grad(0,1010,0,1280,[[0,'#09071000'],[1,'#090710ae']]);c.fillRect(0,1010,720,270);
  c.setTransform(1,0,0,1,0,0);
 }
 function installCamera(){
  if(!navigator.mediaDevices?.getUserMedia)return;
  const native=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia=async constraints=>{
   const media=await native(constraints);if(!constraints?.video)return media;
   const canvas=document.createElement('canvas');canvas.width=720;canvas.height=1280;draw(canvas,0);
   const v=canvas.captureStream(30).getVideoTracks()[0];const started=performance.now();
   const tick=()=>{if(v.readyState==='ended')return;draw(canvas,(performance.now()-started)/1000);requestAnimationFrame(tick)};requestAnimationFrame(tick);
   for(const old of media.getVideoTracks()){media.removeTrack(old);old.stop()}media.addTrack(v);
   window.__anyminusProceduralCamera=true;return media;
  };
 }
 window.anyminusPerformer={draw,installCamera};
})();