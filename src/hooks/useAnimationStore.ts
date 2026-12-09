import { useCallback, useEffect, useRef, useState } from "react";
import { ensureTauriInvoke } from "../lib/desktop/invoke";
import { downloadOssImageAsBase64 } from "../lib/oss-image-download";
import { ANIMATION_STYLES, chooseAnimationSize, validateAnimation, type AnimationFormat, type AnimationRatio, type AnimationStyle } from "../lib/product-animation/policy";
import { createAnimationRenderer } from "../lib/product-animation/render";
import { loadAnimationFonts } from "../lib/product-animation/fonts";
import type { AnimationSourceRequest } from "../lib/product-animation/source";
import { hasAnimationDesktop, saveAllAnimations, type AnimationResult } from "../lib/product-animation/desktop";
import { animationTitle } from "../lib/product-animation/upload";
import { queuedAhead, type AnimationQueue, type AnimationQueueState } from "../lib/product-animation/run-queue";
import useVideoAnimation from "./useVideoAnimation";

export const MAX_ANIMATION_ITEMS = 5;
export type AnimationMode = "image" | "video";
export type AnimationItemStatus = "idle" | "running" | "done" | "failed";
export interface AnimationItem { key: string; image: HTMLImageElement; name: string; style: AnimationStyle | null; status: AnimationItemStatus; result?: AnimationResult; error?: string }

/** 所有店铺共用的部分：排队器和本机动图记录。 */
export interface AnimationShared {
  queue: AnimationQueue;
  queueState: AnimationQueueState;
  /** 新做好的动图：加进本机记录并在后台上传 */
  addResult: (result: AnimationResult) => void;
}

/** Thrown when the user stops the batch. */
class StopQueue extends Error {}

function canvasSize(image: HTMLImageElement, ratio: AnimationRatio) {
  return chooseAnimationSize(image.naturalWidth, image.naturalHeight, ratio);
}

const message = (reason: unknown) => reason instanceof Error ? reason.message : String(reason);

