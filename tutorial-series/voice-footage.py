"""Generate review narration once; all following jobs reuse these exact MP3s."""
import json, os, pathlib, urllib.request, urllib.error, subprocess, re
raw=pathlib.Path('series-raw'); out=pathlib.Path('series-voice'); out.mkdir(exist_ok=True)
key=os.environ.get('ELEVENLABS_API_KEY','')
if not key: raise SystemExit('ELEVENLABS_API_KEY unavailable')
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*a,**k): return None
opener=urllib.request.build_opener(NoRedirect())
def api(path,payload=None):
    req=urllib.request.Request('https://api.elevenlabs.io'+path,data=json.dumps(payload,ensure_ascii=False).encode() if payload is not None else None,headers={'xi-api-key':key,'Content-Type':'application/json'})
    try:
        with opener.open(req,timeout=60) as response: return response.read()
    except urllib.error.HTTPError as error:
        raise RuntimeError('ElevenLabs HTTP '+str(error.code)) from None
tier='unknown'; remaining=None
try:
    account=json.loads(api('/v1/user/subscription'))
    tier=str(account.get('tier','unknown')).lower()
    if not re.fullmatch(r'[a-z0-9_-]+',tier): tier='unknown'
    if isinstance(account.get('character_count'),int) and isinstance(account.get('character_limit'),int):
        remaining=account['character_limit']-account['character_count']
except RuntimeError as error:
    print('Subscription access unavailable:',error)
# No purchases, subscription changes, or usage beyond this explicit batch.
manifest={'model':'eleven_v4','voice':'George','voice_id':'JBFqnCBsd6RMkjVDRZzb','tier':tier,'commercial_license_verified':False,'review_only':True,'brand':'ЭниМинус','episodes':[]}
planned=[]
for n in [10]:
    id=f'{n:02d}'; candidates=[raw/id]
    chosen=next((x for x in candidates if (x/'timeline.json').is_file()),None)
    if chosen is None:
        manifest['episodes'].append({'id':id,'status':'capture_missing'}); continue
    timeline=json.loads((chosen/'timeline.json').read_text())
    assert timeline['id']==id and timeline['frames'] and timeline['cues']
    if timeline.get('source')!='live' or not (timeline.get('track') or {}).get('id'):
        manifest['episodes'].append({'id':id,'status':'rejected_non_catalog_capture'}); continue
    assert timeline.get('cameraSource')=='prerecorded_original_animated_footage' and timeline.get('physicalDeviceVerified') is False
    planned.append((id,chosen,timeline))
characters=sum(len(c['speech']) for _,_,t in planned for c in t['cues'])
assert characters<=3000,('Narration cap exceeded',characters)
if remaining is not None and remaining < characters*2:
    raise SystemExit('Not enough confirmed remaining credits; refuse possible overage')
manifest['characters']=characters
for id,chosen,t in planned:
    d=out/id;d.mkdir(exist_ok=True)
    episode={k:t[k] for k in ('id','name','category','source','track')}
    episode['revision']=t.get('revision')  # Live deployed build SHA may be unknown; never invent it.
    episode['captureUrl']=t.get('captureUrl')
    episode['captureHarnessRevision']=t.get('captureHarnessRevision')
    episode['cameraSource']=t['cameraSource']
    episode['physicalDeviceVerified']=False
    episode.update(capture_dir=chosen.name,status='voice_pending',cues=[])
    try:
        for i,c in enumerate(t['cues']):
            txt=c['speech']
            assert 'Майнас' not in txt and 'майнус' not in txt.lower() and 'ЭниМайнус' not in txt
            p=d/f'phrase-{i}.mp3'
            p.write_bytes(api('/v1/text-to-speech/'+manifest['voice_id']+'?output_format=mp3_44100_128',{'text':txt,'model_id':manifest['model'],'language_code':'ru'}))
            length=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nk=1:nw=1',str(p)]))
            if not (0.25<length<20): raise RuntimeError('Invalid phrase duration')
            episode['cues'].append(dict(c,voice_file=p.name,voice_duration=length))
        episode['status']='voice_ready'
        print('VOICE READY',id,episode['source'],len(episode['cues']),flush=True)
    except Exception as error:
        episode.update(status='voice_failed',reason=str(error)[:250])
        print('VOICE FAILED',id,type(error).__name__,flush=True)
        # A provider refusal is a stop signal, not an invitation to repeatedly spend credits.
        if isinstance(error,RuntimeError) and str(error).startswith('ElevenLabs HTTP '):
            manifest['episodes'].append(episode);break
    manifest['episodes'].append(episode)
    (out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
print('VOICE SUMMARY',sum(e.get('status')=='voice_ready' for e in manifest['episodes']),'/ 16; license review required; no public distribution')
