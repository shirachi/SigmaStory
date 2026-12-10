import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const debugUrl = process.env.CHROME_DEBUG_URL || 'http://127.0.0.1:9438';
const files = createServer(async (req, res) => {
  const name = req.url === '/' ? 'index.html' : req.url.slice(1);
  if (!/^(index\.html|assets\/[\w.-]+)$/.test(name)) { res.writeHead(404).end(); return; }
  try {
    const data = await readFile(new URL('../dist/' + name, import.meta.url));
    res.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' : name.endsWith('.css') ? 'text/css' : 'text/html');
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => files.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + files.address().port;
const version = await (await fetch(debugUrl + '/json/version')).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise(resolve => ws.onopen = resolve);
const requests = new Map(), errors = [];
let nextId = 0, sessionId;
ws.onmessage = event => {
  const msg = JSON.parse(event.data);
  if (msg.id) { requests.get(msg.id)?.(msg); requests.delete(msg.id); }
  if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description);
};
function call(method, params = {}) {
  return new Promise(resolve => {
    requests.set(++nextId, resolve);
    ws.send(JSON.stringify({ id: nextId, method, params, sessionId }));
  });
}
async function evaluate(expression) {
  const reply = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (reply.result?.exceptionDetails) throw Error(reply.result.exceptionDetails.exception?.description);
  return reply.result?.result?.value;
}
async function until(expression) {
  for (let i = 0; i < 90; i++) {
    if (await evaluate(expression)) return;
    if (errors.length) throw Error(errors.join());
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  throw Error('Timed out waiting for ' + expression);
}
const click = selector => evaluate('document.querySelector(' + JSON.stringify(selector) + ').click()');
const { browserContextId } = (await call('Target.createBrowserContext', { disposeOnDetach:true })).result;
try {
  const { targetId } = (await call('Target.createTarget', { url:'about:blank', browserContextId })).result;
  sessionId = (await call('Target.attachToTarget', { targetId, flatten:true })).result.sessionId;
  await call('Runtime.enable');
  await call('Page.navigate', { url });
  await until("!!document.querySelector('[data-btn=guest-create]')");
  await click('[data-btn=guest-create]');
  await click('[data-pick-class=Archer]');
  await click('[data-btn=goto-design]');
  await click('[data-btn=start-game]');
  await until("Number(document.querySelector('[data-role=minimap-clock]').textContent.slice(-2)) > 0");
  await click('[data-btn=journal]');
  await until("!!document.querySelector('[data-role=diag-world-map]')");
  await click('[data-id=brineglass-reach][data-guide-action=pin]');
  await click('[data-tab=Hunts]');
  assert.equal(await evaluate("document.querySelectorAll('[data-guide-action=start]').length"),6);
  await click('[data-tab=Bestiary]');
  await click('[data-tab=Seals]');
  assert.equal(await evaluate("document.querySelectorAll('[data-guide-action=seal]').length"),8);
  await call('Page.reload');
  await until("document.querySelector('[data-btn=guest-resume]')?.hidden === false");
  await click('[data-btn=guest-resume]');
  await until("document.querySelector('[data-role=class-name]').textContent==='Archer'");
  assert.deepEqual(errors,[]);
  console.log('WebGL character creation, atlas pin, journal, the running minimap clock and local resume passed.');
} finally {
  sessionId = undefined;
  await call('Target.disposeBrowserContext', { browserContextId });
  ws.close();
  files.close();
}
