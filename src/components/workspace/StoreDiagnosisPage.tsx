import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import type useStoreDiagnosisWorkspace from "../../hooks/useStoreDiagnosisWorkspace";
import { extractClipboardImageFiles } from "../../lib/clipboard-images";
import { copyImageBlobToClipboard } from "../../lib/clipboard-image";
import { pickSavePath, saveBase64Image } from "../../lib/desktop/files";
import {
  checkCopy,
  editReport,
  relative,
  topics,
  type Point,
  type Rect,
  type Report,
} from "../../lib/store-diagnosis/model";
import { drawReport } from "../../lib/store-diagnosis/render";
import { IconCopy, IconDownload, IconUpload, IconStore } from "../Icons";
import "../../styles/store-diagnosis.css";

type Workspace = ReturnType<typeof useStoreDiagnosisWorkspace>;
type Props = { workspace: Workspace; full: boolean };

function offset(e: PointerEvent, el: HTMLElement) {
  const r = el.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
}
function Original({ workspace: w, full }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const start = useRef<Point>();
  const [crop, setCrop] = useState<Rect>();
  useLayoutEffect(() => {
    const c = ref.current!,
      img = w.image!;
    c.width = img.width;
    c.height = img.height;
    c.getContext("2d")!.drawImage(img, 0, 0);
    setCrop(undefined);
  }, [w.image]);
  return (
    <div className="sd-original">
      <div className="sd-source">
        <canvas
          ref={ref}
          style={{ cursor: w.cropping ? "crosshair" : "default" }}
          onPointerDown={(e) => {
            if (!w.cropping || w.busy) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            start.current = offset(e, e.currentTarget);
            setCrop(undefined);
          }}
          onPointerMove={(e) => {
            const a = start.current;
            if (!a) return;
            const b = relative(offset(e, e.currentTarget), { x: 0, y: 0, w: 1, h: 1 });
            setCrop({
              x: Math.min(b.x, a.x),
              y: Math.min(b.y, a.y),
              w: Math.abs(b.x - a.x),
              h: Math.abs(b.y - a.y),
            });
          }}
          onLostPointerCapture={() => {
            start.current = undefined;
          }}
        />
        {w.cropping && crop && (
          <div
            className="sd-region"
            style={{
              left: crop.x * 100 + "%",
              top: crop.y * 100 + "%",
              width: crop.w * 100 + "%",
              height: crop.h * 100 + "%",
            }}
          />
        )}
      </div>
      {w.cropping && (
        <div className="sd-row">
          <strong>在截图上拖出要分析的区域</strong>
          <button className="btn btn--secondary" disabled={w.busy} onClick={() => w.setCropping(false)}>
            返回
          </button>
          <button
            className="btn btn--primary"
            disabled={w.busy || full || !crop}
            onClick={() => w.start(undefined, crop)}
          >
            确认并分析
          </button>
        </div>
      )}
    </div>
  );
}

