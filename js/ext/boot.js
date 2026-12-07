// Behind the title, before the start button opens: every shader program of the house and the passage is compiled and the house drawn once
// (the kit's prewarm, in parts), with a progress bar under the title; nothing is left for the first frames of play. Lights are never
// touched (their count must be the one of play).
import { prewarm, auditScene } from '../kit/frame-guard.js';

export function installBoot(ext, G) {
  ext.registerBoot('kushi-shaders', async (ctx, report) => {
    const R = ctx.renderer, S = ctx.scene, C = ctx.camera;
    if (!R || !S || !C || !R.render) return;
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    // the bar under the title (removed when done)
    const status = document.getElementById('boot-status');
    let bar = null;
    if (status && status.parentNode) {
      bar = document.createElement('div'); bar.className = 'kc-bootbar'; bar.innerHTML = '<i></i>';
      status.parentNode.insertBefore(bar, status.nextSibling);
    }
    const set = (k) => { if (bar) bar.firstChild.style.width = `${Math.round(k * 100)}%`; report(k, `家の中を準備中… ${Math.round(k * 100)}%`); };
    // 2.6.1 (2026-12-06, P79: the title froze up to 6.1 s on /dot): the kit's warm-up does it all (kit 1.46.2 prewarm) - every program handed
    // to the GPU and waited for together (no blocking link), textures up, one warm-up frame in parts with the hidden parts shown and the
    // lights they hold muted, the page given back between steps, then the GPU left to finish. Before, each object's program was linked at
    // once by asking for its uniforms. The kit asks the game's own frame where it draws (the screen effect's target).
    const p0 = R.info.programs ? R.info.programs.length : 0;
    const extra = (ctx.warmObjects || []).filter((x) => x && !x.parent);
    ctx.prewarmReport = await prewarm(R, S, C, { hidden: true, extra, progress: (k) => set(0.02 + 0.96 * k) });
    if (ctx.frameGuard && ctx.frameGuard.armPrograms) ctx.frameGuard.armPrograms();
    ctx.sceneAudit = auditScene(S, R);
    set(1); await frame();
    G.bootR = R;
    G.bootShaders = { programs: (R.info.programs ? R.info.programs.length : 0) - p0, ms: ctx.prewarmReport && ctx.prewarmReport.ms };
    if (bar) bar.remove();
  });
}
