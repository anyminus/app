"""Integration test. Uses local files on an isolated test origin. Requires Playwright and Chromium."""
import os,json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'),
        args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
    page = browser.new_page(viewport={'width':390,'height':780},accept_downloads=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    def click(text):
        page.get_by_role('button',name=text).first.click(timeout=5000)
    def wait(expr, seconds=6):
        page.wait_for_function(expr,timeout=seconds*1000)
    def save(path):
        with page.expect_download() as d:
            click('Скачать')
        d.value.save_as(path)
        assert path.stat().st_size>10000
    root=Path(__file__).parent
    url='https://anyminus.github.io/app/game/'
    def static(route):
        name=route.request.url.split('?')[0].removeprefix(url) or 'index.html'
        assert '/' not in name
        route.fulfill(path=root/name)
    page.route(url+'**',static)
    store={}
    def relay(route):
        args=json.loads(route.request.post_data)
        token=args['token']
        assert len(token)==48
        if 'data' in args:
            assert len(args['data'])<130000
            store[token]=args['data']
        route.fulfill(json={'value':'ok' if 'data' in args else store[token]},headers={'Access-Control-Allow-Origin':'https://anyminus.github.io'})
    page.route('https://*.supabase.co/functions/v1/podhvati-link',relay)
    page.goto(url)
    click('Спеть с микрофоном')
    click('Разрешить')
    wait('mode==="run"')
    # Deterministic perfect line, using real time and the fake microphone.
    page.evaluate("setInterval(()=>{if(mode==='run')target=notes.find(n=>!n.done)?.x??0},25)")
    wait('mode==="result"',45)
    assert page.evaluate('score===40 && stars===4 && blocked===0 && peak===40 && !!voice && !mic')
    click('Позвать')
    assert not store
    click('Создать ссылку')
    wait('link!==""')
    challenge=page.evaluate('link')
    assert len(challenge)<180 and len(store)==1 and challenge.startswith(url+'#gorod.')
    page.screenshot(path=str(Path(tmp)/'link.png'))
    click('Назад')
    click('Сохранить клип')
    click('Записать')
    wait('clip && clip.size>0',20)
    save(Path(os.getenv('CLIP',Path(tmp)/'video')))
    page.goto('about:blank')
    page.goto(challenge)
    click('Играть без')
    click('Поехали')
    wait('mode==="run" && incoming && guest.duration===3 && !mic')
    click('Пауза')
    assert page.evaluate("mode==='paused'")
    click('Продолжить')
    page.keyboard.press('ArrowLeft')
    wait('target===-1')
    page.mouse.click(350,365)
    wait('target===1')
    click('Пауза')
    click('Выйти')
    page.evaluate("void (navigator.mediaDevices.getUserMedia=async()=>{throw Error()})")
    click('Спеть с микрофоном')
    click('Разрешить')
    click('Поехали')
    wait("mode==='run' && !useMic && !mic")
    page.evaluate("()=>{abort();notes=chart();resetCourse()}")
    for expr in [
     "t=notes[5].at;lane=0;streak=4;obstacles();return streak===0 && blocked===1",
     "resetCourse();lane=0;t=notes[13].at;obstacles();return shields===1",
     "lane=1;t=notes[14].at;streak=7;obstacles();return shields===0&&streak===7",
     "lane=-1;t=notes[19].at;obstacles();return frost===t+2.55",
     "resetCourse();lane=1;t=notes[7].at;obstacles();t=notes[8].at;obstacles();return stars===1&&blocked===0",
     "resetCourse();lane=-1;t=notes[7].at;obstacles();lane=1;t=notes[8].at;obstacles();return stars===0&&blocked===1"
    ]:
     assert page.evaluate("()=>{"+expr+"}"),expr
    assert not errors, errors
    print('PASS 40/40, 4 stars, obstacles, voice, encrypted URL relay, video, pause, controls, permission fallback')
    browser.close()
