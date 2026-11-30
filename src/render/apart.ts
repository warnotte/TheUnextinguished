// Light set apart from matter. The game draws on one canvas both what is there (a body, a drop of blood) and what
// is laid on as light (a halo, a flame's glimmer: 'lighter', 'screen'). Drawn whole, that is right: light adds to
// what is under it. Drawn in layers on a clear canvas, it is not: light kept on a clear pane, then laid as a pane,
// dims what is bright under it instead of lighting it. So, in layers, the same drawing is done with one pen over two
// canvases: matter goes on the one, light on the other (a clear one), which is then laid on as light. And as matter
// drawn after a light hides it (a body in front of its own halo), matter drawn once there is light is cut out of it.

const LIGHT = new Set(['lighter', 'screen']);
// What puts something on the canvas: sent to the one canvas or the other.
const DRAWS = new Set(['fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'drawImage', 'fillText', 'strokeText', 'putImageData']);
// What moves the pen or shapes its path: done on both, so that either is ready for what is drawn next.
// What matter is drawn with that has a shape to cut out of the light.
const SHAPES = new Set(['fill', 'stroke', 'fillRect', 'strokeRect', 'drawImage', 'fillText', 'strokeText']);
const BOTH = new Set(['save', 'restore', 'translate', 'scale', 'rotate', 'transform', 'setTransform', 'resetTransform', 'beginPath', 'closePath', 'moveTo', 'lineTo',
  'arc', 'arcTo', 'ellipse', 'rect', 'roundRect', 'quadraticCurveTo', 'bezierCurveTo', 'clip', 'setLineDash']);

/**
 * A pen that draws on `matter` and, whatever is drawn as light, on `light`. It is used as the context it stands for:
 * its state (where it is, its colours, its path) is kept the same on both; what is asked of it (a gradient, the
 * canvas) is answered by `matter`.
 */
export function lightApart(matter: CanvasRenderingContext2D, light: CanvasRenderingContext2D): CanvasRenderingContext2D {
  let lit = false, any = false;          // drawing as light now; some light drawn already
  const saved: boolean[] = [];
  const both = [matter, light] as unknown as Record<string, (...args: unknown[]) => unknown>[];
  const made = new Map<string, (...args: unknown[]) => unknown>();       // each of its ways of drawing, made once
  const way = (key: string, value: unknown): (...args: unknown[]) => unknown => {
    const [m, l] = both, cuts = SHAPES.has(key);
    if (DRAWS.has(key)) return (...args: unknown[]) => {
      if (lit) { any = true; return l[key](...args); }
      if (any && cuts) { const op = light.globalCompositeOperation; light.globalCompositeOperation = 'destination-out'; l[key](...args); light.globalCompositeOperation = op; }
      return m[key](...args);
    };
    if (BOTH.has(key)) return (...args: unknown[]) => {
      if (key === 'save') saved.push(lit);
      if (key === 'restore') lit = saved.pop() ?? false;
      let out: unknown;
      for (const side of both) out = side[key](...args);
      return out;
    };
    return (...args: unknown[]) => (value as (...a: unknown[]) => unknown).apply(matter, args);
  };
  return new Proxy(matter, {
    get(_, key: string) {
      const value = (matter as unknown as Record<string, unknown>)[key];
      if (typeof value !== 'function') return value;
      let fn = made.get(key);
      if (!fn) made.set(key, fn = way(key, value));
      return fn;
    },
    set(_, key: string, value) {
      if (key === 'globalCompositeOperation') lit = LIGHT.has(value as string);
      (matter as unknown as Record<string, unknown>)[key] = value;
      (light as unknown as Record<string, unknown>)[key] = value;
      return true;
    },
  });
}
