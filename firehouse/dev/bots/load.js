// Loads the rules (js/levels.js, route.js, round.js) and the engine into node, without the page.
const fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const root = path.join(__dirname, '..', '..');
global.self = global;
if (!global.Round)
  for (const f of ['levels', 'route', 'round'])
    vm.runInThisContext(fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8'), { filename: f + '.js' });
module.exports = async () => {
  const b64 = /ENGINE_WASM="([^"]+)"/.exec(fs.readFileSync(path.join(root, 'engine.js'), 'utf8'))[1];
  const m = new WebAssembly.Module(Buffer.from(b64, 'base64')),
    im = {};
  for (const i of WebAssembly.Module.imports(m)) (im[i.module] ??= {})[i.name] = () => 0;
  let E;
  // printing must report how much it wrote, or the engine waits for ever
  for (const k in im)
    if (im[k].fd_write)
      im[k].fd_write = (fd, p, c, o) => {
        const v = new DataView(E.memory.buffer);
        let t = 0;
        for (let i = 0; i < c; i++) t += v.getUint32(p + i * 8 + 4, true);
        v.setUint32(o, t, true);
        return 0;
      };
  E = (await WebAssembly.instantiate(m, im)).exports;
  E._initialize?.();
  return E;
};
