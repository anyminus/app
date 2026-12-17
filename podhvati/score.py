import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io.wavfile import write
sr=44100;length=36;N=sr*length;x=np.zeros((N,2));rng=np.random.default_rng(74)
def times(d):return np.arange(int(d*sr))/sr
def hz(m):return 440*2**((m-69)/12)
def wave(t,f,p=0):return np.sin(2*np.pi*t*f+p)
def env(t,a,r):return np.minimum(1,t/a)*np.clip((t[-1]-t)/r,0,1)
def filt(y,f,ty='low'):return sosfilt(butter(2,f,ty,fs=sr,output="sos"),y)
def add(at,y,vol=1,pan=0):
 i=round(at*sr);n=min(len(y),N-i)
 if n>0:x[i:i+n]+=y[:n,None]*vol*np.array([np.sqrt(1-pan),np.sqrt(1+pan)])
def pluck(at,m,v,pan=0,d=.8):
 t=times(d);f=hz(m)
 y=wave(t,f,1.3*np.exp(-t*16)*wave(t,f*2.002))+.36*wave(t,f*2.004)*np.exp(-5*t)+.18*wave(t,f*3.01)*np.exp(-6*t)+.075*wave(t,f*5.01)*np.exp(-14*t)
 y*=np.exp(-4.3*t)*env(t,.003,.15)
 add(at,y,v,pan)
 for dt,k in [(0.375,.19),(.75,.085)]:add(at+dt,y,k*v,-pan)
def lead(at,m,d,v,pan,bright):
 f=hz(m);t=times(d+.14);ph=np.cumsum(f*(1-.055*np.exp(-t*44)+.005*np.sin(34*t)*np.minimum(1,t*3)))*2*np.pi/sr
 y=sum(np.sin(ph*k+vib)*a*np.exp(-t*k*.28) for k,a,vib in [(1,1,0),(2,.38 if bright else .21,.3),(3,.24,.05),(4,.09,.3),(5,.1,1)])+.22*wave(t,f*1.005)
 y*=env(t,.024,.17)
 add(at,y,v,pan);add(at+.365,y,v*.13,-pan);add(at+.748,y,v*.06,pan)
def pad(at,ch,v,d):
 t=times(d+.35)
 for j,m in enumerate(ch):
  f=hz(m);y=(wave(t,f*.997)+wave(t,f*1.003)+.7*wave(t,f)+.27*wave(t,2*f)+.20*wave(t,3.004*f))*.4
  y*=env(t,.14,.42)*(.77+.21*np.sin(4*np.pi*t-1.6))
  add(at+j*.011,y,v,(j%2-.5)*1.25)
def bass(at,m,d,v):
 t=times(d);f=hz(m);y=np.tanh(1.34*wave(t,f)+.31*wave(t,2*f)+.17*wave(t,3*f)*np.exp(-4*t)+.13*wave(t,4*f)*np.exp(-8*t)); y*=env(t,.013,.055)
 add(at,y,v)
def kick(at,v):
 t=times(.438);y=np.sin(2*np.pi*(49*t+2.25*(1-np.exp(-53*t))+.12*(1-np.exp(-280*t))))*np.exp(-8.2*t)
 add(at,np.tanh(1.55*y)*env(t,.0009,.06),v)
def clap(at,v):
 t=times(.27);noise=filt(rng.normal(size=len(t)),[900,10100],"bandpass")
 y=noise*(np.exp(-t*19)+sum(.83*np.exp(-((t-a)/.004)**2) for a in [.008,.018,.028]))+.46*wave(t,189)*np.exp(-t*32)
 add(at,y*env(t,.002,.07),v)
def hat(at,v,d=.08,p=.3):
 t=times(d);y=filt(rng.normal(size=len(t)),8400,'high')*env(t,.001,.04)*np.exp(-t*4/d)
 add(at,y,v,p)
def sweep(at,d,up,v):
 t=times(d);z=t/d if up else 1-t/d
 y=filt(rng.normal(size=len(t)),[500,9500],"bandpass")
 y*=z**2*env(t,.015,.045)
 add(at,y,v,-.2);add(at+.023,y,v*.7,.5)
# 36-second arrangement of the keyboard motif and chorus of Gorod, SDK 27317888.
from struct import pack
from pathlib import Path
import json
root=Path(__file__).parent
tracks=[[],[],[],[],[],[]]
def event(k,start,data):
 tracks[k].append((round(start*120),data))
def midi(k,start,p,d,v):
 c=[0,0,1,2,3,9][k]
 event(k,start,bytes([144+c,p,v]))
 event(k,start+d,bytes([128+c,p,0]))
def vlq(v):
 out=[v&127]
 while v>=128:
  v>>=7;out.insert(0,128|(v&127))
 return bytes(out)
