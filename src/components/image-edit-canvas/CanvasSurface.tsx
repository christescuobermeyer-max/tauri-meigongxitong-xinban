import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Canvas, FabricImage, Point as FabricPoint, Polyline, Rect, type FabricObject } from "fabric";
import { between, frameBounds, MARK_COLOR, markWidth, type EditFrame, type Mark, type Point, type Region } from "../../lib/image-edit/canvas-geometry";
import { renderEditImage } from "../../lib/image-edit/canvas-image";

export type CanvasTool = "pan" | "box" | "brush" | "crop";
export interface CanvasViewport { aspect: number; scale: number; center: Point }
interface Props {
  image: HTMLImageElement;
  frame: EditFrame;
  tool: CanvasTool;
  crop: Region | null;
  guideRatio?: number;
  savedViewport?: CanvasViewport;
  onViewport: (viewport: CanvasViewport) => void;
  readOnly: boolean;
  fitRequest: number;
  zoomRequest: { value: number };
  onMark: (mark: Mark) => void;
  onCrop: (crop: Region | null) => void;
  onZoom: (zoom: number) => void;
}

type Drag = { kind: "pan"; last: Point } | { kind: "box" | "crop"; start: Point; end: Point } | { kind: "brush"; points: Point[] };
const MIN_CROP_DRAG = 4;

