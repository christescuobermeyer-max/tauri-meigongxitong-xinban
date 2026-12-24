import { fitRect, layoutPoints, topics, type Report, type Rect } from "./model";

export function wrap(value: string, measure: (s: string) => number, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const part of value.match(/\d+(?:\.\d+)?%?|./gu) ?? []) {
    for (const word of measure(part) > width ? Array.from(part) : [part]) {
      if (line && measure(line + word) > width) {
        const trailing = line.match(/(?:\d+(?:\.\d+)?%?|.)$/u)?.[0] || "";
        if (/^[，。！？、：；」）】]/.test(word) && trailing !== line && measure(trailing + word) <= width) {
          lines.push(line.slice(0, -trailing.length));
          line = trailing;
        } else {
          lines.push(line);
          line = "";
        }
      }
      line += word;
    }
  }
  return [...lines, line];
}

const ink = "#30251e",
  orange = "#b64b13",
  warm = "#fff0e3",
  muted = "#795c49";
const family = '"Microsoft YaHei", "PingFang SC", sans-serif';

// 在缩略图中优先找颜色变化较少的空隙，减少编号压住文字的情况。
const sampleCache = new WeakMap<HTMLCanvasElement, ImageData>();
function placementCost(image: HTMLCanvasElement, rect: Rect) {
  let sample = sampleCache.get(image);
  if (!sample) {
    const c = document.createElement("canvas");
    c.width = 296;
    c.height = 688;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(image, 0, 0, c.width, c.height);
    sample = ctx.getImageData(0, 0, c.width, c.height);
    sampleCache.set(image, sample);
  }
  const { width, height, data } = sample;
  return (x: number, y: number) => {
    let busy = 0;
    for (let j = -14; j <= 14; j += 2)
      for (let i = -14; i <= 14; i += 2) {
        if (i * i + j * j > 210) continue;
        const a = Math.floor((x + i / rect.w) * width);
        const b = Math.floor((y + j / rect.h) * height);
        if (a < 1 || b < 1 || a >= width || b >= height) continue;
        const k = (b * width + a) * 4;
        const light = (p: number) => data[p] + data[p + 1] + data[p + 2];
        if (Math.abs(light(k) - light(k - 4)) > 65 || Math.abs(light(k) - light(k - width * 4)) > 65) busy++;
      }
    return Math.min(70, busy * 3);
  };
}
export function drawReport(canvas: HTMLCanvasElement, image: HTMLCanvasElement, report: Report) {
  const c = canvas.getContext("2d")!;
  const font = (size: number, weight = 400) => {
    c.font = weight + " " + size + "px " + family;
  };
  const lines = (s: string, w: number) => wrap(s, (v) => c.measureText(v).width, w);
  font(16, 600);
  const name = report.storeName ? lines(report.storeName, 626) : [];
  font(14);
  const texts = report.items.map((it) => [lines(it.current, 308), lines(it.advice, 308)]);
  const overflow = texts.findIndex((t) => t.some((v) => v.length > 3));
  const error =
    name.length > 2
      ? "店名太长，请缩短或留空"
      : overflow >= 0
        ? "第 " + (overflow + 1) + " 项文字超过三行，请缩短后再导出"
        : "";
  const top = 100 + Math.max(0, name.length - 1) * 22;
  const cards: Rect[] = [];
  let y = top;
  for (let row = 0; row < 4; row++) {
    const h = Math.max(
      164,
      ...texts.slice(row * 2, row * 2 + 2).map((t) => 78 + 20 * (t[0].length + t[1].length)),
    );
    cards.push({ x: 372, y, w: 396, h }, { x: 784, y, w: 396, h });
    y += h + 16;
  }
  const height = y + 20;
  canvas.width = 2400;
  canvas.height = height * 2;
  c.scale(2, 2);
  c.textBaseline = "middle";
  const box = (x: number, y: number, w: number, h: number, r: number, color = "#ffffff") => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  const panel = (r: Rect) => {
    c.save();
    c.shadowColor = "#70390a18";
    c.shadowBlur = 16;
    c.shadowOffsetY = 4;
    box(r.x, r.y, r.w, r.h, 14);
    c.restore();
  };
  function text(s: string, x: number, y: number, size: number, color = ink, weight = 400) {
    font(size, weight);
    c.fillStyle = color;
    c.fillText(s, x, y);
  }
  function marker(i: number, x: number, y: number) {
    box(x - 15, y - 15, 30, 30, 15);
    box(x - 13, y - 13, 26, 26, 13, orange);
    c.textAlign = "center";
    text(String(i + 1), x, y + 1, 15, "white", 700);
    c.textAlign = "left";
  }
  box(0, 0, 1200, height, 0, "#faf6ef");
  box(20, 21, 6, 29, 3, orange);
  text("店铺线上诊断报告", 38, 37, 28, ink, 700);
  name.forEach((s, i) => text(s, 22, 72 + i * 22, 16, muted, 600));
  topics.forEach(([, title, short], i) => {
    const x = 670 + 64 * i;
    box(x, 33, 58, 30, 15, "#f7e7d8");
    text(short, x + 15, 49, 14, orange, 600);
    const r = cards[i];
    panel(r);
    marker(i, r.x + 30, r.y + 29);
    text(title, r.x + 54, r.y + 30, 17, ink, 700);
    let at = r.y + 66;
    texts[i].forEach((segment, j) => {
      box(r.x + 17, at - 12, 42, 23, 6, j ? warm : "#f4f0eb");
      text(j ? "建议" : "现状", r.x + 25, at, 13, j ? orange : muted, 600);
      segment.forEach((s, k) => text(s, r.x + 69, at + 20 * k, 14));
      at += 20 * segment.length + 8;
    });
  });
  const left = { x: 20, y: top, w: 328, h: height - top - 20 };
  panel(left);
  const fit = (deduct: number) =>
    fitRect(image.width, image.height, { x: 36, y: top + 16, w: 296, h: left.h - 32 - deduct });
  let rect = fit(0),
    points = layoutPoints(report.items, rect, placementCost(image, rect));
  if (points.includes(null)) {
    rect = fit(42);
    points = layoutPoints(report.items, rect, placementCost(image, rect));
  }
  c.drawImage(image, rect.x, rect.y, rect.w, rect.h);
  let missing = 0;
  points.forEach((p, i) => {
    if (!p) {
      if (!missing) text("另见建议", 36, height - 50, 13, muted, 600);
      marker(i, 108 + 30 * missing++, height - 50);
      return;
    }
    const item = report.items[i];
    if (!item.point && item.evidence.length) {
      const [x, y, w, h] = item.evidence[0].box;
      const ex = rect.x + x * rect.w,
        ey = rect.y + y * rect.h;
      const tx = Math.min(ex + w * rect.w, Math.max(ex, p.x)),
        ty = Math.min(ey + h * rect.h, Math.max(ey, p.y));
      c.beginPath();
      c.moveTo(p.x, p.y);
      c.lineTo(tx, ty);
      c.strokeStyle = orange;
      c.lineWidth = 1.6;
      c.stroke();
    }
    marker(i, p.x, p.y);
  });
  return { height, rect, points, cards, error };
}