def meta(kind,data):return bytes([255,kind])+vlq(len(data))+data
for i,name in enumerate(['Gorod | Anyminus 36s','Music box','Bass','Keys','Chorus guide','Kit']):
 event(i,0,meta(3,name.encode()))
 if 0<i<5:event(i,0,bytes([191+i,[0,10,33,4,73][i]]))
event(0,0,meta(81,(750000).to_bytes(3,'big')))
event(0,0,meta(88,bytes([4,2,24,8])))
event(0,0,meta(89,bytes([255,1])))
for k,v in [(0,'City'),(64,'Tunnel'),(128,'Call'),(144,'Response'),(160,'Finale')]:
 event(0,k,meta(6,v.encode()))
D=(38,[50,57,62,65,69]);B=(34,[53,58,62,65,69]);G=(31,[50,55,58,62,69]);A=(33,[52,57,61,64,67])
for j,(low,ch) in enumerate([D,B,G,A]*4+[G,A,D,B,G,A,D,B]):
 start=j*8;at=start*.1875
 pad(at,ch,.064,1.42)
 for p in ch:midi(3,start,p,7.8,62)
 for u in [0,3,4,6]:
  p=low+(12 if u==3 else 7 if u==6 else 0)
  midi(2,start+u,p,2.7 if not u else .85,88)
  bass(at+u*.1875,p,.49 if not u else .16,.165)
 for u in range(8):
  now=at+u*.1875
  if u in [0,3,6] and not (16<=j<20 and u):
   kick(now,.43);midi(5,start+u,36,.48,100)
  if u==4:clap(now,.11);midi(5,start+u,38,.45,94)
  if u%2==0 or j>7:
   hat(now,.05 if u%2 else .072,.086);midi(5,start+u,42,.35,46 if u%2 else 68)
motif=[0,79,81,86,0,79,81,86,0,79,81,88,0,79,81,89,0,81,82,89,0,84,81,91,0,91,0,88,0,84,0,81]
for r in range(4):
 for i,m in enumerate(motif):
  if not m:continue
  if i==31 and r%2:m=86
  pos=r*32+i
  midi(1,pos,m,1.65 if i%4==3 or i>23 else .85,92 if i%4==3 else 74)
  pluck(pos*.1875,m,.12 if i%4==3 else .095,(-1)**i*.26,.71)
parts=[[[0,64,1],[1,65,1],[3,65,2],[5,69,2],[8,64,1],[9,64,1],[11,64,1],[12,64,3]],
 [[0,64,1],[1,65,1],[2,65,1],[3,65,1],[4,65,1],[5,64,1],[6,65,1],[7,65,1],[8,64,1],[9,62,1],[10,64,1],[11,65,1],[12,65,1],[13,62,1],[14,61,2]],
 [[0,69,1],[1,70,2],[3,70,2],[5,69,1],[6,70,2],[8,69,1],[9,67,2],[11,67,1],[12,67,1],[13,67,2]],
 [[0,65,1],[1,65,1],[2,64,2],[4,65,1],[5,65,1],[6,65,1],[7,65,1],[8,64,1],[9,62,1],[10,61,1],[11,62,1],[12,61,3]]]
for i,part in enumerate(parts):
 for offset,m,d in part:
  pos=128+16*i+offset
  midi(4,pos,m,d*.92,96)
  if i>=2:lead(pos*.1875,m,.17*d,.166,.08,True)
for at in [12,24,30]:
 sweep(at-1.1,1.1,True,.06);sweep(at,1,False,.055)
for c in range(2):
 t=times(1.6);ir=filt(rng.normal(size=len(t)),[350,7200],"bandpass")*np.exp(-t*4.8);ir[:900]=0;ir=ir/np.linalg.norm(ir)
 x[:,c]+=.14*fftconvolve(x[:,c],ir)[:N]
x=np.tanh(x*1.35);x*=.88/np.max(np.abs(x));x[-sr//2:]*=np.linspace(1,0,sr//2)[:,None]**1.5
write('city-game.wav',sr,(x*32767).astype('int16'))
raw=b'MThd'+pack('>IHHH',6,1,len(tracks),480)
for tr in tracks:
 block=b'';prev=0
 for tick,data in sorted(tr,key=lambda e:e[0]):
  block+=vlq(tick-prev)+data;prev=tick
 block+=vlq(192*120-prev)+meta(47,b'')
 raw+=b'MTrk'+pack('>I',len(block))+block
(root/'Gorod-Anyminus.mid').write_bytes(raw)
Path('guide.json').write_text(json.dumps(parts[:2]))
Path('pitches.json').write_text(json.dumps([motif[i%32] or [74,77,79,76][i%32//8] for i in [3,7,11,15]+[24+round(i*2.7) for i in range(32)]+[111,116,121,125]]))
