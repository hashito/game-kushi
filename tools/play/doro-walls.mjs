export default async ({ G, log }) => {
  log('walls', await G(`(() => { const out = []; g.world.group.traverse((o) => { if (!o.isMesh || !/^wall:/.test(o.name || '')) return; const e = o.matrixWorld.elements, v = { x: e[12], y: e[13], z: e[14] }; const p = o.geometry.parameters || {}; if (Math.abs(v.x - 1.6) < 0.3 || Math.abs(v.x - 3.6) < 0.3) if (v.z < -0.5 && v.z > -19.5 && v.y < 3) out.push([o.name, o.geometry.type, +v.x.toFixed(2), +v.z.toFixed(2), +(p.width||0).toFixed(2), +(p.depth||0).toFixed(2), (o.material.map && o.material.map.name) || (o.material.map ? "map" : "nomap"), o.material.color && o.material.color.getHexString(), o.material.type]); }); return out; })()`));
};
export const after = 1;
