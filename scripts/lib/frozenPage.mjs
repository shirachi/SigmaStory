// Runs inside the game page, before the game's own code, for compare-slice.mjs.
//
// It makes a run repeatable: time only moves when the check steps it, Math.random is seeded, and there is no audio
// clock. Two builds with the same behaviour then produce the same panels, the same scene and the same pixels. It
// reads the renderer through the hook Three.js offers its developer tools, so the game needs no test code.
export function frozenPage() {
  if (location.protocol === 'about:') return;
  const realTimeout = window.setTimeout.bind(window);
  const FRAME_MS = 1000 / 60;

  // ---- Time and chance
  let now = 0, ids = 0, state = 1;
  const frames = new Map(), timers = new Map();
  performance.now = () => now;
  Date.now = () => 1_700_000_000_000 + Math.round(now);
  window.requestAnimationFrame = (cb) => { frames.set(++ids, cb); return ids; };
  window.cancelAnimationFrame = (id) => { frames.delete(id); };
  const timer = (repeat) => (cb, ms = 0, ...args) => {
    timers.set(++ids, { at: now + Math.max(1, ms), every: repeat ? Math.max(1, ms) : 0, run: () => cb(...args) });
    return ids;
  };
  window.setTimeout = timer(false);
  window.setInterval = timer(true);
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  const reseed = (seed) => { state = seed >>> 0; };
  Math.random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  reseed(0x51a3a);
  window.AudioContext = window.webkitAudioContext = undefined;

  function step(count) {
    for (let i = 0; i < count; i++) {
      now += FRAME_MS;
      for (const [id, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) {
        if (t.at > now || !timers.has(id)) continue;
        if (t.every) t.at += t.every; else timers.delete(id);
        t.run();
      }
      const due = [...frames.values()];
      frames.clear();
      for (const cb of due) cb(now);
    }
  }

  // ---- The scene, and every group that is ever built (far map chunks are only mounted near the hero)
  let scene = null;
  const built = new Set();
  window.__THREE_DEVTOOLS__ = new EventTarget();
  window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
    if (!detail.isScene || scene) return;
    scene = detail;
    const object3d = Object.getPrototypeOf(Object.getPrototypeOf(detail));
    const add = object3d.add;
    object3d.add = function (...children) { built.add(this); return add.apply(this, children); };
  });

  const hashInts = (ints, seed = 0x811c9dc5) => {
    let h = seed | 0;
    for (let i = 0; i < ints.length; i++) h = Math.imul(h ^ ints[i], 0x01000193) ^ (h >>> 15);
    return (h >>> 0).toString(16).padStart(8, '0');
  };
  const hashText = (text) => hashInts(Uint16Array.from({ length: text.length }, (_, i) => text.charCodeAt(i)));
  const hashArray = (a) => hashInts(a.byteOffset % 4 === 0 && a.byteLength % 4 === 0 ? new Int32Array(a.buffer, a.byteOffset, a.byteLength / 4) : new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
  const n = (v) => { const r = Math.round(v * 1000) / 1000; return r === 0 ? '0' : String(r); };

  const geometryHashes = new Map(), imageHashes = new Map();
  function geometryHash(geo) {
    const key = `${geo.uuid}:${Object.values(geo.attributes).map((a) => a.version).join()}`;
    let hash = geometryHashes.get(key);
    if (!hash) {
      const parts = Object.keys(geo.attributes).sort().map((name) => `${name}${geo.attributes[name].itemSize}:${hashArray(geo.attributes[name].array)}`);
      if (geo.index) parts.push(`index:${hashArray(geo.index.array)}`);
      geometryHashes.set(key, hash = hashText(`${parts.join()}|${geo.drawRange.start},${geo.drawRange.count}`));
    }
    return hash;
  }
  function textureHash(texture) {
    if (!texture) return '-';
    const image = texture.image;
    const key = `${texture.source.uuid}:${texture.version}`;
    let hash = imageHashes.get(key);
    if (!hash) {
      if (image?.getContext) hash = hashArray(image.getContext('2d').getImageData(0, 0, image.width, image.height).data);
      else if (image?.data) hash = hashArray(image.data);
      else hash = hashText(image?.src ?? 'none');
      imageHashes.set(key, hash = `${image?.width}x${image?.height}:${hash}`);
    }
    return [hash, texture.wrapS, texture.wrapT, texture.magFilter, texture.minFilter, n(texture.repeat.x), n(texture.repeat.y), n(texture.offset.x), n(texture.offset.y)].join(',');
  }
  const materialText = (m) => [m.type, m.color?.getHexString(), m.emissive?.getHexString(), n(m.emissiveIntensity ?? 0), n(m.opacity), m.transparent, m.side, m.depthWrite, m.depthTest, n(m.alphaTest), m.blending, m.vertexColors, m.flatShading, m.visible,
    n(m.rotation ?? 0), m.sizeAttenuation, textureHash(m.map)].join(' ');

  function describe(root, label, lines) {
    root.updateMatrixWorld(true);
    const visit = (o, hidden) => {
      const off = hidden || !o.visible;
      if (o.isLight) lines.push(`${label}|${o.type}|${o.color.getHexString()} ${n(o.intensity)} ${off}|${[...o.matrixWorld.elements].map(n).join()}`);
      else if (o.geometry) {
        const instanced = o.isInstancedMesh ? ` x${o.count}:${hashArray(o.instanceMatrix.array)}${o.instanceColor ? hashArray(o.instanceColor.array) : ''}` : '';
        lines.push([label, o.type, `${o.geometry.type} ${geometryHash(o.geometry)}${instanced}`, [].concat(o.material).map(materialText).join(' + '),
          `${off ? 'hidden' : 'shown'} cast ${o.castShadow} receive ${o.receiveShadow} order ${o.renderOrder}`, [...o.matrixWorld.elements].map(n).join()].join('|'));
      }
      for (const child of o.children) visit(child, off);
    };
    visit(root, false);
  }

  const canvases = () => [...document.querySelectorAll('#hud-layer canvas')].map((c) => `${c.dataset.role}:${c.width}x${c.height}:${c.width && c.height ? hashText(c.toDataURL()) : 'empty'}`);
  const panels = () => {
    const html = document.getElementById('hud-layer').innerHTML.replace(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+/g, (url) => `data:${hashText(url)}`);
    const fields = [...document.querySelectorAll('#hud-layer input, #hud-layer select')].map((el) => `${el.name || el.dataset.setting || el.dataset.adminField || el.type}=${el.value}${el.checked ? '*' : ''}${el.disabled ? ' off' : ''}`);
    return html.split(/(?=<)/).map((line) => line.trim()).filter(Boolean).concat(fields, canvases());
  };

  const target = () => document.getElementById('game-canvas');
  const key = (type, code) => target().dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }));
  window.__check = {
    step,
    reseed,
    /** Lets fetches and image decodes finish in real time, with game time stopped. */
    settle: (ms) => new Promise((done) => realTimeout(done, ms)),
    press(code, frameCount = 2) { key('keydown', code); step(frameCount); key('keyup', code); },
    hold(code, frameCount) { key('keydown', code); step(frameCount); key('keyup', code); },
    aim(x, y) { target().dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true })); },
    /** Clicks the first element that matches, open panel or not; false when there is none. */
    click(selector) { const el = document.querySelector(selector); if (!el) return false; el.click(); return true; },
    count: (selector) => document.querySelectorAll(selector).length,
    attributes: (selector, name) => [...document.querySelectorAll(selector)].map((el) => el.getAttribute(name)),
    hover(selector, index) { const el = document.querySelectorAll(selector)[index]; const box = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent('mouseenter', { clientX: box.left + 8, clientY: box.top + 8 })); },
    set(selector, value, event) { const el = document.querySelector(selector); el.value = value; el.dispatchEvent(new Event(event, { bubbles: true })); },
    /** What the player sees now: the panels, the mounted scene and the pixels of the last frame (step first). */
    capture() {
      step(1);
      const image = target().toDataURL('image/png'); // must be read in the same task as the frame
      const lines = [];
      describe(scene, 'scene', lines);
      return { panels: panels(), scene: lines.sort(), image };
    },
    /** Every mesh of the whole world, including the map chunks that are not mounted. */
    world() {
      const lines = [];
      for (const root of built) if (!root.parent && root !== scene) describe(root, 'unmounted', lines);
      describe(scene, 'scene', lines);
      return lines.sort();
    },
  };
}
