"""Exercise capture, offline OCR, graph, chat, planning, settings and portable backups."""
import base64
import shutil
import threading
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright,expect

def run(page,address):
    errors=[]
    requests=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('request',lambda request:requests.append(request.url.split(':')[0]))
    page.set_default_timeout(5000)
    page.goto(address)
    def click(name):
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
    click('Keep Luma')
    click('Clear sample tasks')
    click('Remove')
    click('Memory')
    capture('My city is Pune','fact')
    click('Capture')
    page.get_by_label('Capture text').fill('My city is Mumbai')
    click('Archive previous and use new fact')
    capture('See Mumbai this week','thought')
    click('Graph')
    expect(page.get_by_label('Memory connections')).to_be_visible()
    assert len(saved()['entries'])==3 and saved()['entries'][-1]['archived']
    click('Capture')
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
    page.get_by_role('combobox',name='theme').select_option('Forest')
    page.get_by_role('combobox',name='weather').select_option('Snow')
    click('Close')
    click('Now')
    assert saved()['prefs']['theme']=='Forest'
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
            page.get_by_role('navigation').get_by_role('button',name=name,exact=True).click()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),(width,name)
    assert 'https' not in requests
    assert not errors,errors
    print('Offline flows, backup restore and viewport sweep passed')

if __name__=='__main__':
    path=Path(__file__).resolve().parents[1]/'dist'
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(path)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
        page=browser.new_page(viewport={'width':390,'height':844})
        run(page,'http://127.0.0.1:'+str(server.server_port))
        browser.close()
    server.shutdown()
