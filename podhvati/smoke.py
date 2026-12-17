"""Integration test. Run bundle.py first. Requires Playwright and Chromium."""
import os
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
    page.goto(Path('Anyminus-Play.html').resolve().as_uri())
    click('Спеть с микрофоном')
    click('Разрешить')
    wait('mode==="run"')
    # Deterministic perfect line, using real time and the fake microphone.
    page.evaluate("setInterval(()=>{if(mode==='run')target=notes.find(n=>!n.done)?.x??0},25)")
    wait('mode==="result"',45)
    assert page.evaluate('score===40 && stars===4 && blocked===0 && peak===40 && !!voice && !mic')
    click('Передать')
    click('Собрать')
    challenge = Path(tmp)/'duet.html'
    save(challenge)
    click('Назад')
    click('Сохранить клип')
    click('Записать')
    wait('clip && clip.size>0',20)
    save(Path(os.getenv('CLIP',Path(tmp)/'video')))
    page.goto(challenge.as_uri())
    click('Играть без')
    click('Поехали')
    wait('mode==="run" && incoming && guest.duration>3.5 && !mic')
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
     "t=5;lane=0;streak=4;obstacles();return streak===0 && blocked===1",
     "resetCourse();lane=0;t=9;obstacles();return shields===1",
     "lane=1;t=9.5;streak=7;obstacles();return shields===0&&streak===7",
     "lane=-1;t=12;obstacles();return frost===14.55",
     "resetCourse();lane=1;t=6;obstacles();t=6.5;obstacles();return stars===1&&blocked===0",
     "resetCourse();lane=-1;t=6;obstacles();lane=1;t=6.5;obstacles();return stars===0&&blocked===1"
    ]:
     assert page.evaluate("()=>{"+expr+"}"),expr
    assert not errors, errors
    print('PASS 40/40, 4 stars, obstacles, voice, file relay, video, pause, controls, permission fallback')
    browser.close()
