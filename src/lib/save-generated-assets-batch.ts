import { buildBatchDownloadPlans, joinDirectoryAndFileName } from "./generated-asset-files";
import { pickDirectoryPath, resizeAndSaveImage, saveBase64Image } from "./tauri";
import type { GenerationItem, PlatformSpec } from "../types";

type ThreePieceBatchKind = "avatar" | "storefront" | "poster";

export async function saveGeneratedAssetsBatch(
  items: {
    avatar: GenerationItem;
    storefront: GenerationItem;
    poster: GenerationItem;
  },
  shopName: string,
  currentPlatform: PlatformSpec,
  kinds?: readonly ThreePieceBatchKind[],
  /** 额外一起保存的文件（三件套排版展示图），原样写入同一文件夹 */
  extraFile?: { fileName: string; createBase64: () => Promise<string> }
): Promise<string[] | null> {
  const directoryPath = await pickDirectoryPath("选择批量下载文件夹");
  if (!directoryPath) return null;

  const plans = buildBatchDownloadPlans(items, shopName, currentPlatform, directoryPath, kinds);
  const savedPaths: string[] = [];

  for (const plan of plans) {
    const saved = plan.saveOriginal
      ? await saveBase64Image({
          base64_data: plan.rawBase64,
          output_path: plan.outputPath,
        })
      : await resizeAndSaveImage({
          base64_data: plan.rawBase64,
          target_width: requireTargetSize(plan.targetWidth, "宽度"),
          target_height: requireTargetSize(plan.targetHeight, "高度"),
          output_path: plan.outputPath,
          max_bytes: plan.maxBytes,
        });
    savedPaths.push(saved);
  }

  if (extraFile) {
    savedPaths.push(await saveBase64Image({
      base64_data: await extraFile.createBase64(),
      output_path: joinDirectoryAndFileName(directoryPath, extraFile.fileName),
    }));
  }

  return savedPaths;
}

function requireTargetSize(value: number | undefined, label: string) {
  if (!value) throw new Error(`导出尺寸缺少${label}`);
  return value;
}
