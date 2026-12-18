"""Instrumental game versions. Run from podhvati with Python, scipy, numpy and FFmpeg."""
from pathlib import Path
import subprocess
import numpy as np
from scipy.io.wavfile import write
from scipy.signal import butter,sosfilt
sr=32000
rng=np.random.default_rng(39)
for name,step in [('gorod',.375),('bomzh',.45)]:
 rock=name=='bomzh'
 bars=32 if rock else 24
 total=bars*4*step
 out=np.zeros((round(total*sr),2))
 def at(start,wave,vol,pan=0):
  i=round(start*sr);n=min(len(wave),len(out)-i)
  if n>0:out[i:i+n]+=wave[:n,None]*vol*np.array([1-pan,1+pan])
 def clock(d):return np.arange(int(sr*d))/sr
 def osc(n):return 440*2**((n-69)/12)*np.pi*2
 def env(t,a,r):return np.clip(t/a,0,1)*np.clip((t[-1]-t)/r,0,1)
 def guitar(start,n,d,v,pan):
  t=clock(d);p=t*osc(n)
  wave=sum(np.sin(p*k+np.exp(-30*t)*.4*k)*np.exp(-t*(k*.6+1))/k for k in range(1,8))
  at(start,np.tanh(wave*1.65)*env(t,.003,.055),v,pan)
 def keys(start,n,d,v,pan):
  t=clock(d);p=t*osc(n)
  y=np.sin(p+np.exp(-t*11)*np.sin(2.004*p))+.21*np.sin(p*2.005)+.12*np.sin(p*3)
  y*=env(t,.007,.08)*np.exp(-t*3)
  at(start,y,v,pan);at(start+.75*step,y,v*.16,-pan)
 def drum(start,kind,v):
  t=clock(.36);noise=rng.normal(size=len(t))
  if kind=='kick':y=np.sin(2*np.pi*(51*t+1.94*(1-np.exp(-65*t))))*np.exp(-t*10)
  elif kind=='snare':y=(sosfilt(butter(2,[1200,8500],fs=sr,btype='bandpass',output='sos'),noise)+.55*np.sin(191*6.28*t))*np.exp(-19*t)
  else:y=sosfilt(butter(2,7400,fs=sr,btype='high',output='sos'),noise)*np.exp(-t*37)
  at(start,y*env(t,.001,.04),v)
 D=(38,[50,57,62,65]);B=(34,[53,58,62,65]);G=(31,[50,55,58,62]);A=(33,[52,57,61,64]);Am=(33,[52,57,60,64]);E=(40,[52,56,59,64]);C=(36,[48,55,60,64]);J=(31,[50,55,59,62])
 seq=([Am,Am,Am,Am,D,D,E,E]*2+[D,Am,J,C,D,Am,E,Am]*2) if rock else ([D,B,G,A]*4+[G,A,D,B]*2)
 lead=[0,79,81,86,0,79,81,86,0,79,81,88,0,79,81,89,0,81,82,89,0,84,81,91,0,91,0,88,0,84,0,81]
 for j,(root,ch) in enumerate(seq):
  base=j*4*step
  for i in range(4):
   a=base+i*step
   if i in (0,2):drum(a,'kick',.4)
   if i in (1,3):drum(a,'snare',.19)
   drum(a,'hat',.062);drum(a+.5*step,'hat',.084)
   t=clock(step*.94);p=osc(root+(7 if i==3 and j%2==0 else 0))*t
   at(a,np.tanh(np.sin(p)+.37*np.sin(2*p)+.14*np.sin(3*p))*env(t,.009,.05),.24)
   for k,n in enumerate(ch):
    guitar(a+step*.5+k*.006,n,step*.42,.065 if rock else .038,(-1)**k*.45)
    if i==0:
     z=clock(step*3.97);u=z*osc(n)
     at(a,(np.sin(u)+np.sin(u*.997))*env(z,.11,.26),.018,(-1)**k*.33)
    if rock and i in (0,2):guitar(a+.008*k,n,step*.77,.048,(-1)**k*.3)
   if not rock and j<16:
    for m in range(2):
     n=lead[(8*j+2*i+m)%32]
     if n:keys(a+m*step*.5,n,.53,.076 if j%4 else .099,.22*(-1)**m)
   if j>=16:
    keys(a,ch[i]+12,.5,.065,.32)
    if i==3 and j%4==3:drum(a+.5*step,'snare',.11)
 out=np.tanh(out*1.6);out*=.78/np.max(abs(out));out[-3000:]*=np.linspace(1,0,3000)[:,None]
 write('render.wav',sr,(out*32767).astype('int16'))
 subprocess.run(['ffmpeg','-loglevel','error','-y','-i','render.wav','-b:a','112k',name+'-relay.mp3'],check=True)
 Path('render.wav').unlink()
