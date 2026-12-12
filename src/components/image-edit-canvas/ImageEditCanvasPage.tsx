import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { Brush, Crop, Eraser, Hand, ImagePlus, Maximize, Minus, Plus, Redo2, RotateCw, Scan, SquareDashed, Undo2, type LucideIcon } from "lucide-react";
import type useImageEditWorkspace from "../../hooks/useImageEditWorkspace";
import { canCopyGeneratedItemImage, copyGeneratedItemImage } from "../../lib/clipboard-image";
import { extractClipboardImageFiles } from "../../lib/clipboard-images";
import { PICTURE_WALL_SOURCE_SIZE } from "../../lib/picture-wall";
import { getImageEditBatchCompletedCount, getImageEditSourceMaxCount, getImageEditSpec, IMAGE_EDIT_LABEL, shouldUseOptionalReferenceAsEditBase } from "../../lib/image-edit";
import { cropFrame, frameBounds, initialFrame, initialHistory, pushFrame, rotateFrame, visibleMarks, type EditFrame, type Region } from "../../lib/image-edit/canvas-geometry";
import { base64FromBlob, canvasFile, decodeEditImage, prepareEditImage, renderEditImage } from "../../lib/image-edit/canvas-image";
import { isCanvasGuideAvailable } from "../../lib/image-edit/canvas-capability";
import { saveGeneratedAsset } from "../../lib/save-generated-asset";
import type { GenerationStatus } from "../../types";
import ImageEditKindSelect from "../ImageEditKindSelect";
import PlatformSelect from "../PlatformSelect";
import CanvasSurface, { type CanvasTool, type CanvasViewport } from "./CanvasSurface";
import "../../styles/image-edit-canvas.css";

interface Props { workspace: ReturnType<typeof useImageEditWorkspace>; globalBusy: boolean }
const STATUS: Record<GenerationStatus, string> = {
  idle: "待修改", queued: "排队中", running: "修改中", succeeded: "已完成", failed: "失败",
};
const TOOLS: { id: CanvasTool; label: string }[] = [
  { id: "pan", label: "移动" }, { id: "box", label: "框选" }, { id: "brush", label: "画笔" }, { id: "crop", label: "裁剪" },
];
const TOOL_ICONS: Record<string, [LucideIcon, string]> = {
  移动: [Hand, "拖动画面，也可以按住空格拖动"],
  框选: [SquareDashed, "拖出矩形标记"],
  画笔: [Brush, "自由标记修改区域"],
  裁剪: [Crop, "拖出裁剪区域"],
  "旋转 90°": [RotateCw, "顺时针旋转 90°"],
  撤销: [Undo2, "撤销上一步（Ctrl+Z）"],
  重做: [Redo2, "重做（Ctrl+Shift+Z）"],
  清除标记: [Eraser, "清除当前图片的所有标记"],
  "−": [Minus, "缩小"],
  "＋": [Plus, "放大"],
  适合窗口: [Maximize, "适合窗口"],
  平台比例参考: [Scan, "显示或隐藏平台比例参考线"],
};

