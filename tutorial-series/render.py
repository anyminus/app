"""Deterministic handset compositing, sample-accurate narration, and decoded-output QA."""
import array, bisect, json, math, pathlib, subprocess, sys, wave
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
R=pathlib.Path('series-raw'); V=pathlib.Path('series-voice'); OUT=pathlib.Path('series-out');OUT.mkdir(exist_ok=True)
manifest=json.loads((V/'manifest.json').read_text())
W,H=1080,1920; PW,PH=752,1624; SW,SH=708,1532; X,Y=22,70; SR=48000; FPS=60
FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; BOLD='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def run(a): subprocess.run(a,check=True)
def decode(p):
    data=subprocess.check_output(['ffmpeg','-v','error','-i',str(p),'-map','0:a:0','-ac','1','-ar',str(SR),'-f','f32le','-'])
    return np.frombuffer(data,dtype='<f4').copy()
def db(a): return 20*math.log10(max(1e-10,float(np.sqrt(np.mean(a*a)))))
def write_wav(path,a):
    with wave.open(str(path),'wb') as f:
        f.setparams((1,2,SR,0,'NONE','not compressed'));f.writeframes(np.round(np.clip(a,-.999,.999)*32767).astype('<i2').tobytes())
def fontfit(text,maxwidth,maxsize=46,bold=True):
    for size in range(maxsize,21,-1):
        f=ImageFont.truetype(BOLD if bold else FONT,size)
        if f.getlength(text)<=maxwidth:return f
    return ImageFont.truetype(FONT,22)
def bg(e):
    y,x=np.ogrid[-1:1:complex(H),-1:1:complex(W)]
    a=np.exp(-((x+.38)**2*2+(y+.2)**2*2.7));b=np.exp(-((x-.65)**2*4+(y-.45)**2*4))
    c=np.stack([12+42*a+16*b,10+15*a+9*b,20+76*a+45*b],axis=-1).clip(0,255).astype('uint8')
    im=Image.fromarray(c,'RGB').convert('RGBA')
    # Optical rings behind the handset, luminous edges, and subtle specular halos.
    rings=Image.new('RGBA',(W,H));d=ImageDraw.Draw(rings)
    for i in range(3):
        box=(-210+i*75,400+i*95,1290-i*65,1250+i*125)
        d.ellipse(box,outline=(166,94,255,37+i*8),width=12)
        d.ellipse((box[0]+5,box[1]+5,box[2]-5,box[3]-5),outline=(241,217,255,83),width=2)
    im=Image.alpha_composite(im,rings.filter(ImageFilter.GaussianBlur(11)));im=Image.alpha_composite(im,rings)
    d=ImageDraw.Draw(im);d.text((72,39),'ANYMINUS  /  TUTORIALS',font=ImageFont.truetype(BOLD,25),fill='#bda8ed')
    d.text((1008,39),e['id']+' / 16',font=ImageFont.truetype(FONT,25),anchor='ra',fill='#bda8ed')
    d.text((72,84),e['name'],font=fontfit(e['name'],936),fill='#faf7ff')
    label={'live':'Публичный каталог · запись интерфейса','fixture':'Демонстрационная среда · настоящие компоненты','fixture-android':'Совместимое Android-устройство · тест камер','fixture-admin':'Тестовая среда · экспорт дорожек для администратора'}[e['source']]
    if e.get('cameraSource')=='prerecorded_original_animated_footage':label='Демонстрация на футажах · не тест физических камер'
    d.text((72,1837),label,font=fontfit(label,936,23,False),fill='#c7b9df')
    d.text((72,1871),'Озвучка ElevenLabs · версия для согласования',font=ImageFont.truetype(FONT,20),fill='#a899c4')
    return im.convert('RGB')
