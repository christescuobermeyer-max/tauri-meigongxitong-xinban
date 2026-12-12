import type { ImageEditKind } from "../../lib/image-edit";
import { downloadImageEditBatchItem, downloadImageEditBatchItems } from "../../lib/image-edit-batch-download";
import { getPlatform } from "../../lib/platforms";
import { saveGeneratedAsset } from "../../lib/save-generated-asset";
import type { Options } from "./types";
import type { useImageEditState } from "./useImageEditState";
import { resolveImageEditProductName } from "./utils";

type Context = ReturnType<typeof useImageEditState> & Options;
export function createImageEditDownloadActions(context: Context) {
  const { onToast, shopName, currentPlatform, entries } = context;
  async function download(kind: ImageEditKind) {
    const entry = entries[kind];
    const item = entry.lastSuccess ?? entry.item;
    const exportPlatform = item.editExport ? getPlatform(item.editExport.platform) : currentPlatform;
    if (!exportPlatform) return;
    try {
      const productName = kind === "product" ? item.productName ?? resolveImageEditProductName(entry.images) : undefined;
      const saved = await saveGeneratedAsset(kind, item, (item.editExport?.shopName ?? shopName) || "修改图片", exportPlatform, productName);
      if (saved) onToast(`已保存至：${saved}`, "success");
    } catch (error: unknown) {
      onToast(`保存失败：${error instanceof Error ? error.message : String(error)}`, "error");
    }
  }

  async function downloadBatchItem(kind: ImageEditKind, sourceImageId: string) {
    if (!currentPlatform) return;
    await downloadImageEditBatchItem({ kind, entries: entries[kind].batchEntries, sourceImageId, shopName, currentPlatform, onToast });
  }

  async function downloadBatchAll(kind: ImageEditKind) {
    if (!currentPlatform) return;
    await downloadImageEditBatchItems({ kind, entries: entries[kind].batchEntries, shopName, currentPlatform, onToast });
  }

  return { download, downloadBatchItem, downloadBatchAll };
}