export default function ImageEditCanvasPage({ workspace, globalBusy }: Props) {
  const { mode, activeKind, currentPlatform, busy, importing } = workspace;
  const [tool, setTool] = useState<CanvasTool>("pan");
  const [crop, setCrop] = useState<Region | null>(null);
  const [rotation, setRotation] = useState<EditFrame | null>(null);
  const [zoom, setZoom] = useState(1);
  const viewports = useRef<Record<string, CanvasViewport>>({});
  const [showGuide, setShowGuide] = useState(false);
  const [fitRequest, setFitRequest] = useState(0);
  const [zoomRequest, setZoomRequest] = useState({ value: 1 });
  const [onlyFailed, setOnlyFailed] = useState(false);
  const [allowGuide, setAllowGuide] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const editor = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const referenceInput = useRef<HTMLInputElement>(null);
  const entry = workspace.entries[activeKind];
  const selectionKey = `${mode}/${activeKind}`;
  const selection = entry.selection ?? {};
  const source = [...entry.images, ...entry.referenceImages].find((image) => image.id === selection.id) ?? entry.images[0] ?? entry.referenceImages[0];
  const reference = Boolean(source && entry.referenceImages.some((image) => image.id === source.id));
  const batchEntry = mode === "batch" ? entry.batchEntries.find((item) => item.sourceImageId === source?.id) : undefined;
  const pending = reference ? undefined : mode === "single" ? entry.item : batchEntry?.item;
  const result = reference ? undefined : mode === "single"
    ? entry.lastSuccess ?? (entry.item.status === "succeeded" ? entry.item : undefined)
    : batchEntry?.lastSuccess ?? (batchEntry?.item.status === "succeeded" ? batchEntry.item : undefined);
  const showResult = Boolean(result?.rawDataUrl && selection.result);
  const imageSource = showResult ? result?.rawDataUrl ?? undefined : source?.originalFile ?? source?.dataUrl;
  const { image, error: imageError } = useDecodedImage(imageSource);
  const history = source ? entry.edits[source.id] ?? initialHistory : initialHistory;
  const frame = showResult ? initialFrame : rotation ?? history.frames[history.index];
  const view = image && frameBounds(frame, image.naturalWidth, image.naturalHeight);
  const markCount = image && !showResult ? visibleMarks(frame, image.naturalWidth, image.naturalHeight).length : 0;
  const guide = mode === "single" && allowGuide && Boolean(selection.useGuide && markCount);
  const limit = getImageEditSourceMaxCount(activeKind, mode);
  const spec = currentPlatform && getImageEditSpec(activeKind, currentPlatform);
  const platformFrame = currentPlatform && (activeKind === "picture_wall" ? PICTURE_WALL_SOURCE_SIZE
    : activeKind === "product" ? currentPlatform.product.export
      : activeKind === "poster" ? currentPlatform.poster.export : currentPlatform[activeKind]);
  const viewportKey = `${selectionKey}/${source?.id ?? ""}`;
  const editable = Boolean(image && source && !showResult && !busy && !importing);
  const canSubmit = Boolean(currentPlatform && entry.images.length && entry.instruction.trim() && !busy && !globalBusy && !importing && !crop && !rotation);
  const completed = getImageEditBatchCompletedCount(entry.batchEntries);
  const failed = entry.batchEntries.filter((item) => item.item.status === "failed").length;

  useEffect(() => {
    if (mode !== "single") return;
    const request = new AbortController();
    const timeout = globalThis.setTimeout(() => request.abort(), 5000);
    void isCanvasGuideAvailable(request.signal).then((available) => {
      if (!request.signal.aborted) setAllowGuide(available);
    }).catch(() => {
      if (!request.signal.aborted) setAllowGuide(false);
    });
    return () => { globalThis.clearTimeout(timeout); request.abort(); };
  }, [mode]);

  useEffect(() => {
    setCrop(null);
    setRotation(null);
    setTool("pan");
  }, [selectionKey, source?.id, showResult]);

  function changeSelection(next: NonNullable<typeof entry.selection>) {
    setFeedback("");
    workspace.setSelection(activeKind, next);
  }

  async function importFiles(files: FileList | File[], asReference = false) {
    if (busy || importing || files.length === 0) return;
    const free = asReference ? 1 : limit - entry.images.length;
    if (free <= 0) { setFeedback(`当前模式最多可添加 ${limit} 张原图`); return; }
    const selected = [...files].slice(0, free);
    const exceeded = files.length > free;
    await workspace.runImport(async () => {
      const imported = [];
      const failures = [];
      for (const file of selected) {
        try { imported.push(await prepareEditImage(file)); }
        catch (error: unknown) { failures.push(`${file.name || "图片"}：${message(error)}`); }
      }
      if (imported.length) {
        if (asReference) workspace.setReferenceImages(activeKind, imported);
        else workspace.setImages(activeKind, [...entry.images, ...imported]);
        changeSelection({ id: imported[0].id, result: false, useGuide: false });
      }
      if (exceeded) failures.push(`已达到${asReference ? "参考图" : "原图"}数量上限`);
      setFeedback(failures.join("；"));
    });
  }

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (event.defaultPrevented || !editor.current || (event.target instanceof HTMLElement && event.target.closest("input, textarea, [contenteditable]"))) return;
      const files = extractClipboardImageFiles(event.clipboardData?.items);
      if (!files.length) return;
      event.preventDefault();
      void importFiles(files);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  });

  function onDrop(event: DragEvent) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    void importFiles(event.dataTransfer.files);
  }

  function updateFrame(next: EditFrame) {
    if (source && editable && next !== frame) workspace.setEdit(activeKind, source.id, pushFrame(history, next));
  }

  function stepHistory(offset: number) {
    if (!source || !editable) return;
    if (rotation) { setRotation(null); return; }
    const index = history.index + offset;
    if (index >= 0 && index < history.frames.length) {
      setCrop(null);
      workspace.setEdit(activeKind, source.id, { ...history, index });
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing || (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]"))) return;
    if ((event.metaKey || event.ctrlKey) && ["z", "y"].includes(event.key.toLowerCase()) && editable) {
      event.preventDefault();
      stepHistory(event.key.toLowerCase() === "y" || event.shiftKey ? 1 : -1);
    }
    if (event.key === "Escape") { setCrop(null); setRotation(null); }
  }

  function removeSource() {
    if (!source || busy) return;
    if (reference) workspace.setReferenceImages(activeKind, []);
    else workspace.setImages(activeKind, entry.images.filter((item) => item.id !== source.id));
    changeSelection({ id: undefined, result: false, useGuide: false });
  }

  async function useResult() {
    if (!result?.rawDataUrl || !source || !showResult || busy || importing) return;
    try {
      const [header, encoded] = result.rawDataUrl.split(",", 2);
      const type = /^data:(image\/(?:webp|jpeg|png));base64$/.exec(header)?.[1];
      if (!type || !encoded) throw new Error("无法读取修改结果");
      const binary = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
      const extension = type === "image/webp" ? "webp" : type === "image/jpeg" ? "jpg" : "png";
      const next = await prepareEditImage(new File([binary], `修改结果.${extension}`, { type }), result.productName ?? source.productName);
      const images = mode === "single" ? [next] : entry.images.map((item) => item.id === source.id ? next : item);
      workspace.setImages(activeKind, images, { id: next.id, result });
      changeSelection({ id: next.id, result: false, useGuide: false });
    } catch (error: unknown) { setFeedback(message(error)); }
  }

  async function copyResult() {
    if (!result) return;
    try {
      await copyGeneratedItemImage(result);
      setFeedback("AI 结果已复制");
    } catch (error: unknown) { setFeedback(`复制失败：${message(error)}`); }
  }

  async function exportImage() {
    if (!image || !currentPlatform || saving) return;
    setSaving(true);
    try {
      const item = showResult && result ? result : {
        kind: activeKind, status: "succeeded" as const, rawDataUrl: null,
        rawBase64: await base64FromBlob(await canvasFile(renderEditImage(image, frame), "画布导出.png")),
      };
      const path = await saveGeneratedAsset(activeKind, item, workspace.shopName || "修改图片", currentPlatform,
        showResult ? result?.productName : source?.productName);
      if (path) setFeedback(`已保存至 ${path}`);
    } catch (error: unknown) { setFeedback(`导出失败：${message(error)}`); }
    finally { setSaving(false); }
  }

  function editButton(label: string, action: () => void, disabled = false, pressed?: boolean) {
    const toolIcon = TOOL_ICONS[label];
    if (toolIcon) {
      const [Icon, title] = toolIcon;
      return <button key={label} className="iec-button iec-icon" type="button" aria-label={label} title={title}
        disabled={disabled} aria-pressed={pressed} onClick={action}><Icon size={18} aria-hidden="true" /></button>;
    }
    return <button key={label} type="button" className="iec-button" disabled={disabled} aria-pressed={pressed} onClick={action}>{label}</button>;
  }

  return (
    <section ref={editor} className="iec-workspace" aria-label="修改图片画布" onKeyDown={onKeyDown}>
      <div className="iec-top">
        <div className="iec-modes" role="group" aria-label="修改模式">
          {editButton("单张修改", () => workspace.setMode("single"), importing, mode === "single")}
          {editButton("批量逐张修改", () => workspace.setMode("batch"), importing, mode === "batch")}
        </div>
        <ImageEditKindSelect value={activeKind} disabled={importing} onChange={workspace.setActiveKind} />
        <PlatformSelect value={workspace.platform} onChange={workspace.setPlatform} />
        {spec && <span className="iec-muted">{activeKind === "poster" ? "原尺寸导出" : `导出 ${spec.exportLabel}`}</span>}
      </div>
      <div className="iec-body">
        <div className="iec-tools" role="group" aria-label="画布工具">
          {TOOLS.filter((option) => mode === "single" || (option.id !== "box" && option.id !== "brush")).map((option) =>
            editButton(option.label, () => { setTool(option.id); setCrop(null); }, option.id === "pan" ? !image : !editable || !!rotation, tool === option.id))}
          <hr />
          {editButton("旋转 90°", () => {
            if (!image) return;
            const next = rotateFrame(frame, image.naturalWidth, image.naturalHeight);
            setRotation(next.turn === history.frames[history.index].turn ? null : next);
            setTool("pan");
          }, !editable || !!crop)}
          {editButton("撤销", () => stepHistory(-1), !editable || (!rotation && history.index === 0))}
          {editButton("重做", () => stepHistory(1), !editable || !!rotation || history.index === history.frames.length - 1)}
          {mode === "single" && editButton("清除标记", () => updateFrame({ ...frame, marks: [] }), !editable || !!rotation || frame.marks.length === 0)}
        </div>
        <div className="iec-stage" onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); }} onDrop={onDrop}>
          <div className="iec-stage-bar">
            <span className="iec-name" title={source?.name}>{showResult ? "AI 修改结果" : source?.name ?? "原图"}</span>
            {source && result && <div className="iec-modes" role="group" aria-label="原图与结果">
              {editButton("原图", () => changeSelection({ result: false }), false, !showResult)}
              {editButton("AI 结果", () => changeSelection({ result: true, useGuide: false }), false, showResult)}
            </div>}
            {view && <span className="iec-muted">{view.width} × {view.height}</span>}
          </div>
          {image ? <CanvasSurface key={viewportKey} image={image} frame={frame} tool={tool} crop={crop} readOnly={!editable}
            guideRatio={showGuide && platformFrame ? platformFrame.w / platformFrame.h : undefined} savedViewport={viewports.current[viewportKey]}
            onViewport={(viewport) => { viewports.current[viewportKey] = viewport; }}
            fitRequest={fitRequest} zoomRequest={zoomRequest} onMark={(mark) => updateFrame({ ...frame, marks: [...frame.marks, mark] })}
            onCrop={setCrop} onZoom={setZoom} /> : <div className="iec-empty" tabIndex={0}>
            <strong>{imageError || (imageSource ? "正在加载图片…" : "拖入或粘贴图片")}</strong>
            {!imageSource && <ImagePlus size={32} color="var(--accent)" aria-hidden="true" />}
            {!imageSource && editButton(importing ? "正在导入…" : "选择图片", () => input.current?.click(), busy || importing)}
          </div>}
          <div className="iec-stage-bar iec-stage-footer">
            {editButton("−", () => setZoomRequest({ value: 0.8 }), !image)}
            <span aria-label="缩放比例">{image ? `${Math.round(zoom * 100)}%` : "—"}</span>
            {editButton("＋", () => setZoomRequest({ value: 1.25 }), !image)}
            {editButton("适合窗口", () => setFitRequest((value) => value + 1), !image)}
            {editButton("平台比例参考", () => setShowGuide(!showGuide), !image || !platformFrame, showGuide)}
            {rotation && <>
              {editButton("确认旋转", () => {
                if (source) workspace.setEdit(activeKind, source.id, pushFrame(history, rotation));
                setRotation(null);
              }, !editable)}
              {editButton("取消旋转", () => setRotation(null))}
            </>}
            {crop && <>
              {editButton("确认裁剪", () => { if (image) updateFrame(cropFrame(frame, crop, image.naturalWidth, image.naturalHeight)); setCrop(null); }, !editable)}
              {editButton("取消裁剪", () => setCrop(null))}
            </>}
          </div>
        </div>
        <aside className="iec-panel">
          <label className="field"><span className="field__label">店铺名称</span><input className="input" maxLength={40} value={workspace.shopName} onChange={(event) => workspace.setShopName(event.target.value)} /></label>
          {activeKind === "product" && source && !reference && !showResult && <label className="field"><span className="field__label">菜品名称</span><input className="input" maxLength={40} disabled={!editable} value={source.productName} onChange={(event) => workspace.setImages(activeKind, entry.images.map((item) => item.id === source.id ? { ...item, productName: event.target.value } : item))} /></label>}
          <label className="field"><span className="field__label">修改要求</span><textarea className="textarea" maxLength={300} rows={4} placeholder="例如：把店招上的文字替换为……" value={entry.instruction} onChange={(event) => workspace.setInstruction(activeKind, event.target.value)} /></label>
          <div className="iec-reference">
            {editButton(entry.referenceImages.length ? "更换参考图" : "添加参考图", () => referenceInput.current?.click(), busy || importing)}
            {entry.referenceImages[0] && editButton("查看参考图", () => changeSelection({ id: entry.referenceImages[0].id, result: false, useGuide: false }), false, reference)}
          </div>
          {entry.referenceImages.length > 0 && <span className="iec-muted">
            {shouldUseOptionalReferenceAsEditBase(entry.instruction) ? "参考图用作底图和场景" : "参考图用于风格与细节参照"}
          </span>}
          {mode === "single" && markCount > 0 && <label className="iec-guide"><input type="checkbox" checked={guide} disabled={!allowGuide || busy} onChange={(event) => changeSelection({ useGuide: event.target.checked })} />
            <span>{allowGuide ? "提交圈选引导，圈外仍可能变化" : "当前网关暂不支持提交圈选"}</span>
          </label>}
          <button type="button" className="btn btn--primary btn--block" disabled={!canSubmit} onClick={() => {
            changeSelection({ id: reference ? entry.images[0]?.id : source?.id, result: false, useGuide: false });
            void workspace.generate(activeKind, guide ? source?.id : undefined);
          }}>
            {busy ? "任务处理中…" : mode === "batch" ? `开始批量修改 · ${entry.images.length} 张` : `AI 修改 · ${entry.images.length} 张原图`}
          </button>
          <div className="iec-output-actions">
            {!showResult && editButton("导出画布", () => void exportImage(), !image || !currentPlatform || saving || !!crop || !!rotation)}
            {showResult && result?.editExport && result.editExport.platform !== workspace.platform && currentPlatform &&
              editButton(`按${currentPlatform.label}规格导出`, () => void exportImage(), !image || saving)}
            {result && editButton("下载 AI 结果", () => { if (batchEntry) void workspace.downloadBatchItem(activeKind, batchEntry.sourceImageId); else void workspace.download(activeKind); })}
            {result && canCopyGeneratedItemImage(result) && editButton("复制 AI 结果", () => void copyResult())}
            {showResult && editButton("用此结果继续修改", () => void workspace.runImport(useResult), busy || importing)}
            {pending?.status === "failed" && batchEntry && entry.batchSnapshot && editButton("重试这张", () => void workspace.retryBatchItem(activeKind, batchEntry.sourceImageId), busy || globalBusy)}
            {source && !showResult && editButton(reference ? "移除参考图" : "移除原图", removeSource, busy || importing)}
          </div>
          {mode === "batch" && <div className="iec-batch-summary"><span>已完成 {completed}/{entry.images.length}{failed ? ` · 失败 ${failed}` : ""}</span>{editButton("批量下载", () => void workspace.downloadBatchAll(activeKind), completed === 0)}</div>}
          {globalBusy && !busy && <span className="iec-muted">生成额度已满，草稿仍可编辑</span>}
          {pending && pending.status !== "idle" && <span role="status" className="iec-muted">{STATUS[pending.status]}{pending.errorMessage ? ` · ${pending.errorMessage}` : ""}{result && pending.status !== "succeeded" ? " · 可查看上次结果" : ""}</span>}
          {(result?.archiveError || result?.historyError) && <span role="status" className="iec-muted">AI 结果已生成，云端归档可能不完整，可先下载。</span>}
          {importing && <span className="iec-muted" role="status">正在读取图片…</span>}
          {feedback && <span className="iec-feedback" role="status">{feedback}</span>}
        </aside>
      </div>
      <div className="iec-filmstrip" aria-label="原图列表">
        {mode === "batch" && failed > 0 && editButton("仅失败项", () => setOnlyFailed(!onlyFailed), false, onlyFailed)}
        {entry.images.filter((item) => mode !== "batch" || !onlyFailed || failed === 0 || entry.batchEntries.some((batch) => batch.sourceImageId === item.id && batch.item.status === "failed")).map((item) => {
          const batch = entry.batchEntries.find((status) => status.sourceImageId === item.id);
          return <button key={item.id} type="button" className="iec-thumb" aria-pressed={item.id === source?.id} onClick={() => changeSelection({ id: item.id, result: false, useGuide: false })}>
            <img src={item.dataUrl} alt="" /><span title={item.name}>{item.productName || item.name || IMAGE_EDIT_LABEL[activeKind]}</span>
            {mode === "batch" && <small>{STATUS[batch?.item.status ?? "idle"]}</small>}
          </button>;
        })}
        {mode === "single" && entry.lastSuccess?.rawDataUrl && <button type="button" className="iec-thumb" aria-pressed={showResult}
          onClick={() => changeSelection({ id: reference ? entry.images[0]?.id : source?.id, result: true, useGuide: false })}>
          <img src={entry.lastSuccess.rawDataUrl} alt="" /><span>最近结果</span>
        </button>}
        {editButton(`添加原图 ${entry.images.length}/${limit}`, () => input.current?.click(), busy || importing || entry.images.length >= limit)}
      </div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" multiple={limit > 1} hidden onChange={(event) => { if (event.target.files) void importFiles(event.target.files); event.target.value = ""; }} />
      <input ref={referenceInput} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => { if (event.target.files) void importFiles(event.target.files, true); event.target.value = ""; }} />
    </section>
  );
}

function useDecodedImage(source: Blob | string | undefined) {
  const [loaded, setLoaded] = useState<{ source: Blob | string; image?: HTMLImageElement; error?: string }>();
  useEffect(() => {
    if (!source) { setLoaded(undefined); return; }
    let current = true;
    setLoaded(undefined);
    void decodeEditImage(source).then((image) => { if (current) setLoaded({ source, image }); }, (error: unknown) => {
      if (current) setLoaded({ source, error: `打开图片失败：${message(error)}` });
    });
    return () => { current = false; };
  }, [source]);
  return loaded?.source === source && loaded ? loaded : { image: undefined, error: undefined };
}

function message(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
