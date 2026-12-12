import { getImageEditSourceMaxCount, type ImageEditKind } from "../../lib/image-edit";
import { prepareEditedSource } from "../../lib/image-edit/canvas-image";
import { ensureUploadedImagesOnOss } from "../../lib/oss-assets";
import type { UploadedImage } from "../../types";
import { emptyItem } from "../../lib/workspace-session";
import { createImageEditBatchRunner } from "./batch-runner";
import type { Options } from "./types";
import type { useImageEditState } from "./useImageEditState";

type Context = ReturnType<typeof useImageEditState> & Options;

export function createImageEditBatchActions(context: Context) {
  const { generationLine, onToast, shopName, platform, currentPlatform, busy, entries, patchEntry, createBatchSetter } = context;
  const runBatchItem = createImageEditBatchRunner(context);
  async function generateBatch(kind: ImageEditKind) {
    const entry = entries[kind];
    if (busy) return;
    if (!platform || !currentPlatform || !entry.instruction.trim() || !entry.images.length) {
      onToast("请选择平台、上传原图并填写修改要求", "error");
      return;
    }
    const limit = getImageEditSourceMaxCount(kind, "batch");
    if (entry.images.length > limit) {
      onToast(`批量修改最多支持 ${limit} 张图片`, "error");
      return;
    }
    const snapshot = { shopName, platform, currentPlatform, generationLine, instruction: entry.instruction };
    patchEntry(kind, {
      batchSnapshot: undefined,
      batchEntries: entry.batchEntries.map((image) => ({ ...image, item: { ...emptyItem(kind), status: "queued" } })),
    });
    try {
      const prepare = (image: typeof entry.images[number]) => {
        const edit = entry.edits[image.id];
        return prepareEditedSource(image, edit?.frames[edit.index]);
      };
      const preparedImages: UploadedImage[] = [];
      for (const image of entry.images) preparedImages.push(await prepare(image));
      const preparedReferences = await Promise.all(entry.referenceImages.map(prepare));
      const images = await ensureUploadedImagesOnOss(preparedImages);
      const references = await ensureUploadedImagesOnOss(preparedReferences);
      patchEntry(kind, {
        images: entry.images.map((image, index) => preparedImages[index] === image ? images[index] : image),
        referenceImages: entry.referenceImages.map((image, index) => preparedReferences[index] === image ? references[index] : image),
        batchSnapshot: { ...snapshot, images, references },
      });
      for (const [index, image] of images.entries()) {
        await runBatchItem(kind, image, references, snapshot, index + 1, images.length);
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      patchEntry(kind, { batchEntries: entry.batchEntries.map((image) => ({ ...image, item: { ...emptyItem(kind), status: "failed", errorMessage: message } })) });
      onToast(`批量素材准备失败：${message}`, "error");
    }
  }

  async function retryBatchItem(kind: ImageEditKind, sourceImageId: string) {
    const entry = entries[kind];
    const snapshot = entry.batchSnapshot;
    if (busy || !snapshot) return;
    const index = snapshot.images.findIndex((image) => image.id === sourceImageId);
    if (index < 0 || !entry.images.some((image) => image.id === sourceImageId)) return;
    createBatchSetter(kind, sourceImageId)({ ...emptyItem(kind), status: "queued" });
    await runBatchItem(kind, snapshot.images[index], snapshot.references, snapshot, index + 1, snapshot.images.length);
  }

  return { generateBatch, retryBatchItem };
}
