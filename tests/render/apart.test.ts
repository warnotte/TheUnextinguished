// What is drawn as light set apart from what is drawn as matter: one pen for both, two canvases under it.
import { describe, expect, it } from 'vitest';
import { lightApart } from '../../src/render/apart';

// A canvas context that only writes down what is asked of it.
function fake(): { ctx: CanvasRenderingContext2D; log: string[] } {
  const log: string[] = [], state: Record<string, unknown> = { globalCompositeOperation: 'source-over', globalAlpha: 1, fillStyle: '#000' }, stack: Record<string, unknown>[] = [];
  const ctx: Record<string, unknown> = {
    save: () => { stack.push({ ...state }); log.push('save'); },
    restore: () => { Object.assign(state, stack.pop()); log.push('restore'); },
    translate: (x: number, y: number) => log.push(`translate ${x} ${y}`),
    beginPath: () => log.push('beginPath'),
    arc: () => log.push('arc'),
    fill: () => log.push(`fill ${state.globalCompositeOperation}`),
    fillRect: (x: number) => log.push(`fillRect ${x} ${state.globalCompositeOperation} ${state.fillStyle}`),
    drawImage: () => log.push(`drawImage ${state.globalCompositeOperation} ${state.globalAlpha}`),
    createLinearGradient: () => { log.push('gradient'); return { addColorStop: () => {} }; },
    canvas: { width: 640 },
  };
  for (const key of Object.keys(state)) Object.defineProperty(ctx, key, { get: () => state[key], set: v => { state[key] = v; }, enumerable: true });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, log };
}

describe('light set apart from matter', () => {
  it('draws matter on the one canvas and light on the other, with the same pen', () => {
    const matter = fake(), light = fake(), g = lightApart(matter.ctx, light.ctx);
    g.fillStyle = '#f00';
    g.fillRect(1, 0, 2, 2);
    g.globalCompositeOperation = 'lighter';
    g.fillRect(2, 0, 2, 2);
    g.globalCompositeOperation = 'screen';
    g.drawImage({} as CanvasImageSource, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.fillRect(3, 0, 2, 2);
    expect(matter.log.filter(l => l.startsWith('fillRect') || l.startsWith('drawImage'))).toEqual(['fillRect 1 source-over #f00', 'fillRect 3 source-over #f00']);
    // The matter drawn after the light hides it: it is cut out of the light (the first, drawn before any light, cuts nothing).
    expect(light.log.filter(l => l.startsWith('fillRect') || l.startsWith('drawImage'))).toEqual(['fillRect 2 lighter #f00', 'drawImage screen 1', 'fillRect 3 destination-out #f00']);
    expect(light.ctx.globalCompositeOperation).toBe('source-over');          // and the pen is left as it was
  });

  it('moves and shapes both alike: where the pen is, and its path, are the same on each', () => {
    const matter = fake(), light = fake(), g = lightApart(matter.ctx, light.ctx);
    g.translate(-40, -8);
    g.beginPath(); g.arc(0, 0, 4, 0, 7);
    g.globalCompositeOperation = 'lighter';
    g.fill();
    for (const side of [matter, light]) expect(side.log.slice(0, 3)).toEqual(['translate -40 -8', 'beginPath', 'arc']);
    expect(light.log).toContain('fill lighter');
    expect(matter.log).not.toContain('fill lighter');
  });

  it('comes back to matter when what was saved is restored', () => {
    const matter = fake(), light = fake(), g = lightApart(matter.ctx, light.ctx);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillRect(1, 0, 2, 2);
    g.restore();
    g.fillRect(2, 0, 2, 2);
    expect(light.log.filter(l => l.startsWith('fillRect'))).toEqual(['fillRect 1 lighter #000', 'fillRect 2 destination-out #000']);
    expect(matter.log.filter(l => l.startsWith('fillRect'))).toEqual(['fillRect 2 source-over #000']);
  });

  it('answers what is asked of it from the canvas of matter, once', () => {
    const matter = fake(), light = fake(), g = lightApart(matter.ctx, light.ctx);
    expect(g.canvas).toBe(matter.ctx.canvas);
    g.createLinearGradient(0, 0, 1, 1);
    expect(matter.log).toEqual(['gradient']);
    expect(light.log).toEqual([]);
  });
});
