import json, math, bisect, subprocess, os
from pathlib import Path
import numpy as np
import cv2
from PIL import Image,ImageDraw,ImageFont
cv2.setNumThreads(2)
raw=Path('tutorial-raw'); out=Path('tutorial-output');out.mkdir(exist_ok=True)
m=json.loads((raw/'timeline.json').read_text()); times=[f['t'] for f in m['frames']]
W,H=1080,1920; SW,SH=708,1532; X,Y=22,70; PW,PH=SW+44,SH+92
# Frame geometry is an original neutral device mockup; the actual app pixels are never redrawn.
hardware=Image.new('RGBA',(PW,PH)); d=ImageDraw.Draw(hardware)
d.rounded_rectangle((0,0,PW-1,PH-1),radius=84,fill='#777581')
for i,c in [(2,'#b1afb9'),(5,'#4e4c57'),(8,'#202027'),(11,'#09090e')]:
 d.rounded_rectangle((i,i,PW-1-i,PH-1-i),radius=84-i,fill=c)
d.rounded_rectangle((X,Y-48,X+SW-1,Y+SH-1),radius=66,fill='#101019')
d.rounded_rectangle((PW//2-67,27,PW//2+67,53),radius=14,fill='#020204')
d.ellipse((PW//2+43,34,PW//2+55,46),fill='#171926')
d.rounded_rectangle((0,286,6,355),radius=3,fill='#b5b3bc')
d.rounded_rectangle((0,382,6,475),radius=3,fill='#b5b3bc')
d.rounded_rectangle((PW-6,370,PW-1,510),radius=3,fill='#b5b3bc')
base=cv2.cvtColor(np.array(hardware),cv2.COLOR_RGBA2BGRA)
mask=Image.new('L',(SW,SH));md=ImageDraw.Draw(mask);md.rounded_rectangle((0,0,SW-1,SH-1),radius=55,fill=255);md.rectangle((0,0,SW-1,SH-65),fill=255)
mask=np.array(mask)/255.
xx,yy=np.meshgrid(np.linspace(-1,1,W),np.linspace(-1,1,H)); g=np.exp(-((xx+.3)**2*1.1+(yy+.22)**2*2.7)); g2=np.exp(-((xx-.78)**2*4+(yy-.75)**2*6));bg=np.stack([23+g*60+g2*35,12+g*20+g2*15,18+g*37+g2*20],axis=-1).clip(0,255).astype(np.uint8)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',46)
small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',25)
def caption(s,sub):
 im=Image.new('RGBA',(W,132));dr=ImageDraw.Draw(im);dr.text((76,8),s,font=font,fill='#F5F0FF');dr.text((78,69),sub,font=small,fill='#C6B9E0');return cv2.cvtColor(np.array(im),cv2.COLOR_RGBA2BGRA)
caps=[caption('Найди свою песню','Поиск в каталоге AnyMinus'),caption('Выбери караоке','Нажми на название песни'),caption('Караоке запущено','Пой под знакомую музыку')]
def blend(dst,src,x,y):
 h,w=src.shape[:2];x=int(x);y=int(y); x0=max(x,0);y0=max(y,0);x1=min(x+w,W);y1=min(y+h,H)
 if x0>=x1 or y0>=y1:return
 p=src[y0-y:y1-y,x0-x:x1-x];a=p[:,:,3:4].astype(np.float32)/255.;r=dst[y0:y1,x0:x1];r[:]=np.round(p[:,:,:3]*a+r*(1-a)).astype(np.uint8)
def ease(x):
 x=min(1,max(0,x));return x*x*(3-2*x)
cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','60','-i','-','-an','-c:v','libx264','-preset','veryfast','-crf','19','-threads','3','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'silent.mp4')]
p=subprocess.Popen(cmd,stdin=subprocess.PIPE);last=-1;screen=None;stills=[]
try:
 for i in range(900):
  t=i/60
  cursor=0.;source_t=times[-1];cap=2
  for si,seg in enumerate(m['segments']):
   if t<cursor+seg['output'] or si==len(m['segments'])-1:
    source_t=seg['from']+(seg['to']-seg['from'])*max(0,min(1,(t-cursor)/seg['output']));cap=si;break
   cursor+=seg['output']
  idx=max(0,bisect.bisect_right(times,source_t)-1)
  if idx!=last:
   a=cv2.imread(str(raw/m['frames'][idx]['file']));assert a is not None
   screen=cv2.resize(a,(SW,SH),interpolation=cv2.INTER_CUBIC);last=idx
  phone=base.copy();roi=phone[Y:Y+SH,X:X+SW,:3];roi[:]=np.round(screen*mask[:,:,None]+roi*(1-mask[:,:,None])).astype(np.uint8)
  for e in m['events']:
   age=source_t-e['t']
   if 0<=age<.55:
    center=(round(X+e['x']*SW),round(Y+e['y']*SH));r=round(13+age*90);layer=phone.copy()
    cv2.circle(layer,center,r,(245,225,255,255),3,cv2.LINE_AA);cv2.circle(layer,center,9,(245,225,255,255),-1,cv2.LINE_AA)
    cv2.addWeighted(layer,.85*(1-age/.55),phone,1-.85*(1-age/.55),0,phone)
  # Continuous subtle camera movement and zoom: no slideshow cuts or replacement UI.
  scale=.88+.085*ease(t/2.1)+.022*math.sin(math.pi*max(0,t-3)/12)
  pw,ph=round(PW*scale),round(PH*scale);device=cv2.resize(phone,(pw,ph),interpolation=cv2.INTER_AREA if scale<1 else cv2.INTER_CUBIC)
  x=round(450-pw/2+12*math.sin(t*.65));y=round(170+(1-ease(t/2.1))*45)
  frame=bg.copy();blend(frame,device,x,y)
  blend(frame,caps[cap],0,46)
  p.stdin.write(frame.tobytes())
  if i in (0,160,300,450,560,780):stills.append(cv2.resize(frame,(216,384),interpolation=cv2.INTER_AREA))
  if i%180==0:print('Rendered',i,flush=True)
finally:
 p.stdin.close();status=p.wait()
if status:raise RuntimeError('ffmpeg failed')
sheet=np.concatenate(stills,axis=1);cv2.imwrite(str(out/'contact-sheet.jpg'),sheet)
