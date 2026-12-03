"""Timbre demo: the landing page, then the public profile of Alex, a fictional person. Signed out, read only.

    reshoot web storyboard.py takes/web.mp4

The holds are timed to voiceover.m4a: mix.py says where each phrase goes in its beat.
"""
from reshoot import web

URL = "https://www.timbreai.net/"
SIZE = "1280x720@2"
THEME = "light"
ZOOM = {"scale": 1.0, "watch": False, "lead": 0.1}  # only __demo.zoom() moves the camera

# Next.js changes history right after a page loads, which reshoot 0.3.15 takes for a new page and then waits for a
# load event that never comes. If the document is already complete, carry on.
_run = web.Page.run
async def run(self, js):
    result = await _run(self, js)
    if not self.loaded.is_set() and await _run(self, "return document.readyState") == "complete":
        self.loaded.set()
    return result
web.Page.run = run

# go(sel, top) scrolls until sel is `top` pixels below the window's top; rule(words) finds a rule's card; zoom(e, scale,
# {x, y, w, h}) zooms on part of e, since reshoot won't enlarge something as wide as the page.
GO = """const go = (e, top = 110, ms = 1100) => { e = typeof e === 'string' ? document.querySelector(e) : e;
  return __demo.scroll(e.getBoundingClientRect().top - top, {ms}); };
const rule = (words) => [...document.querySelectorAll('li')].find(li =>
  [...li.querySelectorAll(':scope > p')].some(p => p.textContent.startsWith(words)));
const zoom = (e, scale, {x = 0, y = 0, w = 300, h = 200} = {}) => {
  const b = e.getBoundingClientRect(), box = new DOMRect(b.left + x, b.top + y, w, h), t = document.createElement('i');
  t.getBoundingClientRect = () => box; t.scrollIntoView = () => {}; __demo.zoomOut(); __demo.zoom(t, {scale}); };
"""

BEATS = [
    ("hook", "__demo.hide(); await __demo.sleep(700); __demo.zoom('h1', {scale: 1.45}); await __demo.sleep(3700); __demo.zoomOut()", 0.8),
    ("compare", """const panel = document.querySelector('#demo [aria-label^="Example of"]');
        await __demo.scroll(panel.getBoundingClientRect().top - 100, {ms: 1400});
        const [generic, timbre] = document.querySelectorAll('#demo figure');
        await __demo.sleep(150); __demo.zoom(generic, {scale: 2.1}); await __demo.sleep(2150);
        __demo.zoomOut(); __demo.zoom(timbre, {scale: 2.1}); await __demo.sleep(2700); __demo.zoomOut()""", 0.5),
    ("click", "__demo.show(); await __demo.click('header a[href=\"/sample\"]'); await __demo.waitFor('#in-h', 15000)", 0.1),
    ("alex", GO + "__demo.hide(); await __demo.sleep(300); zoom(document.querySelector('h1'), 1.6, {w: 600, h: 150}); await __demo.sleep(2200); __demo.zoomOut()", 0.6),
    ("inputs", GO + """const [talk, wrote] = document.querySelectorAll('details'); __demo.show();
        await __demo.click(talk.querySelector('summary')); await __demo.sleep(150);
        await __demo.click(wrote.querySelector('summary')); __demo.hide();
        await go('#in-h', 50, 900); await __demo.sleep(150);
        const [email, text] = wrote.querySelectorAll('li');
        __demo.zoom(talk.querySelector('li'), {scale: 1.9}); await __demo.sleep(1300);
        __demo.zoomOut(); __demo.zoom(email, {scale: 1.9}); await __demo.sleep(2500);
        zoom(text, 2.3, {w: 440, h: 90}); await __demo.sleep(1300); __demo.zoomOut()""", 0.5),
    ("rules", GO + """await go('#out-h', 60, 1500); await __demo.sleep(100);
        zoom(document.querySelector('[aria-labelledby="out-h"] > .ring-ember'), 1.35, {x: 92, w: 750, h: 200}); await __demo.sleep(1500); __demo.zoomOut();
        const r = rule('Lead with the point'); await go(r, 130, 1000); await __demo.sleep(150);
        zoom(r, 1.35, {x: 84, w: 750, h: 220}); await __demo.sleep(3400); __demo.zoomOut()""", 0.5),
    ("casual", GO + """const r = rule('In casual texts'); await go(r, 170, 1800); await __demo.sleep(150);
        zoom(r, 1.46, {x: 20, w: 700, h: 200}); await __demo.sleep(2700); __demo.zoomOut()""", 0.5),
    # headless Chrome refuses clipboard writes; a real window allows them, so let the button succeed
    ("export", GO + """navigator.clipboard.writeText = async () => {};
        await go('#exp-h', 60, 1500); await __demo.sleep(150);
        const [skill, gpt] = document.querySelectorAll('[aria-labelledby="exp-h"] > div > div');
        zoom(skill, 1.8, {w: 480, h: 360});
        await __demo.scroll(260, {sel: skill.querySelector('pre'), ms: 900});
        __demo.show(); zoom(skill, 1.6, {y: 300, w: 560, h: 290}); await __demo.click(skill.querySelector('button')); await __demo.sleep(500);
        __demo.hide(); zoom(gpt, 1.8, {w: 480, h: 360}); await __demo.sleep(2700); __demo.zoomOut()""", 0.8),
]
