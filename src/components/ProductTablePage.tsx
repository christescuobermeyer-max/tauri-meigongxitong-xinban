import type { ChangeEvent } from "react";
import type useProductTableWorkspace from "../hooks/useProductTableWorkspace";
import { PRODUCT_TABLE_MAX_ITEMS, type ProductTableNameMode } from "../lib/product-table";
import BatchDownloadButton from "./BatchDownloadButton";
import GenerationResultTile from "./GenerationResultTile";
import { IconImage, IconSparkles } from "./Icons";
import ImageUpload from "./ImageUpload";
import PlatformSelect from "./PlatformSelect";
import ProgressSteps from "./ProgressSteps";
import "../styles/product-result-panel.css";

interface Props {
  slot: ReturnType<typeof useProductTableWorkspace>;
  elapsed: number;
  submitDisabled: boolean;
}

export default function ProductTablePage({ slot, elapsed, submitDisabled }: Props) {
  const platformSpec = slot.currentPlatform;
  const canSubmit = Boolean(slot.platform) && slot.shopName.trim().length > 0 && slot.entries.length > 0 && !submitDisabled;
  const exportSize = platformSpec ? `${platformSpec.product.export.w}×${platformSpec.product.export.h}` : "请选择平台";

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void slot.loadTable(file);
  }

  return (
    <>
      <div className="panel-stack">
        <div className="card">
          <div className="card__header">
            <div className="card__heading">
              <div className="card__title">表格批量生成</div>
              <span className="card__hint">上传美团批量上架表格，按商品名称一键生成全部产品图，最多 {PRODUCT_TABLE_MAX_ITEMS} 个</span>
            </div>
          </div>

          <div className="card__body">
            <div className="field">
              <label className="field__label">店铺名称</label>
              <input
                className="input"
                placeholder="例如：老张东北烧烤（万达店）"
                value={slot.shopName}
                onChange={(event) => slot.setShopName(event.target.value)}
                maxLength={40}
              />
              <span className="field__hint">用于判断店铺品类和画面氛围，也用于下载文件命名</span>
            </div>

            <div className="field">
              <label className="field__label">投放平台</label>
              <PlatformSelect value={slot.platform} onChange={slot.setPlatform} />
              <span className="field__hint">
                {platformSpec
                  ? `导出 ${exportSize}${platformSpec.product.maxBytes ? ` · JPG 不超过 ${Math.floor(platformSpec.product.maxBytes / 1024)}KB` : ""}`
                  : "请先选择美团或淘宝闪购，系统会按所选平台生成对应尺寸"}
              </span>
            </div>

            <div className="field">
              <label className="field__label">产品名称显示方式</label>
              <select
                className="input"
                value={slot.nameMode}
                onChange={(event) => slot.setNameMode(event.target.value as ProductTableNameMode)}
              >
                <option value="without">不带产品名称（纯菜品图）</option>
                <option value="with">带产品名称</option>
              </select>
            </div>

            <div className="field">
              <label className="field__label">参考设计风格图（可选）</label>
              <ImageUpload
                images={slot.styleImages}
                onChange={slot.setStyleImages}
                maxCount={1}
                disabled={slot.busy}
                dropzoneTitle="可选：点击、拖拽或 Ctrl+V 粘贴 1 张参考设计风格图"
                compressedLabel="风格参考总"
              />
              <span className="field__hint">
                {slot.styleImages.length > 0
                  ? "表格里所有商品都会沿用这张图的背景、构图、光线和餐具风格，只把菜换成对应商品"
                  : "不上传就按菜名直接生成；上传后所有产品图统一成这张图的风格"}
              </span>
            </div>

            <div className="field">
              <label className="field__label">批量上架表格</label>
              <input className="input" type="file" accept=".xlsx" disabled={slot.busy} onChange={handleFile} />
              <span className="field__hint">
                {slot.fileName
                  ? `已读取「${slot.fileName}」：${slot.entries.length} 个商品，点商品名后的 × 可去掉不需要生成的商品`
                  : "支持美团后台导出的批量上架 .xlsx 表格，会读取「商品名称」列，多规格商品只生成一张"}
              </span>
              {slot.entries.length > 0 && (
                <div className="product-name-list">
                  {slot.entries.map((entry) => (
                    <span className="product-name-chip" key={entry.sourceImageId}>
                      {entry.productName}
                      {!slot.busy && (
                        <button
                          type="button"
                          className="product-name-chip__remove"
                          aria-label={`去掉 ${entry.productName}`}
                          onClick={() => slot.removeRow(entry.sourceImageId)}
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div style={{ marginTop: 18 }}>
              <button className="btn btn--primary btn--block btn--lg" disabled={!canSubmit} onClick={slot.handleGenerate}>
                <IconSparkles style={{ width: 14, height: 14 }} />
                {slot.busy ? "制作中…" : `开始批量生成（${slot.entries.length} 张）`}
              </button>
              {slot.busy && (
                <ProgressSteps
                  elapsedMs={elapsed}
                  steps={slot.entries.map((entry, index) => ({ index: index + 1, label: entry.productName, item: entry.item }))}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <div>
        <div className="results__head">
          <h2 className="section-heading" style={{ margin: 0 }}>生成结果</h2>
          <span className="meta-row">
            <span>店铺 <strong>{slot.shopName || "—"}</strong></span>
            <span>已完成 <strong>{slot.completedCount}</strong> / {slot.entries.length}</span>
          </span>
          <BatchDownloadButton
            label="批量下载产品图"
            meta={`已完成 ${slot.completedCount}/${slot.entries.length}`}
            disabled={slot.completedCount === 0 || !platformSpec}
            onClick={slot.downloadAll}
            title="按所选平台尺寸批量下载已生成成功的产品图"
          />
        </div>

        {slot.entries.length === 0 ? (
          <div className="result">
            <div className="result__body">
              <div className="result__placeholder">
                <IconImage style={{ width: 22, height: 22, color: "var(--fg-faint)" }} />
                <strong>上传美团批量上架表格后，即可按商品名称批量生成产品图</strong>
                <span>不需要产品实拍图，系统按菜名直接生成</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="product-batch-grid">
            {slot.entries.map((entry) => (
              <GenerationResultTile
                key={entry.sourceImageId}
                title={entry.productName}
                sub={entry.sourceName}
                item={entry.item}
                exportSize={exportSize}
                idleMessage="开始制作后会在这里展示"
                compact
                onRetry={() => slot.retry(entry.sourceImageId)}
                onDownload={() => slot.download(entry.sourceImageId)}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
