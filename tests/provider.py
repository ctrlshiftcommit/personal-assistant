"""Exercise setup, upgrades, response routing and the Android bridge contract in isolation."""
import json
import shutil
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

STORAGE = 'luma.companion.v1'


def run(browser, url):
    page = browser.new_page(viewport={'width': 360, 'height': 760})
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.goto(url)
    def button(label):
        return page.get_by_role('button', name=label, exact=True)
    def click(label):
        button(label).click()
    def snapshot():
        return page.evaluate("key => JSON.parse(localStorage.getItem(key))", STORAGE)
    def send(text):
        page.get_by_label('Message coach').fill(text)
        click('Send')
    def respond(route):
        data = route.request.post_data_json
        assert route.request.headers.get('authorization') == 'Bearer mock-token'
        calls.append(data)
        code, answer = responses.pop(0)
        route.fulfill(status=code, json={'choices': [{'message': {'content': answer}}]})

    # Simulate a 0.25 installation with saved data and no onboarding flag.
    page.wait_for_function("localStorage.getItem('luma.companion.v1') !== null")
    original = snapshot()
    original.pop('setupComplete')
    original['prefs'].pop('history')
    original.update(name='Nova', named=True, user='Sam', notes=[dict(id='1', text='private note',day='2026-01-01')])
    original['tasks']=[dict(title='Existing task',id='1',day='2026-05-02',time='10:00',minutes=30,category='Work',done=False),
                       dict(title='Sample',id='2',day='2026-05-02',time='11:00',minutes=15,category='Work',done=False,sample=True)]
    page.evaluate("([key,value])=>localStorage.setItem(key,JSON.stringify(value))", [STORAGE,original])
    page.reload()
    expect(page.get_by_label('Assistant name')).to_have_value('Nova')
    click('Continue')
    page.locator('textarea').fill('Use short answers.')
    page.get_by_text('Adjust personality').click()
    page.get_by_role('slider',name='Humor').fill('0')
    click('Continue')
    click('Test connection')
    expect(page.get_by_role('status')).to_contain_text('Enter your Groq API key')
    calls = []
    responses = [(401,''), (200,'Test passed'), (200,'Model answered'), (200,'Follow-up'),
                 (429,''), (200,'Retried'), (200,'Temporary answer'),
                 (200,'LUMA_TASK 2099-04-12 12:00 20 Prepare lunch'),
                 (200,'LUMA_REMEMBER My city is Pune'), (200,'LUMA_SET empathy 100')]
    page.route('https://api.groq.com/**',respond)
    page.get_by_label('API key',exact=True).fill('mock-token')
    click('Test connection')
    expect(page.get_by_role('status')).to_contain_text('rejected')
    expect(button('Start chatting')).to_have_count(0)
    click('Test connection')
    click('Start chatting')
    assert len(calls)==2 and all('Sam' not in str(c) and 'Nova' not in str(c) for c in calls)
    assert snapshot()['notes']==original['notes'] and len(snapshot()['tasks'])==1
    send('I am tired. Help me plan.')
    expect(page.get_by_text('Model answered')).to_be_visible()
    prompt=calls[-1]['messages'][0]['content']
    assert 'Avoid jokes' in prompt and 'Use short answers.' in prompt and 'Nova' in prompt
    assert 'Style scores' not in prompt and 'private note' not in prompt
    send('What about tomorrow?')
    expect(page.get_by_text('Follow-up')).to_be_visible()
    assert calls[-1]['messages'][-2]['content']=='Model answered'
    send('Try another approach.')
    click('Retry')
    expect(page.get_by_text('Retried')).to_be_visible()
    assert 'Rate limited' not in str(calls[-1])
    click('Temporary chat')
    send('Private question')
    expect(page.get_by_text('Temporary answer')).to_be_visible()
    assert len(calls[-1]['messages'])==2 and 'Use short answers.' not in str(calls[-1])
    click('Temporary chat')
    assert 'Private question' not in str(snapshot())
    page.once('dialog',lambda d:d.accept())
    send('Schedule lunch on April 12, 2099.')
    expect(page.get_by_text('Saved.',exact=False).first).to_be_visible()
    assert snapshot()['tasks'][-1]['title']=='Prepare lunch'
    page.once('dialog',lambda d:d.dismiss())
    send('Remember where I live.')
    expect(page.get_by_text('Cancelled. Nothing was saved.')).to_be_visible()
    assert not snapshot()['entries']
    page.once('dialog',lambda d:d.accept())
    send('Make the assistant more empathetic.')
    expect(page.get_by_text('Saved. Change empathy to 100.')).to_be_visible()
    assert snapshot()['personality']['Empathy']==100
    assert not responses and 'mock-token' not in json.dumps(snapshot())
    page.reload()
    expect(button('Open menu')).to_be_visible()
    expect(button('Connect AI')).to_be_visible()
    assert not errors,errors
    page.close()
    print('Upgrade, key errors, provider conversation, retry, privacy and approvals passed')


def bridge(browser,url):
    page=browser.new_page(viewport={'width':320,'height':700})
    page.set_default_timeout(5000)
    # A fake bridge exercises the browser side without using a physical credential or account.
    page.add_init_script("""window.Luma={call(action,raw){
      const data=JSON.parse(raw)
      if(action==='transport')return 'native'
      if(action==='keepKey'){sessionStorage.testHasKey=String(Boolean(data.key));return 'true'}
      if(action==='hasKey')return sessionStorage.testHasKey
      if(action==='complete'){
        window.lastRequest=data
        setTimeout(()=>window.lumaDevice({kind:'provider',text:JSON.stringify({
          id:data.id,status:200,body:JSON.stringify({choices:[{message:{content:'Bridge reply'}}]})
        })}),25)
        return 'started'
      }
      return ''
    }}""")
    page.goto(url)
    def click(label):
        page.get_by_role('button',name=label,exact=True).click()
    for _ in range(2):
        click('Continue')
    page.get_by_label('API key',exact=True).fill('bridge-test-key')
    page.get_by_label('Remember key').check()
    click('Test connection')
    click('Start chatting')
    page.reload()
    click('Open menu')
    click('Coach')
    page.get_by_label('Message coach').fill('Hello')
    click('Send')
    expect(page.get_by_text('Bridge reply')).to_be_visible()
    assert page.evaluate('lastRequest.saved && !lastRequest.key')
    assert 'bridge-test-key' not in page.evaluate('JSON.stringify(localStorage)')
    click('Settings')
    page.get_by_text('Models & usage').click()
    click('Disconnect and forget key')
    assert page.evaluate("sessionStorage.testHasKey")=='false'
    page.close()
    print('Android bridge simulation, credential persistence and disconnect passed')


if __name__=='__main__':
    path=Path(__file__).resolve().parents[1]/'dist'
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(path)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=shutil.which('chromium'))
        for test in (run,bridge):
            test(b,'http://127.0.0.1:'+str(server.server_port))
        b.close()
    server.shutdown()
