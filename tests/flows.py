"""Exercise capture, offline OCR, graph, chat, planning, settings and portable backups."""
import base64
import shutil
import threading
import argparse
from zipfile import ZipFile
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright,expect

def run(page,address):
    errors=[]
    requests=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('request',lambda request:requests.append(request.url))
    page.set_default_timeout(5000)
    page.clock.install(time="2026-05-02T09:00:00Z")
    page.goto(address + '/index.html')
    def click(name):
        if name in ['Now','Timeline','Coach','Insights','Memory']:
            page.get_by_role('button',name='Open menu',exact=True).click()
            return page.get_by_role('dialog').get_by_role('navigation').get_by_role('button',name=name,exact=True).click()
        page.get_by_role('button',name=name,exact=True).click()
    def saved():
        return page.evaluate("JSON.parse(localStorage.getItem('luma.companion.v1'))")
    def ask(text):
        page.get_by_label('Message coach').fill(text)
        click('Send')
    def command(name):
        click('Commands')
        page.get_by_role('dialog').get_by_role('button',name=name,exact=True).click()
    def capture(text,kind):
        click('Capture')
        page.get_by_label('Capture text').fill(text)
        click('Save '+kind)

    expect(page.locator('canvas.scenery')).to_have_count(0)
    expect(page.locator('.brand svg')).to_have_count(0)
    click('Continue')
    click('Continue')
    click('Use planner without AI')
    assert saved()['tasks']==[]
    expect(page.locator('canvas.scenery')).to_have_count(0)
    expect(page.locator('html')).to_have_attribute('data-theme','Graphite')
    click('Memory')
    capture('My city is Pune','fact')
    click('Capture')
    page.get_by_label('Capture text').fill('My city is Mumbai')
    click('Archive previous and use new fact')
    capture('See Mumbai this week','thought')
    page.get_by_label('Memory view').select_option('Graph')
    expect(page.get_by_label('Memory connections')).to_be_visible()
    assert len(saved()['entries'])==3 and saved()['entries'][-1]['archived']
    click('Capture')
    assert not any('/assets/ocr-' in url for url in requests)
    encoded=page.evaluate("""()=>{const a=document.createElement('canvas'); a.width=520;a.height=150;
    const c=a.getContext('2d');c.fillStyle='white';c.fillRect(0,0,520,150);c.fillStyle='black';
    c.font='bold 48px Arial';c.fillText('LUMA TOTAL 42',20,90);return a.toDataURL().split(',')[1]}""")
    page.locator('.scan input').set_input_files({'name':'sample.png','mimeType':'image/png','buffer':base64.b64decode(encoded)})
    expect(page.get_by_label('Capture text')).to_have_value('LUMA TOTAL 42',timeout=25000)
    click('Save document')
    click('Coach')
    ask('buy milk and apples')
    assert len([x for x in saved()['entries'] if x['kind']=='Shopping'])==2
    click('Branch after message 1')
    assert len(saved()['threads'])==1
    click('Temporary chat')
    ask('capture do not store this')
    expect(page.get_by_text('capture do not store this')).to_be_visible()
    assert 'do not store this' not in str(saved())
    click('Temporary chat')
    command('Appearance')
    expect(page.locator('canvas.scenery')).to_have_count(0)
    def palette():
        return page.evaluate('''() => ['--bg','--panel','--ink','--accent'].map(
            key => getComputedStyle(document.documentElement).getPropertyValue(key))''')
    original = palette()
    page.get_by_role('combobox',name='Home theme').select_option('Weather')
    page.get_by_role('combobox',name='Home weather').select_option('Snow')
    assert palette() == original
    page.get_by_role('combobox',name='App theme').select_option('Forest')
    click('Close')
    click('Now')
    assert saved()['prefs']['theme']=='Forest'
    def home_colors():
        return page.locator('main').evaluate('''el => ['--bg','--panel','--ink','--accent'].map(
            key => getComputedStyle(el).getPropertyValue(key))''')
    fixed = palette()
    day = home_colors()
    assert day != fixed
    expect(page.locator('header .brand')).to_have_text('Luma')
    expect(page.locator('header .brand svg')).to_have_count(0)
    for width, height in [(320,568), (430,932), (1280,800)]:
        page.set_viewport_size({'width':width,'height':height})
        scene = page.locator('canvas.scenery').bounding_box()
        panel = page.locator('.home > .columns').bounding_box()
        assert scene['height'] >= height/2
        assert height/2 <= panel['y'] < scene['height'], (width, panel, scene)
        assert page.locator('.home > .columns').evaluate(
            'el => getComputedStyle(el).backdropFilter.includes("blur")')
    page.set_viewport_size({'width':390,'height':844})
    page.clock.fast_forward(12*3600*1000)
    expect(page.locator('.weatherHome.night')).to_have_count(1)
    night = home_colors()
    assert night != day and palette() == fixed
    command('Appearance')
    assert page.locator('dialog').evaluate("el => getComputedStyle(el).getPropertyValue('--bg')")==fixed[0]
    page.get_by_role('combobox',name='Home weather').select_option('Rain')
    assert home_colors() != night
    page.get_by_role('combobox',name='Home theme').select_option('Match app')
    assert home_colors()==fixed
    expect(page.locator('canvas.scenery')).to_have_count(0)
    page.get_by_role('combobox',name='Home theme').select_option('Weather')
    click('Close')
    page.clock.fast_forward(12*3600*1000)
    click('Add task')
    page.get_by_label('Task name').fill('Draft report')
    page.get_by_text('Priorities, dependencies & steps',exact=False).click()
    click('Break it down')
    click('important')
    click('Save task')
    assert len(saved()['tasks'][0]['steps'])==4
    click('Planner')
    click('Essentials')
    click('Approve 1 changes')
    command('Goals')
    page.get_by_placeholder('Publish a book').fill('Learn French')
    click('Create goal & tasks')
    click('Close')
    assert len(saved()['tasks'])==5
    command('Privacy & backups')
    page.get_by_placeholder('At least 10 characters').fill('test-password-123')
    with page.expect_download() as download:
        click('Export encrypted backup')
    file=download.value.path()
    assert b'Learn French' not in file.read_bytes()
    click('Close')
    click('Memory')
    capture('This will be restored away','thought')
    command('Privacy & backups')
    page.get_by_placeholder('At least 10 characters').fill('test-password-123')
    page.once('dialog',lambda dialog:dialog.accept())
    page.locator('dialog input[type=file]').set_input_files(file)
    expect(page.locator('dialog')).to_have_count(0)
    assert 'restored away' not in str(saved())
    for width in (320,390,768,1024,1440):
        page.set_viewport_size({'width':width,'height':844})
        for name in ('Now','Insights','Memory','Timeline','Coach'):
            click(name)
            expect(page.locator('canvas.scenery')).to_have_count(int(name == 'Now'))
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),(width,name)
    assert all(url.startswith((address+'/', 'blob:', 'data:')) for url in requests), requests
    if address.startswith('https:'):
        assert any('/assets/ocr-' in url for url in requests)
    assert not errors,errors
    print('Offline flows, backup restore and viewport sweep passed')

def check_apk(page, apk):
    # Exercise the actual APK files under the same origin and MIME types as WebView.
    origin = 'https://appassets.androidplatform.net'
    types = {'.js': 'application/javascript', '.css': 'text/css',
             '.woff2': 'font/woff2', '.html': 'text/html'}
    with ZipFile(apk) as archive:
        def serve(route):
            url = route.request.url
            if not url.startswith(origin + '/'):
                route.abort()
                return
            path = url[len(origin):]
            route.fulfill(body=archive.read('assets' + path),
                          content_type=types[Path(path).suffix])
        page.route('**/*', serve)
        run(page, origin)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--apk', type=Path, help='Test the packaged Android web assets')
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        page = browser.new_page(timezone_id='UTC',viewport={'width':390,'height':844})
        if args.apk:
            check_apk(page, args.apk)
        else:
            path = Path(__file__).resolve().parents[1] / 'dist'
            server = ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(path)))
            threading.Thread(target=server.serve_forever,daemon=True).start()
            try:
                run(page,'http://127.0.0.1:'+str(server.server_port))
            finally:
                server.shutdown()
        browser.close()
