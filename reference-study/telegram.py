import json, os, re, subprocess, tempfile, urllib.request, urllib.parse, sys
from pathlib import Path
from bs4 import BeautifulSoup
from PIL import Image, ImageDraw

OUT=Path('reference-out'); OUT.mkdir(exist_ok=True)
HEADERS={'User-Agent':'Mozilla/5.0 (compatible; AnyMinus reference research)'}
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url,headers=HEADERS),timeout=45) as r:
        return r.read()
def doc(url): return BeautifulSoup(get(url),'html.parser')
def videos(soup,base):
    out=[]
    for video in soup.find_all('video'):
        src=video.get('src') or next((s.get('src') for s in video.find_all('source') if s.get('src')),None)
        if src: out.append((urllib.parse.urljoin(base,src),video))
    return out
posts=[
(459,'Signed Gifts','aug','Signed Gifts'),
(458,'Placeholders for App Updates','aug','Placeholders for App Updates'),
(457,'Inline Documents','aug','Inline Documents'),
(456,'Buttons Inside Messages','aug','Buttons inside Messages'),
(455,'Welcome Messages','aug','Welcome Messages'),
(453,'350 Million GIFs','jul','350 Million GIFs'),
(452,'Ephemeral Bot Messages','jul','Ephemeral Bot Messages'),
(451,'Telegram Communities','jul','Telegram Communities'),
(450,'Rich Text Editor','jul','Rich Text Editor'),
(448,'AI Admins for Groups','jun','Guardian Bots for Group Chats')]
blogs={'aug':'https://telegram.org/blog/welcome-messages-buttons-TG-13','jul':'https://telegram.org/blog/communities-editor-invisible-messages','jun':'https://telegram.org/blog/watch-apps-and-more'}
single='--only-444' in sys.argv
if single:
    posts=[(444,'Expanded Emoji and Sticker Search','may','Expanded Emoji and Sticker Search')]
    blogs={'may':'https://telegram.org/blog/ai-bot-revolution-11-new-features'}
blogmedia={}
for key,url in blogs.items():
    try:
        soup=doc(url); entries=[]
        for src,video in videos(soup,url):
            heading=video.find_previous(['h2','h3','h4','h5'])
            entries.append((heading.get_text(' ',strip=True) if heading else '',src))
        blogmedia[key]=entries
        print('BLOG',key,entries,flush=True)
    except Exception as e: print('BLOG ERROR',key,str(e),flush=True)
def cmd(args): return subprocess.check_output(args,stderr=subprocess.STDOUT)
def capture(src, label, ident, variant):
    with tempfile.TemporaryDirectory() as tmp:
        f=Path(tmp)/'video.mp4'; f.write_bytes(get(src))
        probe=json.loads(cmd(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(f)]))
        v=next(s for s in probe['streams'] if s['codec_type']=='video')
        duration=float(probe['format']['duration'])
        if not (0<duration<120): raise ValueError('duration '+str(duration))
        fractions=[.015,.15,.3,.45,.6,.75,.9,.98]
        sheet=Image.new('RGB',(1280,2*232+40),'#f0f0f0')
        d=ImageDraw.Draw(sheet); d.text((10,12),f'{ident} {label} | {duration:.2f}s | {v["width"]}x{v["height"]} | {variant}',fill='black')
        for i,q in enumerate(fractions):
            t=min(duration-.05,max(0,duration*q))
            im=Path(tmp)/f'{i}.jpg'
            cmd(['ffmpeg','-hide_banner','-loglevel','error','-ss',str(t),'-i',str(f),'-frames:v','1','-vf','scale=310:204:force_original_aspect_ratio=decrease','-y',str(im)])
            img=Image.open(im).convert('RGB'); x=(i%4)*320;y=40+(i//4)*232
            sheet.paste(img,(x+(320-img.width)//2,y+(204-img.height)//2))
            d.text((x+10,y+208),f'{t:.2f}s',fill='black')
        name=f'{ident}-{variant}.jpg';sheet.save(OUT/name,quality=93)
        return {'source':src,'variant':variant,'sheet':name,'duration':duration,'width':v['width'],'height':v['height'],'fps':v['avg_frame_rate'],'audio':[{'codec':s['codec_name']} for s in probe['streams'] if s['codec_type']=='audio']}
report=[]
for ident,label,blog,heading in posts:
    url=f'https://t.me/telegram/{ident}?embed=1&mode=tme'
    record={'post':ident,'title':label,'post_url':f'https://t.me/telegram/{ident}','blog':blogs[blog]}
    try:
        soup=doc(url)
        vs=videos(soup,url); print('POST',ident,[(x[0]) for x in vs],flush=True)
        if vs: record.update(capture(vs[0][0],label,ident,'channel'))
        else: record['channel_error']='No public HTML video source in embed'
    except Exception as e: record['channel_error']=str(e)
    if 'sheet' not in record:
        matches=[(h,s) for h,s in blogmedia.get(blog,[]) if heading.lower() in h.lower()]
        for h,src in matches[:1]:
            try: record.update(capture(src,label,ident,'blog'))
            except Exception as e: record['blog_error']=str(e)
    report.append(record); print(json.dumps(record),flush=True)
    (OUT/'report.json').write_text(json.dumps(report,indent=2))
# If a post had no accessible moving image, inspect the next confirmed channel clips as additional references.
for ident,label in ([] if single else [(447,'Rich Text Formatting for Bots'),(446,'Watch Apps'),(444,'Expanded Emoji and Sticker Search'),(443,'Custom AI Styles')]):
    if len([r for r in report if 'sheet' in r])>=10: break
    url=f'https://t.me/telegram/{ident}?embed=1&mode=tme'; record={'post':ident,'title':label,'post_url':f'https://t.me/telegram/{ident}','additional':True}
    try:
        vs=videos(doc(url),url)
        if vs: record.update(capture(vs[0][0],label,ident,'channel'))
        else: record['channel_error']='No public HTML video source'
    except Exception as e: record['channel_error']=str(e)
    report.append(record); print(json.dumps(record),flush=True)
    (OUT/'report.json').write_text(json.dumps(report,indent=2))
print('Extracted',sum('sheet' in r for r in report),'contact sheets',flush=True)