export default function CanvasSurface(props: Props) {
  const { image, frame, crop, guideRatio, readOnly, fitRequest, zoomRequest } = props;
  const host = useRef<HTMLDivElement>(null);
  const fabric = useRef<Canvas | null>(null);
  const overlays = useRef<FabricObject[]>([]);
  const temporary = useRef<FabricObject | null>(null);
  const drag = useRef<Drag | null>(null);
  const pointer = useRef<number | null>(null);
  const space = useRef(false);
  const callbacks = useRef(props);
  callbacks.current = props;
  const [error, setError] = useState("");
  const previousFit = useRef(fitRequest);
  const previousZoom = useRef(zoomRequest);
  const { x, y, width, height } = frameBounds(frame, image.naturalWidth, image.naturalHeight);
  const fitScale = (canvas: Canvas) => Math.max(0.001, Math.min((canvas.width - 40) / width, (canvas.height - 40) / height, 1));

  function rememberViewport(canvas: Canvas) {
    const [zoom, , , , x, y] = canvas.viewportTransform;
    callbacks.current.onZoom(zoom);
    callbacks.current.onViewport({
      aspect: width / height,
      scale: zoom / fitScale(canvas),
      center: { x: (canvas.width / 2 - x) / (width * zoom), y: (canvas.height / 2 - y) / (height * zoom) },
    });
    canvas.requestRenderAll();
  }

  function fit(canvas: Canvas, saved?: CanvasViewport) {
    const reusable = saved && Math.abs(saved.aspect / (width / height) - 1) < 0.015 ? saved : undefined;
    const zoom = Math.min(8, Math.max(0.001, fitScale(canvas) * (reusable?.scale ?? 1)));
    const center = reusable?.center ?? { x: 0.5, y: 0.5 };
    canvas.setViewportTransform([zoom, 0, 0, zoom, canvas.width / 2 - width * zoom * center.x, canvas.height / 2 - height * zoom * center.y]);
    rememberViewport(canvas);
  }

  function zoomAt(canvas: Canvas, position: Point, delta: number) {
    const minimum = Math.min(fitScale(canvas) / 2, 0.15);
    const zoom = Math.max(minimum, Math.min(8, canvas.getZoom() * delta));
    canvas.zoomToPoint(new FabricPoint(position), zoom);
    rememberViewport(canvas);
  }

  useEffect(() => {
    const root = host.current;
    if (!root) return;
    const wrapper = document.createElement("div");
    const element = document.createElement("canvas");
    wrapper.append(element);
    root.prepend(wrapper);
    const canvas = new Canvas(element, { selection: false, skipTargetFind: true, renderOnAddRemove: false });
    fabric.current = canvas;
    const resize = new ResizeObserver(() => {
      canvas.setDimensions({ width: root.clientWidth, height: root.clientHeight });
      fit(canvas, callbacks.current.savedViewport);
    });
    resize.observe(root);
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = root.getBoundingClientRect();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? root.clientHeight : 1);
      zoomAt(canvas, { x: event.clientX - rect.left, y: event.clientY - rect.top }, Math.exp(-delta / 550));
    };
    root.addEventListener("wheel", wheel, { passive: false });
    return () => {
      resize.disconnect();
      root.removeEventListener("wheel", wheel);
      fabric.current = null;
      overlays.current = [];
      temporary.current = null;
      drag.current = null;
      pointer.current = null;
      wrapper.remove();
      void canvas.dispose();
    };
  }, [width, height]);

  useEffect(() => {
    const canvas = fabric.current;
    if (!canvas) return;
    setError("");
    try {
      const preview = renderEditImage(image, { turn: frame.turn, crop: frame.crop, marks: [] }, false, 2400);
      canvas.backgroundImage = new FabricImage(preview, {
        left: 0, top: 0, originX: "left", originY: "top", objectCaching: false,
        scaleX: width / preview.width, scaleY: height / preview.height,
      });
      canvas.requestRenderAll();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "画布加载失败");
    }
  }, [image, frame.turn, x, y, width, height]);

  useEffect(() => {
    const canvas = fabric.current;
    if (!canvas) return;
    canvas.remove(...overlays.current);
    const marks = frame.marks.map((mark) => makeObject(mark, width, height));
    if (guideRatio) {
      const guideWidth = Math.min(width, height * guideRatio);
      const guideHeight = Math.min(height, width / guideRatio);
      marks.push(new Rect({ left: (width - guideWidth) / 2, top: (height - guideHeight) / 2, width: guideWidth, height: guideHeight,
        originX: "left", originY: "top", fill: "transparent", stroke: "#75cfff", strokeWidth: markWidth(width, height) / 2,
        strokeDashArray: [10, 8], selectable: false, evented: false, objectCaching: false }));
    }
    if (crop && !readOnly) marks.push(makeObject({ type: "box", region: crop }, width, height, true));
    const clip = new Rect({ left: 0, top: 0, width, height, originX: "left", originY: "top", absolutePositioned: true });
    marks.forEach((mark) => { mark.clipPath = clip; });
    overlays.current = marks;
    canvas.add(...marks);
    canvas.requestRenderAll();
  }, [frame.marks, crop, guideRatio, readOnly, width, height]);

  useEffect(() => {
    if (previousFit.current !== fitRequest && fabric.current) fit(fabric.current);
    previousFit.current = fitRequest;
  }, [fitRequest]);

  useEffect(() => {
    const canvas = fabric.current;
    if (canvas && previousZoom.current !== zoomRequest) {
      zoomAt(canvas, { x: canvas.width / 2, y: canvas.height / 2 }, zoomRequest.value);
    }
    previousZoom.current = zoomRequest;
  }, [zoomRequest]);

  function toScene(canvas: Canvas, position: Point) {
    const [scale, , , , x, y] = canvas.viewportTransform;
    return {
      x: Math.max(0, Math.min(width, (position.x - x) / scale)),
      y: Math.max(0, Math.min(height, (position.y - y) / scale)),
    };
  }

  function position(event: PointerEvent<HTMLDivElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function showTemporary(canvas: Canvas, mark?: Mark, isCrop = false) {
    if (temporary.current) canvas.remove(temporary.current);
    temporary.current = mark ? makeObject(mark, width, height, isCrop) : null;
    if (temporary.current) canvas.add(temporary.current);
    canvas.requestRenderAll();
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    const canvas = fabric.current;
    if (!canvas || pointer.current !== null || (event.button !== 0 && event.button !== 1)) return;
    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = event.pointerId;
    const point = position(event);
    const tool = readOnly || space.current || event.button === 1 ? "pan" : props.tool;
    const [scale, , , , x, y] = canvas.viewportTransform;
    if (tool !== "pan" && (point.x < x || point.x > x + width * scale || point.y < y || point.y > y + height * scale)) {
      pointer.current = null;
      return;
    }
    const scene = toScene(canvas, point);
    drag.current = tool === "pan" ? { kind: "pan", last: point } : tool === "brush" ? { kind: "brush", points: [scene] } : { kind: tool, start: scene, end: scene };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const canvas = fabric.current;
    const active = drag.current;
    if (!canvas || !active || pointer.current !== event.pointerId) return;
    const point = position(event);
    if (active.kind === "pan") {
      canvas.relativePan(new FabricPoint(point.x - active.last.x, point.y - active.last.y));
      rememberViewport(canvas);
      active.last = point;
      return;
    }
    const scene = toScene(canvas, point);
    if (active.kind === "brush") {
      const previous = active.points[active.points.length - 1];
      if (active.points.length >= 900 || Math.hypot(scene.x - previous.x, scene.y - previous.y) * canvas.getZoom() < 2) return;
      active.points.push(scene);
      showTemporary(canvas, { type: "brush", points: active.points });
      return;
    }
    active.end = scene;
    showTemporary(canvas, { type: "box", region: between(active.start, active.end) }, active.kind === "crop");
  }

  function finish(event: PointerEvent<HTMLDivElement>, cancel = false) {
    const canvas = fabric.current;
    const active = drag.current;
    if (!canvas || !active || pointer.current !== event.pointerId) return;
    drag.current = null;
    pointer.current = null;
    showTemporary(canvas);
    if (cancel || active.kind === "pan") return;
    if (active.kind === "brush") {
      if (active.points.length > 1) props.onMark({ type: "brush", points: active.points });
      return;
    }
    const region = between(active.start, active.end);
    if (Math.min(region.width, region.height) * canvas.getZoom() < MIN_CROP_DRAG) return;
    if (active.kind === "crop") props.onCrop(region);
    else props.onMark({ type: "box", region });
  }

  return (
    <div ref={host} className="iec-surface" tabIndex={0} role="region" aria-label="图片画布"
      data-tool={readOnly ? "pan" : props.tool}
      onPointerDown={start} onPointerMove={move} onPointerUp={finish}
      onPointerCancel={(event) => finish(event, true)} onLostPointerCapture={(event) => finish(event, true)}
      onAuxClick={(event) => event.preventDefault()}
      onKeyDown={(event) => { if (event.code === "Space") { space.current = true; event.preventDefault(); } }}
      onKeyUp={(event) => { if (event.code === "Space") space.current = false; }}
      onBlur={() => { space.current = false; }}>
      {error && <span className="iec-surface-error" role="alert">{error}</span>}
    </div>
  );

}

function makeObject(mark: Mark, width: number, height: number, crop = false): FabricObject {
  const common = {
    stroke: crop ? "#58a9ff" : MARK_COLOR,
    strokeWidth: markWidth(width, height),
    fill: crop ? "rgba(78, 150, 255, 0.12)" : "transparent",
    selectable: false, evented: false, objectCaching: false,
    strokeLineJoin: "round" as const, strokeLineCap: "round" as const,
  };
  if (mark.type === "brush") return new Polyline(mark.points, common);
  const { x, y, ...size } = mark.region;
  const inset = common.strokeWidth / 2;
  return new Rect({ ...common, ...size, left: x - inset, top: y - inset, originX: "left", originY: "top", strokeDashArray: crop ? [12, 8] : undefined });
}
