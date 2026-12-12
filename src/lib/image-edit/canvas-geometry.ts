export interface Point { x: number; y: number }
export interface Region extends Point { width: number; height: number }
export type Mark = { type: "box"; region: Region } | { type: "brush"; points: Point[] };
export interface EditFrame {
  turn: number;
  crop: Region | null;
  marks: Mark[];
}
export interface EditHistory { frames: EditFrame[]; index: number }
export const initialFrame: EditFrame = { turn: 0, crop: null, marks: [] };
export const initialHistory: EditHistory = { frames: [initialFrame], index: 0 };

export function pushFrame(history: EditHistory, frame: EditFrame): EditHistory {
  const frames = [...history.frames.slice(0, history.index + 1), frame].slice(-31);
  return { frames, index: frames.length - 1 };
}

export function bounds(width: number, height: number): Region {
  return { x: 0, y: 0, width, height };
}

export function between(start: Point, end: Point): Region {
  return {
    x: Math.min(start.x, end.x), y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y),
  };
}

export function orientedBounds(width: number, height: number, turn: number): Region {
  return turn % 2 === 0 ? bounds(width, height) : bounds(height, width);
}

export function frameBounds(frame: EditFrame, width: number, height: number): Region {
  return frame.crop ?? orientedBounds(width, height, frame.turn);
}

function mapMark(mark: Mark, transform: (point: Point) => Point): Mark {
  if (mark.type === "brush") return { ...mark, points: mark.points.map(transform) };
  const { x, y, width, height } = mark.region;
  return { ...mark, region: between(transform({ x, y }), transform({ x: x + width, y: y + height })) };
}

export function cropFrame(frame: EditFrame, region: Region, width: number, height: number): EditFrame {
  const current = frameBounds(frame, width, height);
  const x = Math.max(0, Math.floor(region.x));
  const y = Math.max(0, Math.floor(region.y));
  const crop = {
    x: current.x + x, y: current.y + y,
    width: Math.min(current.width, Math.ceil(region.x + region.width)) - x,
    height: Math.min(current.height, Math.ceil(region.y + region.height)) - y,
  };
  if (crop.width < 2 || crop.height < 2 || (crop.width === current.width && crop.height === current.height)) return frame;
  return {
    ...frame, crop,
    marks: frame.marks.map((mark) => mapMark(mark, (point) => ({ x: point.x - x, y: point.y - y }))),
  };
}

export function rotateFrame(frame: EditFrame, width: number, height: number): EditFrame {
  const full = orientedBounds(width, height, frame.turn);
  const current = frameBounds(frame, width, height);
  return {
    turn: (frame.turn + 1) % 4,
    crop: frame.crop && {
      x: full.height - current.y - current.height, y: current.x,
      width: current.height, height: current.width,
    },
    marks: frame.marks.map((mark) => mapMark(mark, (point) => ({ x: current.height - point.y, y: point.x }))),
  };
}

export function visibleMarks(frame: EditFrame, width: number, height: number): Mark[] {
  const { width: w, height: h } = frameBounds(frame, width, height);
  return frame.marks.filter((mark) => {
    if (mark.type === "box") {
      const r = mark.region;
      return r.x < w && r.y < h && r.x + r.width > 0 && r.y + r.height > 0;
    }
    return mark.points.some((point, index) => {
      const previous = mark.points[Math.max(0, index - 1)];
      const region = between(previous, point);
      return region.x < w && region.y < h && region.x + region.width >= 0 && region.y + region.height >= 0;
    });
  });
}

export function markWidth(width: number, height: number) {
  return Math.max(3, Math.min(width, height) / 90);
}

export const MARK_COLOR = "#f43f5e";
