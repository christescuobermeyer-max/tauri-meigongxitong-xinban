import { type ImageEditKind, type ImageEditMode } from "../lib/image-edit";
import type { GenerationItem, Platform, PlatformSpec, UploadedImage } from "../types";
import ImageEditInputCard from "./ImageEditInputCard";
import ImageEditKindSelect from "./ImageEditKindSelect";
import ImageEditResults from "./ImageEditResults";
import PlatformSelect from "./PlatformSelect";

interface Entry {
  images: UploadedImage[];
  referenceImages: UploadedImage[];
  instruction: string;
  item: GenerationItem;
  batchEntries: Array<{
    sourceImageId: string;
    sourceName: string;
    productName: string;
    previewUrl: string;
    item: GenerationItem;
  }>;
}

interface Props {
  activeKind: ImageEditKind;
  setActiveKind: (kind: ImageEditKind) => void;
  shopName: string;
  setShopName: (value: string) => void;
  platform: Platform | null;
  setPlatform: (platform: Platform) => void;
  currentPlatform: PlatformSpec | null;
  mode: ImageEditMode;
  setMode: (mode: ImageEditMode) => void;
  entries: Record<ImageEditKind, Entry>;
  busy: boolean;
  submitDisabled?: boolean;
  setImages: (kind: ImageEditKind, images: UploadedImage[]) => void;
  setReferenceImages: (kind: ImageEditKind, images: UploadedImage[]) => void;
  setInstruction: (kind: ImageEditKind, value: string) => void;
  onGenerate: (kind: ImageEditKind) => void;
  onDownload: (kind: ImageEditKind) => void;
  onRetryBatchItem: (kind: ImageEditKind, sourceImageId: string) => void;
  onDownloadBatchItem: (kind: ImageEditKind, sourceImageId: string) => void;
  onBatchDownload: (kind: ImageEditKind) => void;
}

export default function ImageEditPage({
  activeKind,
  setActiveKind,
  shopName,
  setShopName,
  platform,
  setPlatform,
  currentPlatform,
  mode,
  setMode,
  entries,
  busy,
  submitDisabled = busy,
  setImages,
  setReferenceImages,
  setInstruction,
  onGenerate,
  onDownload,
  onRetryBatchItem,
  onDownloadBatchItem,
  onBatchDownload,
}: Props) {
  const activeEntry = entries[activeKind];

  return (
    <>
      <div className="panel-stack">
        <section className="card image-edit-card">
          <div className="card__header image-edit-card__header">
            <div className="card__heading">
              <div className="card__title">修改图片</div>
              <span className="card__hint">选择图片类型，上传原图并填写修改要求</span>
            </div>
            <div className="image-edit-card__switches">
              <div className="segmented image-edit-mode-select" role="radiogroup" aria-label="修改图片方式">
                {([
                  { value: "single", label: "单张修改" },
                  { value: "batch", label: "批量逐张修改" },
                ] as Array<{ value: ImageEditMode; label: string }>).map((option) => (
                  <button
                    key={option.value}
                    className="segmented__item"
                    type="button"
                    data-active={mode === option.value}
                    disabled={busy}
                    onClick={() => setMode(option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <ImageEditKindSelect value={activeKind} onChange={setActiveKind} />
            </div>
          </div>
          <div className="card__body image-edit-card__body">
            <div className="image-edit-meta-row">
              <div className="field">
                <label className="field__label">店铺名称</label>
                <input
                  className="input"
                  placeholder="用于归档、命名和辅助生成"
                  value={shopName}
                  onChange={(event) => setShopName(event.target.value)}
                  maxLength={40}
                />
              </div>
              <div className="field">
                <label className="field__label">投放平台</label>
                <PlatformSelect value={platform} onChange={setPlatform} />
                <span className="field__hint">按当前图片类型使用对应平台导出尺寸</span>
              </div>
            </div>
            <hr className="image-edit-divider" />
            <ImageEditInputCard
              kind={activeKind}
              mode={mode}
              platform={currentPlatform}
              images={activeEntry.images}
              referenceImages={activeEntry.referenceImages}
              instruction={activeEntry.instruction}
              busy={busy}
              submitDisabled={submitDisabled}
              onImagesChange={(images) => setImages(activeKind, images)}
              onReferenceImagesChange={(images) => setReferenceImages(activeKind, images)}
              onInstructionChange={(value) => setInstruction(activeKind, value)}
              onGenerate={() => onGenerate(activeKind)}
            />
          </div>
        </section>
      </div>
      <ImageEditResults
        platform={currentPlatform}
        mode={mode}
        activeKind={activeKind}
        entries={entries}
        onRetry={onGenerate}
        onDownload={onDownload}
        onRetryBatchItem={onRetryBatchItem}
        onDownloadBatchItem={onDownloadBatchItem}
        onBatchDownload={onBatchDownload}
      />
    </>
  );
}
