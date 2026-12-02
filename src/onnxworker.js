// Runs src/onnx.js off the main thread so the window stays responsive. CPU only.
importScripts('onnx.js');
const models = new Map();
self.onmessage = e => {
  const m = e.data;
  try {
    if (m.cmd === 'load') { models.set(m.name, self.SMA_ONNX.load(m.bytes)); self.postMessage({ id: m.id, ok: true }); }
    else if (m.cmd === 'run') {
      const mod = models.get(m.name); if (!mod) throw new Error('Model not loaded');
      const out = mod.run({ [mod.inputs[0]]: m.input }, p => self.postMessage({ id: m.id, progress: p })), res = {};
      const first = mod.outputs[0]; res[first] = { d: out[first].d, a: out[first].a };
      self.postMessage({ id: m.id, ok: true, out: res[first] }, [res[first].a.buffer]);
    }
  } catch (err) { self.postMessage({ id: m.id, error: String(err && err.message || err) }); }
};
