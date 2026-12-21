"""Run against the production bundle after npm run build. Requires Python Playwright."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import shutil
import threading

from playwright.sync_api import sync_playwright, expect


def check(browser, port, width):
    page = browser.new_page(timezone_id="UTC", viewport=dict(width=width, height=844))
    errors, requests = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: requests.append(request.url))
    page.set_default_timeout(4000)
    page.clock.install(time="2026-05-02T09:00:00Z")
    page.goto(f'http://127.0.0.1:{port}')
    def click(name):
        if name in ['Now','Timeline','Coach','Insights','Memory']:
            page.get_by_role('button',name='Open menu',exact=True).click()
            return page.get_by_role('dialog').get_by_role('navigation').get_by_role('button',name=name,exact=True).click()
        page.get_by_role('button', name=name, exact=True).click()
    def fill(label, text):
        page.get_by_label(label, exact=True).fill(text)
    def saved():
        return page.evaluate("JSON.parse(localStorage.getItem('luma.companion.v1'))")
    def fits():
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    fits()
    fill('Assistant name', 'Nova')
    click('Continue')
    click('Continue')
    click('Use planner without AI')
    assert saved()['tasks']==[]
    click('Add task')
    fill('Task name', 'Write article')
    fill('Start time', '09:00')
    fill('Minutes', '10')
    click('Save task')
    click('Dismiss')
    click('Focus on Write article')
    page.clock.fast_forward('05:05')
    click('On track')
    page.reload()
    assert page.get_by_role('timer').inner_text().startswith('04:')
    click('Exit focus')
    click('Start 5 min · Write article')
    click('Complete task')
    assert saved()['tasks'][0]['done']
    assert [o['style'] for o in saved()['outcomes']]==['Full session','Quick start']
    click('Reopen Write article')
    page.locator('.review').click()
    fill('What went well?', 'Private review')
    page.get_by_role('checkbox').check()
    click('Save review')
    click('Timeline')
    click('2026-05-03')
    expect(page.get_by_text('Write article',exact=True)).to_be_visible()
    click('Next month')
    click('Jump to today')
    click('Memory')
    fill('New note', 'Private note')
    click('Save note')
    click('Now')
    click('Customize home')
    click('Move Coach up')
    page.get_by_role('checkbox',name='Daily review').uncheck()
    click('Close')
    click('Coach personality')
    page.get_by_role('slider').first.fill('100')
    click('Close')
    click('Coach')
    fill('Message coach','Name yourself Luna')
    click('Send')
    expect(page.get_by_text('Luna',exact=True)).to_be_visible()
    page.reload()
    assert saved()['name']=='Luna' and saved()['layout'][0]=='Coach'
    assert saved()['personality']['Firmness']==100 and saved()['hidden']==['Daily review']
    assert all(u.startswith('http://127.0.0.1:') for u in requests), requests
    sent=[]
    def mock(route):
        sent.append(route.request.post_data)
        route.fulfill(json={'choices':[{'message':{'content':'Mocked response'}}]})
    page.route('https://api.groq.com/**',mock)
    click('Settings')
    page.get_by_text('Models & usage').click()
    fill('API key','fake-test-key')
    click('Test connection')
    click('Save connection')
    assert 'Nova' not in sent[0] and 'Write article' not in sent[0]
    sent.clear()
    click('Close')
    fill('Message coach','Make a plan')
    click('Send')
    expect(page.get_by_text('Mocked response')).to_be_visible()
    assert len(sent)==1 and 'Private' not in sent[0] and 'Write article' in sent[0]
    assert 'fake-test-key' not in json.dumps(saved())
    for name in ['Now','Memory','Insights','Timeline','Coach']:
        click(name)
        fits()
    assert not errors,errors
    page.close()
    print(f'Passed at {width}px')


if __name__=='__main__':
    path=Path(__file__).resolve().parents[1] / 'dist'
    handler=partial(SimpleHTTPRequestHandler, directory=str(path))
    server=ThreadingHTTPServer(('127.0.0.1', 0),handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(executable_path=shutil.which('chromium'))
        for size in [390,1280]:
            check(browser,server.server_port,size)
        browser.close()
    server.shutdown()
