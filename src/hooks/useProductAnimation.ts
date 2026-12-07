import { useEffect, useMemo, useRef, useState } from "react";
import { ANIMATION_SOURCE_EVENT, type AnimationSourceRequest } from "../lib/product-animation/source";
import { clearAnimations, hasAnimationDesktop, listAnimations, type AnimationResult } from "../lib/product-animation/desktop";
import { uploadAnimation } from "../lib/product-animation/upload";
import { createAnimationQueue, IDLE_QUEUE, type AnimationQueueState } from "../lib/product-animation/run-queue";
import useAnimationStore, { type AnimationShared, type AnimationStoreWorkspace } from "./useAnimationStore";

export { MAX_ANIMATION_ITEMS, type AnimationItem, type AnimationItemStatus, type AnimationMode } from "./useAnimationStore";
export type AnimationUploadState = "uploading" | "failed";
export const ANIMATION_STORE_LABELS = ["店铺1", "店铺2", "店铺3", "店铺4", "店铺5", "店铺6", "店铺7", "店铺8", "店铺9", "店铺10"];

const message = (reason: unknown) => reason instanceof Error ? reason.message : String(reason);

/**
 * 动图制作：店铺1–店铺10 各自独立填写，生成时进同一个排队器，
 * 本机同一时间只做一张动图，店铺1做完再做店铺2（用户 2026-12-07 要求，并发会让电脑卡顿）。
 * 本机动图记录、云端上传在所有店铺之间共用。
 */
export default function useProductAnimation(userId: string, onOpen: () => void) {
  const [queueState, setQueueState] = useState<AnimationQueueState>(IDLE_QUEUE);
  const queue = useMemo(() => createAnimationQueue(setQueueState), []);
  const [results, setResults] = useState<AnimationResult[]>([]);
  const [uploads, setUploads] = useState<Record<string, AnimationUploadState>>({});
  const [active, setActive] = useState(0);
  const [error, setError] = useState("");
  // One upload at a time, so a batch of five does not compete for the employee's bandwidth.
  const uploadChain = useRef<Promise<void>>(Promise.resolve());
  const mounted = useRef(true);
  const activeUser = useRef(userId);
  activeUser.current = userId;
  const storesRef = useRef<AnimationStoreWorkspace[]>([]);

  /** Uploads a finished animation to OSS in the background; failures only mark the record for retry. */
  function queueUpload(result: AnimationResult) {
    if (!hasAnimationDesktop() || result.uploadedAt) return;
    const owner = userId;
    const stillHere = () => mounted.current && activeUser.current === owner;
    setUploads((previous) => ({ ...previous, [result.id]: "uploading" }));
    uploadChain.current = uploadChain.current.then(async () => {
      try {
        const next = await uploadAnimation(owner, result);
        if (!stillHere()) return;
        setResults((previous) => previous.map((entry) => entry.id === next.id ? next : entry));
        storesRef.current.forEach((store) => store.patchResult(next));
        setUploads(({ [next.id]: _done, ...rest }) => rest);
      } catch (reason) {
        console.warn("动图上传失败", reason);
        if (stillHere()) setUploads((previous) => ({ ...previous, [result.id]: "failed" }));
      }
    });
  }

  const shared: AnimationShared = {
    queue,
    queueState,
    addResult: (result) => {
      setResults((previous) => [result, ...previous.filter((entry) => entry.id !== result.id)].slice(0, 50));
      queueUpload(result);
    },
  };
  const stores = [
    useAnimationStore(userId, "store-1", shared),
    useAnimationStore(userId, "store-2", shared),
    useAnimationStore(userId, "store-3", shared),
    useAnimationStore(userId, "store-4", shared),
    useAnimationStore(userId, "store-5", shared),
    useAnimationStore(userId, "store-6", shared),
    useAnimationStore(userId, "store-7", shared),
    useAnimationStore(userId, "store-8", shared),
    useAnimationStore(userId, "store-9", shared),
    useAnimationStore(userId, "store-10", shared),
  ];
  storesRef.current = stores;
  // 任何一个店铺在做或在排队，都算忙（刷新页面会丢掉排队）。
  const busy = stores.some((store) => store.busy || store.video.busy);

  /** Deletes every locally stored animation; returns null when it could not run. */
  async function clearAll() {
    if (busy) return null;
    try {
      const cleanup = await clearAnimations(userId);
      if (!mounted.current || activeUser.current !== userId) return null;
      setResults([]);setUploads({});
      stores.forEach((store) => store.resetAfterClear());
      return cleanup;
    } catch (reason) { if (mounted.current) setError(message(reason));return null; }
  }

  useEffect(() => {
    mounted.current = true;
    setResults([]);setUploads({});setError("");
    if (hasAnimationDesktop()) listAnimations(userId).then((entries) => { if (mounted.current && activeUser.current === userId) setResults(entries); }).catch((reason) => { if (mounted.current && activeUser.current === userId) setError(String(reason)); });
    return () => { mounted.current = false; };
  }, [userId]);

  // 产品图结果或历史记录点「制作动图」：载入到当前打开的店铺。
  const activeRef = useRef(active);
  activeRef.current = active;
  useEffect(() => {
    const handler = (event: Event) => {
      const store = storesRef.current[activeRef.current];
      if (!store || store.busy || store.video.busy) return;
      onOpen();store.openSource((event as CustomEvent<AnimationSourceRequest>).detail);
    };
    window.addEventListener(ANIMATION_SOURCE_EVENT, handler);
    return () => window.removeEventListener(ANIMATION_SOURCE_EVENT, handler);
  }, [onOpen]);

  return { userId, stores, active, setActive, queueState, results, uploads, uploadResult: queueUpload, clearAll, busy, error, setError };
}
export type ProductAnimationWorkspace = ReturnType<typeof useProductAnimation>;