function Preview({ w, report }: { w: Workspace; report: Report }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [layout, setLayout] = useState<ReturnType<typeof drawReport>>();
  const [zoom, setZoom] = useState(false);
  const [saving, setSaving] = useState(false);
  const [drag, setDrag] = useState<Point>();
  const index = w.selected,
    item = report.items[index];
  const current = drag ? editReport(report, index, { point: drag }) : report;
  useLayoutEffect(() => {
    if (ref.current && w.image)
      setLayout(drawReport(ref.current, w.image, drag ? editReport(report, index, { point: drag }) : report));
  }, [w.image, report, drag, index]);
  const note = checkCopy(item);
  const flagged = report.items
    .map((it, i) => (it.status !== "observed" || checkCopy(it) ? i + 1 : 0))
    .filter(Boolean);
  function move(i: number, point: Point) {
    w.edit(editReport(report, i, { point }));
  }
  function pointAt(e: PointerEvent) {
    const p = offset(e, ref.current!);
    return relative({ x: p.x * 1200, y: p.y * layout!.height }, layout!.rect);
  }
  async function deliver(save: boolean) {
    const canvas = ref.current;
    if (!canvas || !w.checked || !layout || layout.error || saving || drag) return;
    setSaving(true);
    w.setMessage("");
    try {
      if (save) {
        const name = report.storeName.replace(/[\\/:*?"<>|]/g, "").trim();
        const path = await pickSavePath(
          (name ? name + "-" : "") + "店铺线上诊断报告-" + new Date().toLocaleDateString("sv-SE") + ".png",
          [{ name: "PNG 图像", extensions: ["png"] }],
        );
        if (!path) return;
        await saveBase64Image({ base64_data: canvas.toDataURL("image/png").split(",")[1], output_path: path });
        w.markSaved();
        w.setMessage("报告已保存");
      } else {
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((b) => (b ? resolve(b) : reject()), "image/png"),
        );
        await copyImageBlobToClipboard(blob);
        w.setMessage("报告图已复制");
      }
    } catch {
      w.setMessage(save ? "保存失败，请重新选择保存位置" : "复制失败，请下载高清图");
    } finally {
      setSaving(false);
    }
  }
  const disabled = w.busy || saving;
  const locked = disabled || !w.checked || !!layout?.error || !!drag;
  const area = (r: Rect) => ({
    left: r.x / 12 + "%",
    top: (r.y / layout!.height) * 100 + "%",
    width: r.w / 12 + "%",
    height: (r.h / layout!.height) * 100 + "%",
  });
  return (
    <>
      <div className="sd-row sd-toolbar">
        <span className="sd-muted">{w.draft?.source}</span>
        <button className="btn btn--ghost btn--sm" onClick={() => setZoom(!zoom)}>
          {zoom ? "适应窗口" : "放大查看"}
        </button>
        <button className="btn btn--secondary" disabled={!w.draft?.history.length || disabled} onClick={w.undo}>
          撤销
        </button>
        <button
          className="btn btn--secondary"
          disabled={disabled || report === w.draft?.initial}
          onClick={() => w.edit(w.draft!.initial)}
        >
          恢复初稿
        </button>
      </div>
      <div className="sd-scroll">
        <div className="sd-paper" style={{ width: zoom ? "150%" : "100%" }}>
          <canvas ref={ref} aria-label="店铺线上诊断报告预览" />
          {layout?.cards.map((card, i) => (
            <button
              key={i}
              aria-label={"编辑" + topics[i][1]}
              className={"sd-hit" + (index === i ? " active" : "")}
              style={area(card)}
              onClick={() => w.setSelected(i)}
            />
          ))}
          {layout && (
            <button
              className="sd-hit"
              aria-label="点击截图定位所选编号"
              style={area(layout.rect)}
              disabled={disabled}
              onPointerDown={(e) => move(index, pointAt(e))}
            />
          )}
          {layout?.points.map(
            (p, i) =>
              p && (
                <button
                  className={"sd-hit sd-dot" + (index === i ? " active" : "")}
                  key={i}
                  aria-label={"移动编号" + (i + 1)}
                  disabled={disabled}
                  style={area({ x: p.x - 15, y: p.y - 15, w: 30, h: 30 })}
                  onPointerDown={(e) => {
                    w.setSelected(i);
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    if (e.currentTarget.hasPointerCapture(e.pointerId) && e.buttons) setDrag(pointAt(e));
                  }}
                  onPointerUp={(e) => {
                    if (drag) move(i, pointAt(e));
                    setDrag(undefined);
                  }}
                  onPointerCancel={() => setDrag(undefined)}
                  onKeyDown={(e) => {
                    const d: Record<string, number[]> = {
                      ArrowLeft: [-2, 0],
                      ArrowRight: [2, 0],
                      ArrowUp: [0, -2],
                      ArrowDown: [0, 2],
                    };
                    if (d[e.key]) {
                      e.preventDefault();
                      w.setSelected(i);
                      move(i, relative({ x: p.x + d[e.key][0], y: p.y + d[e.key][1] }, layout.rect));
                    }
                  }}
                />
              ),
          )}
        </div>
      </div>
      <div className="sd-editor">
        <div className="sd-row">
          <strong>核对与编辑</strong>
          <span className="sd-muted">选卡片改文字，点击截图放置编号，拖动或用方向键微调</span>
        </div>
        <div className="sd-row sd-tabs">
          {topics.map(([, title], i) => (
            <button
              className="btn btn--sm btn--secondary"
              data-active={index === i}
              onClick={() => w.setSelected(i)}
              key={title}
            >
              {i + 1} {title}
            </button>
          ))}
        </div>
        <div className="sd-fields">
          <label>
            店铺名称
            <input
              className="input"
              disabled={disabled}
              value={report.storeName}
              placeholder="请核对店名，留空可隐藏"
              maxLength={64}
              onChange={(e) => w.edit({ ...report, storeName: e.target.value })}
            />
          </label>
          {(["current", "advice"] as const).map((k) => (
            <label key={k}>
              {k === "current" ? "现状" : "建议"}
              <textarea
                className="input"
                disabled={disabled}
                value={item[k]}
                rows={3}
                maxLength={100}
                onChange={(e) => w.edit(editReport(report, index, { [k]: e.target.value.replace(/[\r\n]/g, "") }))}
              />
            </label>
          ))}
        </div>
        <div className="sd-muted">
          第 {index + 1} 项依据 · {item.evidence.map((e) => e.text).join(" / ") || "未自动定位，可点击左侧截图放置编号，也可直接核对文案"}
        </div>
        {flagged.length > 0 && (
          <div className="sd-warn">
            请重点核对第 {flagged.join("、")} 项{note ? " · " + note : ""}
          </div>
        )}
        {layout?.error && (
          <div role="alert" className="sd-warn">
            {layout.error}
          </div>
        )}
        <div className="sd-row sd-footer">
          <label>
            <input
              type="checkbox"
              checked={w.checked}
              disabled={
                disabled || !!layout?.error || current.items.some((it) => !it.current.trim() || !it.advice.trim())
              }
              onChange={(e) => w.setChecked(e.target.checked)}
            />{" "}
            已核对店名、金额、评分、建议和编号位置
          </label>
          <button className="btn btn--secondary" disabled={locked} onClick={() => deliver(false)}>
            <IconCopy />
            复制报告图
          </button>
          <button className="btn btn--primary" disabled={locked} onClick={() => deliver(true)}>
            <IconDownload />
            下载高清图
          </button>
        </div>
      </div>
    </>
  );
}

export default function StoreDiagnosisPage({ workspace: w, full }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const disabled = full || w.busy;
  useEffect(() => {
    function paste(e: ClipboardEvent) {
      if (disabled) return;
      const files = extractClipboardImageFiles(e.clipboardData?.items);
      if (files.length) {
        e.preventDefault();
        w.upload(files);
      }
    }
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, [disabled, w]);
  return (
    <section
      className={"sd-page" + (over ? " sd-over" : "")}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled) w.upload(Array.from(e.dataTransfer.files));
      }}
    >
      <input
        ref={input}
        hidden
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length && !disabled) w.upload(files);
        }}
      />
      {!w.image && !w.busy && (
        <>
          <div className="sd-intro">
            <h2>上传顾客点餐页</h2>
            <p>尽量截全店招、优惠、分类和前几道菜，生成一张可以发给老板的诊断报告。</p>
          </div>
          <button className="sd-drop" disabled={disabled} onClick={() => input.current?.click()}>
            <span className="sd-icon">
              <IconStore width={32} height={32} />
            </span>
            <strong>拖入截图，或按 Ctrl + V 粘贴</strong>
            <span>美团 / 淘宝闪购 · 单张 PNG、JPEG、WebP · 最大 24 MB</span>
            <span className="btn btn--primary">
              <IconUpload />
              选择截图
            </span>
          </button>
          <div className="sd-topics">
            {topics.map(([, t], i) => (
              <span key={t}>
                <b>{i + 1}</b>
                {t}
              </span>
            ))}
          </div>
        </>
      )}
      <div className="sd-row">
        <span className="sd-muted">截图将发送到云端识别，可能产生费用。请先遮住地址、电话等私人信息。</span>
        {w.image && !w.busy && (
          <>
            <button className="btn btn--secondary" disabled={full} onClick={() => input.current?.click()}>
              换图
            </button>
            {!w.cropping && (
              <>
                <button className="btn btn--secondary" onClick={() => w.setCropping(true)}>
                  框选区域
                </button>
                <button className="btn btn--secondary" disabled={full} onClick={() => w.start()}>
                  重新分析
                </button>
                {!w.draft && (
                  <button className="btn btn--secondary" onClick={w.manual}>
                    手动编辑
                  </button>
                )}
              </>
            )}
          </>
        )}
      </div>
      {w.busy && (
        <div className="sd-row" role="status">
          <span className="spinner" />
          正在识别店铺信息，请稍候…
          <button className="btn btn--ghost" onClick={w.cancel}>
            停止等待
          </button>
        </div>
      )}
      {w.message && (
        <div className="sd-message" role="status">
          {w.message}
        </div>
      )}
      {w.image &&
        (w.cropping || !w.draft ? (
          <Original workspace={w} full={full} />
        ) : (
          <Preview w={w} report={w.draft.current} />
        ))}
    </section>
  );
}
