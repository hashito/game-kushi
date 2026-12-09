/* game-kit b01abcfd: js/room-cull.js — edit in game-kit and run tools/kit-sync.js */
// Rooms you cannot see are not drawn (standard 1.46.8, from 鏡屋 ドット版: 890 draw calls a frame in a closed living room, 12-20 ms of CPU, all
// but ~150 of them behind walls; the frustum test alone keeps every room in the view direction). For a house of rooms and doors (world-from-plan).
//
//   import { installRoomCull } from './kit/room-cull.js';
//   ctx.roomCull = installRoomCull(ctx, { depth: 3, skip: (mesh) => false });      // after the boot (ext.on('game:start')); again = the same one
//   clear: ['D_GENKAN']       doors you see through when they are shut (glass, a lattice, a fence; kotoribako 1.6.0): counted as open
//   ctx.roomCull.snapshot()   { room, rooms, culled, meshes }      .off(true) draws everything again (tools compare the two pictures)
//   ctx.roomCull.sees(roomId)  could anything in that room be on screen? (marks, rays and sounds of rooms behind shut doors can rest too)
//
// How: every mesh that is shown at install time belongs to the rooms its box touches (a wall, a door panel hung 0.2 m beside it: both sides). A room is
// drawn when it is the player's, or can be reached from it through at most `depth` open doors (an opening without a panel is always open). A
// mirror shows the player's own side of its wall, so the same set is right for a reflection. A door that shuts keeps its room for 1.2 s (the panel
// is still moving). Outside every room, everything is drawn.
// A mesh not drawn has an empty layer mask: `visible` stays the game's. Left alone: what is hidden at install (figures, effects), what is on other
// layers than 0, skinned / instanced meshes, sprites, lines, and anything outside every room. A mesh that has been moved since is given back.
// tools/check-room-cull.mjs proves that no picture changes.
import * as THREE from 'three';

/** rooms reachable from `from` through at most `depth` open doors. links: [{ a, b, open }] */
export function roomsInSight(from, links, depth = 3) {
  const seen = new Set([from]); let edge = [from];
  for (let i = 0; i < depth && edge.length; i++) {
    const next = [];
    for (const r of edge) for (const l of links) { if (!l.open) continue; const o = l.a === r ? l.b : l.b === r ? l.a : null; if (o && !seen.has(o)) { seen.add(o); next.push(o); } }
    edge = next;
  }
  return seen;
}
/** every room the box touches (rooms: [{ id, x0, z0, x1, z1, y0, y1 }]): a wall between two rooms belongs to both, a long one to all along it */
export const roomsOfBox = (b, rooms, wall = 0.2) => rooms.filter((r) => b.min.x <= r.x1 + wall && b.max.x >= r.x0 - wall && b.min.z <= r.z1 + wall && b.max.z >= r.z0 - wall && b.min.y <= r.y1 + 0.5 && b.max.y >= r.y0 - 0.5).map((r) => r.id);

export function installRoomCull(ctx, o = {}) {
  if (ctx.roomCull) return ctx.roomCull;
  const world = ctx.world, depth = o.depth ?? 3, linger = o.linger ?? 1.2, plan = ctx.data.plan;
  const rooms = plan.rooms.map((r) => { const y = world.yOf ? world.yOf(r.id) : 0; return { id: r.id, x0: r.x, z0: r.z, x1: r.x + r.w, z1: r.z + r.d, y0: y, y1: y + (r.h || 3) }; });
  const list = [], box = new THREE.Box3();
  ctx.scene.updateMatrixWorld(true);
  (function walk(n) {
    if (!n.visible) return;
    if (n.isMesh && n.layers.mask === 1 && !n.isSkinnedMesh && !n.isInstancedMesh && !n.morphTargetInfluences && n.geometry && n.geometry.attributes && n.geometry.attributes.position && !(o.skip && o.skip(n))) {
      if (!n.geometry.boundingBox) n.geometry.computeBoundingBox();
      box.copy(n.geometry.boundingBox).applyMatrix4(n.matrixWorld);
      const at = roomsOfBox(box, rooms, o.wall);
      if (at.length) list.push({ m: n, at, p: n.position.clone(), w: new THREE.Vector3().setFromMatrixPosition(n.matrixWorld), auto: n.matrixAutoUpdate, off: false });
    }
    for (const c of n.children) walk(c);
  })(ctx.scene);
  const wp = new THREE.Vector3();
  const clear = new Set(o.clear || []), until = new Map(); let key = '', all = false, set = null, turn = 0, T = 0;
  const doorOpen = (d) => { const w = world.doors && world.doors.get(d.id); return d.look === 'none' || d.open === true || !w || clear.has(d.id) ? true : !!w.isOpen; };
  const show = (e, on) => { if (e.off === !on) return; e.off = !on; e.m.layers.mask = on ? 1 : 0; e.m.matrixAutoUpdate = on ? e.auto : false; };   // its own matrix rests too (1,400 of them a frame)
  function update(dt) {
    T += dt;
    const room = ctx.state.room, known = rooms.some((r) => r.id === room);
    const links = plan.doors.map((d) => { const open = doorOpen(d); if (open) until.set(d.id, T + linger); return { a: d.a, b: d.b, open: open || (until.get(d.id) || 0) > T }; });
    const k = all || !known ? '*' : `${room}|${links.map((l) => (l.open ? 1 : 0)).join('')}`;
    if (k !== key) { key = k; set = k === '*' ? null : roomsInSight(room, links, depth); for (const e of list) show(e, !set || e.at.some((r) => set.has(r))); }
    // a few of the hidden ones a frame: has the game moved it? (a thing carried, pushed, dropped somewhere else)
    for (let i = 0; i < 24 && list.length; i++) { turn = (turn + 1) % list.length; const e = list[turn]; if (!e.off) continue; if (e.m.position.distanceToSquared(e.p) > 1e-4 || wp.setFromMatrixPosition(e.m.matrixWorld).distanceToSquared(e.w) > 1e-4) { show(e, true); list.splice(turn, 1); }   /* 1.48.6 (札の家 2.7.0): also a mesh whose parent moved (a figure walking room to room: its meshes keep their own position) */ }
  }
  const api = ctx.roomCull = { update, sees: (id) => !set || !id || set.has(id), off: (on = true) => { all = !!on; update(0); }, snapshot: () => ({ room: ctx.state.room, rooms: set ? [...set] : null, meshes: list.length, culled: list.filter((e) => e.off).length }), list };
  (ctx.systems || []).push({ id: 'room-cull', def: { update: (dt) => update(dt) }, inst: null });
  update(0);
  return api;
}
