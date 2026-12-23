import { useState } from "react";
import type { GenerationWorkspace } from "../../hooks/useGenerationWorkspace";
import ProductGeneratePanel from "../ProductGeneratePanel";
import ProductResultPanel from "../ProductResultPanel";
import MultiStoreTabs from "./MultiStoreTabs";

interface Props {
  slots: GenerationWorkspace["productImageSlots"];
  elapsed: number;
  globalBusy?: boolean;
}

const TAB_LABELS = ["店铺1", "店铺2", "店铺3", "店铺4", "店铺5", "店铺6", "店铺7", "店铺8", "店铺9", "店铺10"];

export default function ProductImageWorkspacePage({ slots, elapsed, globalBusy = false }: Props) {
  const [active, setActive] = useState(0);
  const pi = slots[active];
  const tabs = slots.map((slot, index) => ({
    label: TAB_LABELS[index],
    shopName: slot.shopName.trim(),
    busy: slot.busy,
    status: slot.busy ? "制作中" : slot.product.status === "succeeded" ? "已完成" : "",
  }));

  return (
    <>
      <MultiStoreTabs tabs={tabs} active={active} onChange={setActive} />
      <ProductGeneratePanel
        storeLabel={TAB_LABELS[active]}
        shopName={pi.shopName}
        setShopName={pi.setShopName}
        shopNameMode={pi.shopNameMode}
        setShopNameMode={pi.setShopNameMode}
        productName={pi.productName}
        setProductName={pi.setProductName}
        productNameMode={pi.productNameMode}
        setProductNameMode={pi.setProductNameMode}
        platform={pi.platform}
        setPlatform={pi.setPlatform}
        themeColor={pi.themeColor}
        setThemeColor={pi.setThemeColor}
        brandStyle={pi.brandStyle}
        setBrandStyle={pi.setBrandStyle}
        images={pi.images}
        setImages={pi.setImages}
        onGenerate={pi.handleGenerate}
        busy={pi.busy}
        submitDisabled={globalBusy || pi.busy}
        elapsed={elapsed}
        product={pi.product}
      />
      <ProductResultPanel
        platform={pi.currentPlatform}
        shopName={pi.shopName}
        product={pi.product}
        onRetry={() => pi.retry()}
        onDownload={() => pi.handleDownload()}
      />
    </>
  );
}
