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
    page.on("console",lambda x:print(x.text))
    page.on("requestfailed",lambda x:print(x.url.split("#")[0],x.failure))
    page.on('pageerror', lambda e: (print(e),errors.append(str(e))))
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
            assert len(args['data'])<176000
            store[token]=args['data']
        route.fulfill(json={'value':'ok' if 'data' in args else store[token]},headers={'Access-Control-Allow-Origin':'https://anyminus.github.io'})
    page.route('https://*.supabase.co/functions/v1/podhvati-link',relay)
    page.goto(url)
    click("Настройки")
    click("Сектор Газа")
    wait("mode==='home' && id==='bomzh'")
    assert page.evaluate("url()")==url+"#duet.bomzh"
    page.goto("about:blank")
    for key in ['gorod','bomzh']:
        page.goto(url+'#duet.'+key)
        for i in [0,1]:
            click('Как играть')
            click('Включить')
            wait("mode==='run'",12)
            wait("t>1",8)
            assert page.locator("#ui").evaluate("el=>el.className")==""
            assert page.evaluate('current.pcm.some(v=>Math.abs(v)>.001)')
            page.evaluate("start-=plan.split")
            wait("t>plan.split")
            page.evaluate("start-=plan.length")
            wait("mode==='result'")
            click('Создать ссылку')
            wait('codes.length===tracks.length')
            print(key,i,len(store))
            before=page.evaluate("tracks.map(total)")
            link=page.evaluate("url()")
            page.goto('about:blank')
            page.goto(link)
            wait("mode==='home'||mode==='result'")
            assert page.evaluate('tracks.length')==i+1
            assert page.evaluate("tracks.map(total)")==before
        click('Послушать дуэт')
        wait("mode==='run'")
        page.evaluate('start-=plan.length')
        wait("seat===1")
        click('Остановить')
        click('Новая игра')
        wait("mode==='home'")
    assert not errors,errors
    print('PASS')
