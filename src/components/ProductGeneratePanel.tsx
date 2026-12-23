import type {
  BrandStyle,
  GenerationItem,
  Platform,
  ThemeColor,
  UploadedImage,
} from "../types";
import { getPlatform } from "../lib/platforms";
import ProductShopNameFields, { type ProductShopNameProps } from "./ProductShopNameFields";
import AppearanceFields from "./AppearanceFields";
import PlatformSelect from "./PlatformSelect";
import ImageUpload from "./ImageUpload";
import { IconSparkles } from "./Icons";
import ProgressSteps from "./ProgressSteps";
import type { ProductImageProductNameMode } from "../hooks/useProductImageWorkspace";

interface Props extends ProductShopNameProps {
  productName: string;
  setProductName: (v: string) => void;
  productNameMode: ProductImageProductNameMode;
  setProductNameMode: (v: ProductImageProductNameMode) => void;
  platform: Platform | null;
  setPlatform: (p: Platform) => void;
  themeColor: ThemeColor | "";
  setThemeColor: (v: ThemeColor | "") => void;
  brandStyle: BrandStyle | "";
  setBrandStyle: (v: BrandStyle | "") => void;
  images: UploadedImage[];
  setImages: (imgs: UploadedImage[]) => void;
  onGenerate: () => void;
  busy: boolean;
  submitDisabled?: boolean;
  elapsed: number;
  product: GenerationItem;
}

export default function ProductGeneratePanel({
  storeLabel,
  shopName,
  setShopName,
  shopNameMode,
  setShopNameMode,
  productName,
  setProductName,
  productNameMode,
  setProductNameMode,
  platform,
  setPlatform,
  themeColor,
  setThemeColor,
  brandStyle,
  setBrandStyle,
  images,
  setImages,
  onGenerate,
  busy,
  submitDisabled = busy,
  elapsed,
  product,
}: Props) {
  const platformSpec = platform ? getPlatform(platform) : null;
  const includeProductName = productNameMode === "with";
  const shopMissing = !shopName.trim();
  const canSubmit =
    Boolean(platform) && !shopMissing && (!includeProductName || productName.trim().length > 0) && images.length > 0 && !submitDisabled;
  const source = platformSpec?.product.source;
  const target = platformSpec?.product.export;
  const fileHint = platformSpec?.product.maxBytes
    ? ` · JPG 不超过 ${Math.floor(platformSpec.product.maxBytes / 1024)}KB`
    : "";

  return (
    <div className="panel-stack">
      <div className="card">
        <div className="card__header">
          <div className="card__heading">
            <div className="card__title">制作1张设计图</div>
            <span className="card__hint">基于参考产品图重新设计 1 张高质感产品主图</span>
          </div>
        </div>

        <div className="card__body">
          <ProductShopNameFields
            storeLabel={storeLabel}
            shopName={shopName}
            setShopName={setShopName}
            shopNameMode={shopNameMode}
            setShopNameMode={setShopNameMode}
          />

          <div className="field">
            <label className="field__label">投放平台</label>
            <PlatformSelect value={platform} onChange={setPlatform} />
            <span className="field__hint">
              {platformSpec ?
                `原图 ${source?.w}×${source?.h} · 导出 ${target?.w}×${target?.h}${fileHint}` :
                "请先选择美团或淘宝闪购，系统会按所选平台生成对应尺寸"}
            </span>
          </div>

          <div className="field">
            <label className="field__label">产品名称显示方式</label>
            <select
              className="input"
              value={productNameMode}
              onChange={(event) => setProductNameMode(event.target.value as ProductImageProductNameMode)}
            >
              <option value="with">带产品名称</option>
              <option value="without">不带产品名称</option>
            </select>
            <span className="field__hint">
              {includeProductName
                ? "默认会把产品名称写入设计图文案中"
                : "生成时会去掉参考图中的产品名称"}
            </span>
          </div>

          <div className="field">
            <label className="field__label">产品名称</label>
            <input
              className="input"
              placeholder="会从第 1 张产品图文件名自动带出"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              disabled={!includeProductName}
              maxLength={40}
            />
            <span className="field__hint">
              {includeProductName
                ? "默认从上传文件名提取，可手动修改，生成时会写入图中"
                : "已选择不带产品名称，生成时产品名称为空"}
            </span>
          </div>

          <AppearanceFields
            themeColor={themeColor}
            setThemeColor={setThemeColor}
            brandStyle={brandStyle}
            setBrandStyle={setBrandStyle}
          />

          <div className="field">
            <label className="field__label">产品图（参考素材）</label>
            <ImageUpload images={images} onChange={setImages} maxCount={1} />
            <span className="field__hint">
              仅支持上传 1 张产品图，会发送更高清的产品图参考版本给生成接口
            </span>
          </div>

          <div style={{ marginTop: 18 }}>
            <button
              className="btn btn--primary btn--block btn--lg"
              disabled={!canSubmit}
              onClick={onGenerate}
            >
              <IconSparkles style={{ width: 14, height: 14 }} />
              {busy ? "制作中…" : shopMissing ? "先填写店铺名称" : "开始制作设计图"}
            </button>
            {busy && (
              <ProgressSteps
                elapsedMs={elapsed}
                steps={[{ index: 1, label: "调用系统制作设计图", item: product }]}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