def hardware(android=False):
    im=Image.new('RGBA',(PW,PH));d=ImageDraw.Draw(im)
    d.rounded_rectangle((0,0,PW-1,PH-1),radius=84,fill='#a7a4b4')
    for i,c in [(2,'#d4d2da'),(5,'#625f72'),(8,'#252432'),(11,'#09090e')]:
        d.rounded_rectangle((i,i,PW-1-i,PH-1-i),radius=84-i,fill=c)
    d.rounded_rectangle((X,Y-48,X+SW-1,Y+SH-1),radius=66,fill='#101019')
    if android:d.ellipse((PW//2-10,30,PW//2+10,50),fill='#030306')
    else:
        d.rounded_rectangle((PW//2-67,27,PW//2+67,53),radius=14,fill='#030306')
        d.ellipse((PW//2+43,34,PW//2+55,46),fill='#21232f')
    d.rounded_rectangle((0,286,6,355),radius=3,fill='#b5b3bc')
    d.rounded_rectangle((0,382,6,475),radius=3,fill='#b5b3bc')
    d.rounded_rectangle((PW-6,370,PW-1,510),radius=3,fill='#b5b3bc')
    mask=Image.new('L',(SW,SH));md=ImageDraw.Draw(mask);md.rounded_rectangle((0,0,SW-1,SH-1),radius=55,fill=255);md.rectangle((0,0,SW-1,SH-65),fill=255)
    return im,mask
def make_phone(path,base,mask):
    with Image.open(path) as a:
        assert a.width>200 and a.height>400
        assert abs(a.width/a.height-390/844)<.03,('Unexpected screen geometry',a.size)
        s=a.convert('RGB').resize((SW,SH),Image.Resampling.LANCZOS)
    f=base.copy();f.paste(s,(X,Y),mask);return f
def render(e):
    id=e['id'];d=OUT/id;d.mkdir(exist_ok=True); raw=R/e['capture_dir'];voice=V/id
    t=json.loads((raw/'timeline.json').read_text());frames=sorted(t['frames'],key=lambda x:x['t']);times=[f['t'] for f in frames]
    assert len(frames)>6
    cues=[];cursor=0
    for i,c in enumerate(e['cues']):
        samples=decode(voice/c['voice_file']);assert samples.size>SR*.25 and np.isfinite(samples).all()
        assert db(samples)>-48,('Silent provider speech',id,i)
        # Keep natural speed; extend an episode rather than compress a phrase.
        duration=max(c['duration'],math.ceil((len(samples)/SR+1.15)*10)/10)
        cues.append(dict(c,output_start=cursor,output_duration=duration,voice_start=cursor+.18,voice_end=cursor+.18+len(samples)/SR))
        cursor+=duration
    # Round up to an integral 60fps frame count.
    total_frames=math.ceil(cursor*FPS-1e-7);duration=total_frames/FPS;total=round(duration*SR)
    narration=np.zeros(total,dtype=np.float32);intervals=[]
    for i,c in enumerate(cues):
        s=decode(voice/c['voice_file']);gain=min(.12/max(1e-9,float(np.sqrt(np.mean(s*s)))),.70/max(1e-9,float(np.max(np.abs(s)))))
        first=round(c['voice_start']*SR);last=first+len(s)
        assert last<=total and (not intervals or first>=intervals[-1][1])
        narration[first:last]=s*gain
        assert db(narration[first:last])>-32
        intervals.append((first,last))
        c.update(rms_dbfs=round(db(narration[first:last]),2),speed=1.0)
    write_wav(d/'Narration.wav',narration)
    verified=decode(d/'Narration.wav');assert len(verified)==total
    for a,b in intervals:assert db(verified[a:b])>-32
    # Original unobtrusive music bed, not a recording or imitation of a catalog song.
    tt=np.arange(total,dtype=np.float64)/SR
    bed=np.zeros(total,dtype=np.float64)
    chords=[(130.81,164.81,196.0),(110.,130.81,164.81),(87.31,110.,130.81),(98.,123.47,146.83)]
    for beat in np.arange(0,duration,.5):
        ix=int(beat*SR);n=min(int(.48*SR),total-ix)
        if n<=0:continue
        u=np.arange(n)/SR;env=np.sin(np.pi*np.minimum(1,u/.48))**2
        frequencies=chords[int(beat//4)%4]
        bed[ix:ix+n]+=.011*env*sum(np.sin(2*np.pi*f*u)+.18*np.sin(4*np.pi*f*u) for f in frequencies)
    bed*=np.minimum(1,tt/.25)*np.minimum(1,np.maximum(0,(duration-tt)/.35))
    mix=np.clip(narration+bed,-.9,.9)
    write_wav(d/'mix.wav',mix)
    background=bg(e);background.save(d/'background.png')
    base,mask=hardware(e['source']=='fixture-android' or e.get('cameraSource')=='prerecorded_original_animated_footage')
    # Captions are external to the phone. Drawtext files avoid shell escaping.
    filters=["[1:v]fps=60[phone]","[0:v][phone]overlay=x='(W-w)/2+11*sin(t*0.55)':y='178+8*sin(t*0.72)':eval=frame:format=auto"]
    for i,c in enumerate(cues):
        label=d/f'cue-{i}.txt';label.write_text(c['label'],encoding='utf-8')
        size=fontfit(c['label'],936,33,False).size
        filters[-1]+=f",drawtext=fontfile={FONT}:textfile={label}:fontsize={size}:fontcolor=0xcfc0ff:x=72:y=143:enable='gte(t,{c['output_start']:.6f})*lt(t,{c['output_start']+c['output_duration']:.6f})'"
    filters[-1]+=",format=yuv420p[v]"
    output=d/f'AnyMinus-{id}.mp4'
    cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-threads','2','-loop','1','-framerate','60','-i',str(d/'background.png'),'-f','rawvideo','-pix_fmt','rgba','-s',f'{PW}x{PH}','-r','30','-i','-','-i',str(d/'mix.wav'),'-filter_complex_threads','2','-filter_complex',';'.join(filters),'-map','[v]','-map','2:a:0','-c:v','libx264','-preset','veryfast','-crf','20','-threads','3','-c:a','aac','-b:a','160k','-movflags','+faststart','-frames:v',str(total_frames),'-t',f'{duration:.8f}',str(output)]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE);last=-1;buf=None;cue_index=0
    try:
        # Capture was continuous CDP screencast, not reconstructed controls or static mockups.
        # The source timeline is edited by cue; long load waits may be shortened.
        for i in range(math.ceil(total_frames/2)):
            at=i/30
            while cue_index+1<len(cues) and at>=cues[cue_index]['output_start']+cues[cue_index]['output_duration']:cue_index+=1
            c=cues[cue_index];f=min(1,max(0,(at-c['output_start'])/c['output_duration']))
            source=c['from']+(c['to']-c['from'])*f
            index=max(0,bisect.bisect_right(times,source)-1)
            if index!=last:
                buf=make_phone(raw/frames[index]['file'],base,mask).tobytes();last=index
            proc.stdin.write(buf)
    finally:
        if proc.stdin:proc.stdin.close()
        code=proc.wait()
    if code:raise RuntimeError('FFmpeg render failed '+str(code))
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(output)]))
    video=next(s for s in info['streams'] if s['codec_type']=='video')
    assert (video['width'],video['height'],video['avg_frame_rate'],int(video['nb_frames']))==(W,H,'60/1',total_frames),video
    assert abs(float(info['format']['duration'])-duration)<.10
    audio=decode(output)
    assert len(audio)>=total-1024,('Short decoded AAC',len(audio),total)
    for c,(a,b) in zip(cues,intervals):
        b=min(b,len(audio));x=narration[a:b];y=audio[a:b]
        correlation=float(np.dot(x,y)/max(1e-12,float(np.linalg.norm(x)*np.linalg.norm(y))))
        assert correlation>.65,('Missing/misplaced encoded speech',id,c['label'],correlation)
        c['encoded_speech_correlation']=round(correlation,4)
        print('PASS speech',id,c['voice_start'],c['voice_end'],c['encoded_speech_correlation'],flush=True)
    run(['ffmpeg','-v','error','-threads','2','-i',str(output),'-f','null','-'])
    run(['ffmpeg','-v','error','-y','-ss',str(min(2.5,duration/2)),'-i',str(output),'-frames:v','1','-vf','scale=540:960',str(d/'poster.jpg')])
    receipt={k:e.get(k) for k in ('id','name','category','source','revision','track','captureUrl','captureHarnessRevision','cameraSource','physicalDeviceVerified')}
    receipt.update(status='verified',duration=duration,frames=total_frames,width=W,height=H,fps=FPS,cues=cues,qa='decoded every speech window against exact PCM; full video decode; no accelerated narration',review_only=True)
    (d/'receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2))
    for f in d.iterdir():
        if f.name not in (output.name,'poster.jpg','receipt.json','Narration.wav'):f.unlink()
    print('PASS EPISODE',id,duration,flush=True)
group=int(sys.argv[1]); ids={f'{i:02d}' for i in range(group*4+1,group*4+5)}
for e in manifest['episodes']:
    if e.get('source')!='live' or not (e.get('track') or {}).get('id'):continue
    if e['id'] not in ids or e['status']!='voice_ready':continue
    try:render(e)
    except Exception as error:
        print('RENDER FAILED',e['id'],str(error)[:600],flush=True)
        d=OUT/e['id'];d.mkdir(exist_ok=True)
        (d/'failure.json').write_text(json.dumps({'id':e['id'],'status':'render_failed','reason':str(error)[:500]},ensure_ascii=False))
        # Never pass an unverified MP4 as ready.
        for f in d.glob('*.mp4'):f.unlink()
