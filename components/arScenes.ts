/** What is drawn around the guests in each live AR scene. */
export const W = 900;
export const H = 1200;
type Ctx = CanvasRenderingContext2D;
/** `t` is the time in seconds. */
type Draw = (ctx: Ctx, t: number, art: Record<string, HTMLImageElement>) => void;
export type Scene = {
  id: string;
  name: string;
  art: string[];
  /** Replaces the room behind the guests. */
  room?: string;
  /** Drawn between the room and the guests. Needs the guest cut-out. */
  behind?: Draw;
  /** Drawn in front of everything. */
  front?: Draw;
};

/** Draws a picture standing at x, y (its feet), moving a little as if it breathes. */
function stand(ctx: Ctx, img: HTMLImageElement | undefined, x: number, y: number, height: number, t: number, sway = 0.006) {
  if (!img?.naturalWidth) return;
  const width = (height * img.naturalWidth) / img.naturalHeight;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 0.9) * sway);
  ctx.scale(1, 1 + Math.sin(t * 1.7) * 0.006);
  ctx.drawImage(img, -width / 2, -height, width, height);
  ctx.restore();
}

/** Always the same "random" number for the same seed, so each butterfly and flake keeps its path. */
const rnd = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

function butterflies(ctx: Ctx, t: number, count: number) {
  ctx.save();
  ctx.fillStyle = '#ffe9a8';
  ctx.shadowColor = '#ffb43a';
  ctx.shadowBlur = 26;
  for (let i = 0; i < count; i++) {
    const size = 15 + rnd(i) * 15;
    // Left and right in turn, so they don't cover the faces in the middle.
    const x = W * (i % 2 ? 0.8 + rnd(i + 20) * 0.14 : 0.06 + rnd(i + 20) * 0.14) + Math.sin(t * (0.4 + rnd(i) * 0.4) + i) * 45;
    const y = H * (0.05 + rnd(i + 40) * 0.42) + Math.cos(t * (0.5 + rnd(i + 9) * 0.4) + i * 2) * 42;
    const open = 0.3 + 0.7 * Math.abs(Math.sin(t * (5 + rnd(i) * 3) + i));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 0.7 + i) * 0.5);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * open, 1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(size * 0.5, -size * 1.5, size * 2, -size * 1.3, size * 1.5, -size * 0.1);
      ctx.bezierCurveTo(size * 1.5, size * 0.9, size * 0.6, size * 1.2, 0, size * 0.2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}

function snow(ctx: Ctx, t: number, from: number, to: number, size: number) {
  ctx.save();
  ctx.fillStyle = '#fff';
  for (let i = from; i < to; i++) {
    const r = size * (0.5 + rnd(i));
    const y = ((rnd(i + 300) * H + t * (60 + r * 16)) % (H + 40)) - 20;
    const x = rnd(i + 600) * W + Math.sin(t * 0.8 + i) * 26;
    ctx.globalAlpha = 0.5 + rnd(i + 900) * 0.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

export const scenes: Scene[] = [
  { id: 'tiger', name: 'Tiger and peacock', art: ['peacock', 'tiger'],
    behind: (ctx, t, art) => stand(ctx, art.peacock, W * 0.54, H * 0.93, H * 0.84, t, 0.01),
    front: (ctx, t, art) => { stand(ctx, art.tiger, W * 0.16, H * 1.01, H * 0.5, t, 0.003); butterflies(ctx, t, 9); } },
  { id: 'dinosaur', name: 'Dinosaur', art: ['dinosaur'],
    behind: (ctx, t, art) => stand(ctx, art.dinosaur, W * 0.5, H * 1.05, H * 1.03, t, 0.012) },
  { id: 'astronaut', name: 'Astronaut', art: ['astronaut', 'moon'], room: 'moon',
    behind: (ctx, t, art) => stand(ctx, art.astronaut, W * 0.84, H * 0.97 + Math.sin(t * 1.1) * 10, H * 0.62, t, 0.02) },
  { id: 'snow', name: 'Snowfall', art: [],
    behind: (ctx, t) => snow(ctx, t, 0, 90, 4),
    front: (ctx, t) => snow(ctx, t, 90, 150, 7) },
];
