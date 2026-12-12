import { lazy, Suspense, useState } from "react";
import { IMAGE_EDIT_KINDS } from "../../lib/image-edit";
import type { GenerationWorkspace } from "../../hooks/useGenerationWorkspace";
import ImageEditPage from "../ImageEditPage";
import MultiStoreTabs from "./MultiStoreTabs";

interface Props {
  slots: GenerationWorkspace["imageEditSlots"];
  globalBusy?: boolean;
}

const ImageEditCanvasPage = lazy(() => import("../image-edit-canvas/ImageEditCanvasPage"));

const TAB_LABELS = ["店铺1", "店铺2", "店铺3", "店铺4", "店铺5", "店铺6", "店铺7", "店铺8", "店铺9", "店铺10"];

export default function ImageEditWorkspacePage({ slots, globalBusy = false }: Props) {
  const [active, setActive] = useState(0);
  const [legacy, setLegacy] = useState(false);
  const ie = slots[active];
  const tabs = slots.map((slot, index) => ({
    label: TAB_LABELS[index],
    shopName: slot.shopName.trim(),
    busy: slot.busy,
    status: slot.busy
      ? "制作中"
      : IMAGE_EDIT_KINDS.some(
          (kind) =>
            slot.entries[kind].item.status === "succeeded" ||
            slot.entries[kind].batchEntries.some((entry) => entry.item.status === "succeeded")
        )
        ? "已完成"
        : "",
  }));

  return (
    <>
      <MultiStoreTabs tabs={tabs} active={active} onChange={setActive} />
      <div className="iec-view-switch"><button className="btn btn--ghost" type="button" onClick={() => setLegacy(!legacy)}>
        {legacy ? "切回画布" : "切回表单"}
      </button></div>
      {legacy ? <ImageEditPage
        key={active}
        activeKind={ie.activeKind}
        setActiveKind={ie.setActiveKind}
        shopName={ie.shopName}
        setShopName={ie.setShopName}
        platform={ie.platform}
        setPlatform={ie.setPlatform}
        currentPlatform={ie.currentPlatform}
        mode={ie.mode}
        setMode={ie.setMode}
        entries={ie.entries}
        busy={ie.busy || ie.importing}
        submitDisabled={globalBusy || ie.busy || ie.importing}
        setImages={ie.setImages}
        setReferenceImages={ie.setReferenceImages}
        setInstruction={ie.setInstruction}
        onGenerate={ie.generate}
        onDownload={ie.download}
        onRetryBatchItem={ie.retryBatchItem}
        onDownloadBatchItem={ie.downloadBatchItem}
        onBatchDownload={ie.downloadBatchAll}
      /> : <Suspense fallback={<div className="iec-loading" role="status">正在载入画布…</div>}>
        <ImageEditCanvasPage key={active} workspace={ie} globalBusy={globalBusy} />
      </Suspense>}
    </>
  );
}
