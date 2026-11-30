import { useState } from "react";
import type { GenerationWorkspace } from "../../hooks/useGenerationWorkspace";
import ProductTablePage from "../ProductTablePage";
import MultiStoreTabs from "./MultiStoreTabs";

interface Props {
  slots: GenerationWorkspace["productTableSlots"];
  elapsed: number;
  globalBusy?: boolean;
}

const TAB_LABELS = ["店铺1", "店铺2", "店铺3", "店铺4", "店铺5", "店铺6", "店铺7", "店铺8", "店铺9", "店铺10"];

export default function ProductTableWorkspacePage({ slots, elapsed, globalBusy = false }: Props) {
  const [active, setActive] = useState(0);
  const slot = slots[active];
  const tabs = slots.map((item, index) => ({
    label: TAB_LABELS[index],
    shopName: item.shopName.trim(),
    busy: item.busy,
    status: item.busy
      ? `制作中 ${item.completedCount}/${item.entries.length}`
      : item.entries.length > 0 && item.completedCount === item.entries.length ? "已完成" : "",
  }));

  return (
    <>
      <MultiStoreTabs tabs={tabs} active={active} onChange={setActive} />
      <ProductTablePage slot={slot} elapsed={elapsed} submitDisabled={globalBusy || slot.busy} />
    </>
  );
}