/** 动图制作里一个店铺（店铺1–店铺10）的全部状态；生成时进全局排队，一次只做一张。 */
export default function useAnimationStore(userId: string, storeKey: string, shared: AnimationShared) {
  const [items, setItems] = useState<AnimationItem[]>([]);
  // 这个店铺标签对应的店铺名（用户 2026-12-09 要求），显示在标签上并写进动图标题
  const [shopName, setShopName] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [sharedStyle, setSharedStyle] = useState<AnimationStyle>(ANIMATION_STYLES[0].id);
  const [styleScope, setStyleScope] = useState<"all" | "one">("all");
  const [ratio, setRatioState] = useState<AnimationRatio>("4:3");
  const [format, setFormatState] = useState<AnimationFormat>("gif");
  const [duration, setDurationState] = useState(3000);
  const [busy, setBusy] = useState(false);
  const [loadingSource, setLoadingSource] = useState(false);
  const [progress, setProgress] = useState(0);
  const [queueStatus, setQueueStatus] = useState("");
  const [error, setError] = useState("");
  const [current, setCurrent] = useState<AnimationResult | null>(null);
  // 这个店铺做好过动图，店铺标签上显示「已完成」
  const [finished, setFinished] = useState(false);
  // Video clips are the default: they suit quality and paying stores, the main audience.
  const [mode, setModeState] = useState<AnimationMode>("video");
  const video = useVideoAnimation(userId, (result) => {
    shared.addResult(result);
    setCurrent(result);setFinished(true);
  }, shared.queue, shared.queueState, storeKey, shopName);
  const working = useRef(false);
  const cancelled = useRef(false);
  const dropTicket = useRef<(() => void) | null>(null);
  const session = useRef<string | null>(null);
  const sourceSequence = useRef(0);
  const mounted = useRef(true);
  const activeUser = useRef(userId);
  activeUser.current = userId;
  const itemCount = useRef(0);
  itemCount.current = items.length;

  const selected = items.find((item) => item.key === selectedKey) ?? items[0] ?? null;
  const source = selected ? { image: selected.image, name: selected.name } : null;
  const style = selected?.style ?? sharedStyle;
  const size = selected ? canvasSize(selected.image, ratio) : null;
  const ahead = busy ? queuedAhead(shared.queueState, storeKey) : -1;
  const queued = ahead >= 0;
  const live = () => mounted.current && activeUser.current === userId;
  const updateItem = (key: string, patch: Partial<AnimationItem>) => setItems((previous) => previous.map((item) => item.key === key ? { ...item, ...patch } : item));
  // Changing an output setting means finished items no longer match; mark them for regeneration.
  const resetDone = (keep?: (item: AnimationItem) => boolean) => setItems((previous) => previous.map((item) => item.status === "done" && !keep?.(item) ? { ...item, status: "idle", result: undefined } : item));

  function setStyle(next: AnimationStyle) {
    if (styleScope === "one" && selected && items.length > 1) {
      if (selected.style === next) return;
      updateItem(selected.key, { style: next, status: selected.status === "running" ? "running" : "idle", result: undefined, error: undefined });
    } else {
      setSharedStyle(next);
      setItems((previous) => previous.map((item) => (item.style ?? sharedStyle) === next ? { ...item, style: null }
        : { ...item, style: null, status: item.status === "running" ? "running" : "idle", result: undefined, error: undefined }));
    }
  }
  const setRatio = (value: AnimationRatio) => { setRatioState(value);resetDone(); };
  const setFormat = (value: AnimationFormat) => { setFormatState(value);resetDone(); };
  const setDuration = (value: number) => { setDurationState(value);resetDone(); };

  async function runLocal(item: AnimationItem, itemStyle: AnimationStyle, label: string, shop: string): Promise<AnimationResult> {
    const size = canvasSize(item.image, ratio);
    const canvas = document.createElement("canvas");
    try {
      const spec = { width: size.width, height: size.height, durationMs: duration, format, style: itemStyle };
      const id = await ensureTauriInvoke()<string>("begin_product_animation", { userId, spec });
      session.current = id;
      await loadAnimationFonts();
      const render = createAnimationRenderer(item.image, size.width, size.height, itemStyle);
      const frameCount = duration / 50;
      for (let index = 0; index < frameCount; index++) {
        if (cancelled.current) throw new StopQueue("已取消制作");
        render(canvas, index / frameCount);
        await ensureTauriInvoke()("append_product_animation_frame", { id, index, png: canvas.toDataURL("image/png").split(",")[1] });
        const percent = Math.round((index + 1) / frameCount * 80);
        if (mounted.current) { setProgress(percent);setQueueStatus(`${label}正在绘制动画 ${percent}%`); }
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      if (cancelled.current) throw new StopQueue("已取消制作");
      if (mounted.current) setQueueStatus(`${label}正在压缩并检查比例、时长和体积…`);
      const result = await ensureTauriInvoke()<AnimationResult>("finish_product_animation", { id, title: animationTitle(item.name, shop) });
      const errors = validateAnimation(result.media);
      if (errors.length) throw new Error(errors.join("；"));
      if (mounted.current) setProgress(100);
      return result;
    } finally {
      if (session.current) await ensureTauriInvoke()("cancel_product_animation", { id: session.current }).catch(() => undefined);
      session.current = null;canvas.width = 1;canvas.height = 1;
    }
  }

  /** Generates every unfinished item of this store one after another, once the store's turn comes. */
  async function runBatch(queue: AnimationItem[], shop: string) {
    const failures: string[] = [];
    for (const [index, item] of queue.entries()) {
      if (cancelled.current || !mounted.current) break;
      const itemStyle = item.style ?? sharedStyle;
      const label = queue.length > 1 ? `第 ${index + 1}/${queue.length} 张：` : "";
      setSelectedKey(item.key);setCurrent(null);setProgress(0);updateItem(item.key, { status: "running", error: undefined });
      try {
        const result = await runLocal(item, itemStyle, label, shop);
        if (!live()) return;
        updateItem(item.key, { status: "done", result });
        shared.addResult(result);
        setCurrent(result);setFinished(true);
      } catch (reason) {
        if (!live()) return;
        updateItem(item.key, { status: "failed", error: message(reason) });
        failures.push(queue.length > 1 ? `${item.name}：${message(reason)}` : message(reason));
        if (reason instanceof StopQueue) break;
      }
    }
    if (live() && failures.length) setError(failures.join("\n"));
  }

  async function generate() {
    if (working.current || loadingSource || !items.length) return;
    if (!shopName.trim()) { setError("请先填写店铺名称");return; }
    if (!hasAnimationDesktop()) { setError("请在桌面应用内生成和导出；浏览器可预览风格。");return; }
    const unfinished = items.filter((item) => item.status !== "done");
    const queue = unfinished.length ? unfinished : items;
    working.current = true;cancelled.current = false;setBusy(true);setProgress(0);setError("");setCurrent(null);
    const shop = shopName;
    const ticket = shared.queue.run(storeKey, () => runBatch(queue, shop));
    dropTicket.current = ticket.drop;
    try {
      await ticket.promise;
    } finally {
      dropTicket.current = null;working.current = false;
      if (mounted.current) { setBusy(false);setQueueStatus(""); }
    }
  }

  function setMode(next: AnimationMode) {
    if (working.current || video.busy || next === mode) return;
    setModeState(next);setCurrent(null);
  }

  function cancel() {
    cancelled.current = true;
    dropTicket.current?.();
    if (session.current) void ensureTauriInvoke()("cancel_product_animation", { id: session.current }).catch(() => undefined);
  }

  /** 一键清空本机动图后：这个店铺已完成的图片回到待生成。 */
  function resetAfterClear() {
    setCurrent(null);setFinished(false);
    setItems((previous) => previous.map((item) => item.status === "done" ? { ...item, status: "idle", result: undefined } : item));
  }

  /** 后台上传完成：同步这个店铺里对应的结果。 */
  function patchResult(next: AnimationResult) {
    setCurrent((value) => value?.id === next.id ? next : value);
    setItems((previous) => previous.map((item) => item.result?.id === next.id ? { ...item, result: next } : item));
  }

  async function downloadAll() {
    const done = items.flatMap((item) => item.status === "done" && item.result ? [item.result] : []);
    if (!done.length) return 0;
    try { return await saveAllAnimations(userId, done); }
    catch (reason) { setError(message(reason));return 0; }
  }

  useEffect(() => {
    mounted.current = true;
    setCurrent(null);setItems([]);setSelectedKey(null);setBusy(false);setFinished(false);setShopName("");
    return () => {
      mounted.current = false;cancelled.current = true;sourceSequence.current++;dropTicket.current?.();
      if (session.current) void ensureTauriInvoke()("cancel_product_animation", { id: session.current });
    };
  }, [userId]);

  const loadSource = useCallback(async (request: AnimationSourceRequest | File | File[]) => {
    if (working.current) return;
    const requests = Array.isArray(request) ? request : [request];
    const room = MAX_ANIMATION_ITEMS - itemCount.current;
    if (room <= 0) { setError(`最多同时制作 ${MAX_ANIMATION_ITEMS} 张，请先移除不需要的图片。`);return; }
    const sequence = ++sourceSequence.current;
    const wasEmpty = itemCount.current === 0;
    setLoadingSource(true);setError(requests.length > room ? `最多同时制作 ${MAX_ANIMATION_ITEMS} 张，已忽略多出的 ${requests.length - room} 张。` : "");setCurrent(null);
    const added: AnimationItem[] = [];
    try {
      for (const entry of requests.slice(0, room)) {
        let objectUrl: string | null = null;
        try {
          let url: string;
          let name: string;
          if (entry instanceof File) {
            if (!entry.type.startsWith("image/") || entry.size > 20_000_000) throw new Error(`${entry.name}：请选择20MB以内的静态菜品图片`);
            url = objectUrl = URL.createObjectURL(entry);name = entry.name;
          } else {
            name = entry.name;
            url = entry.url.startsWith("data:image/") ? entry.url : (await downloadOssImageAsBase64(entry.url)).dataUrl;
          }
          const image = new Image();
          image.src = url;
          await image.decode();
          if (image.naturalWidth * image.naturalHeight > 24_000_000 || !image.naturalWidth) throw new Error(`${name}：原图像素过大，请使用2400万像素以内的图片`);
          added.push({ key: crypto.randomUUID(), image, name, style: null, status: "idle" });
        } catch (reason) {
          if (sequence === sourceSequence.current && mounted.current) setError(message(reason));
        } finally { if (objectUrl) URL.revokeObjectURL(objectUrl); }
      }
      if (sequence !== sourceSequence.current || !mounted.current || !added.length) return;
      setItems((previous) => [...previous, ...added].slice(0, MAX_ANIMATION_ITEMS));
      setSelectedKey(added[0].key);
      if (wasEmpty) setRatioState(added[0].image.naturalWidth / added[0].image.naturalHeight > 1.55 ? "16:9" : "4:3");
    } finally {
      if (sequence === sourceSequence.current && mounted.current) setLoadingSource(false);
    }
  }, []);

  /** 从产品图结果或历史记录点「制作动图」：切到图片做动效并载入图片。 */
  function openSource(request: AnimationSourceRequest) {
    if (working.current) return false;
    setModeState("image");void loadSource(request);
    return true;
  }

  function selectItem(key: string) {
    setSelectedKey(key);
    setCurrent(items.find((item) => item.key === key)?.result ?? null);
  }
  function removeItem(key: string) {
    if (working.current) return;
    setItems((previous) => previous.filter((item) => item.key !== key));
    if (selected?.key === key) { setSelectedKey(null);setCurrent(null); }
  }

  return { storeKey, shopName, setShopName, mode, setMode, video, source, style, setStyle, sharedStyle, styleScope, setStyleScope, ratio, setRatio, format, setFormat, duration, setDuration,
    busy, queued, loadingSource, progress, queueStatus: queued ? `排队中：前面还有 ${ahead} 个店铺，轮到后自动开始` : queueStatus, error, setError,
    current, setCurrent, finished, size, loadSource, openSource, generate, cancel, items, selectedKey: selected?.key ?? null, selectItem, removeItem, downloadAll, resetAfterClear, patchResult };
}
export type AnimationStoreWorkspace = ReturnType<typeof useAnimationStore>;
