const cache = new Map();
export function S(str) {
  if (cache.has(str)) return cache.get(str);
  const o = {};
  str.split(';').forEach((decl) => {
    const i = decl.indexOf(':');
    if (i < 0) return;
    const k = decl.slice(0, i).trim();
    const v = decl.slice(i + 1).trim();
    if (!k) return;
    const key = k.startsWith('--') ? k : k.replace(/-([a-z])/g, (_, c) => c.toUpperCase()).replace(/^Webkit/, 'Webkit');
    o[key] = v;
  });
  if (cache.size < 5000) cache.set(str, o);
  return o;
}
