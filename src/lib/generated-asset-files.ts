import { safeFileName } from "./utils";
import type { AssetKind, GenerationItem, PlatformSpec } from "../types";

type ThreePieceBatchKind = "avatar" | "storefront" | "poster";

interface AssetExportSpec {
  fileName: string;
  targetWidth?: number;
  targetHeight?: number;
  maxBytes?: number;
  saveOriginal?: boolean;
}

export interface BatchDownloadPlan {
  kind: ThreePieceBatchKind;
  rawBase64: string;
  outputPath: string;
  targetWidth?: number;
  targetHeight?: number;
  maxBytes?: number;
  saveOriginal?: boolean;
}

export function canBatchDownloadAssets(items: GenerationItem[]) {
  return items.length > 0 && items.every((item) => item.status === "succeeded" && Boolean(item.rawBase64));
}

export function getGeneratedAssetExportSpec(
  kind: AssetKind,
  shopName: string,
  currentPlatform: PlatformSpec,
  productName?: string
): AssetExportSpec {
  const stem = safeFileName(shopName);

  if (kind === "menu_design") return { fileName: `${stem}_菜单设计.jpg`, saveOriginal: true };

  if (kind === "product") {
    const target = currentPlatform.product.export;
    const productStem = productName?.trim() || stem;
    return {
      fileName: `${productStem}.jpg`,
      targetWidth: target.w,
      targetHeight: target.h,
      maxBytes: currentPlatform.product.maxBytes,
    };
  }

  if (kind === "poster") {
    return {
      fileName: `${stem}_${currentPlatform.id}_poster_original.png`,
      saveOriginal: true,
    };
  }

  if (kind === "p_signboard") {
    return {
      fileName: `${stem}_p_signboard_1792x1024.png`,
      targetWidth: 1792,
      targetHeight: 1024,
    };
  }

  if (kind === "detail_page") {
    return {
      fileName: `${stem}_detail_page_1024x1536.png`,
      targetWidth: 1024,
      targetHeight: 1536,
    };
  }

  const target = kind === "avatar" ? currentPlatform.avatar : currentPlatform.storefront;
  return {
    fileName: `${stem}_${currentPlatform.id}_${kind}_${target.w}x${target.h}.png`,
    targetWidth: target.w,
    targetHeight: target.h,
  };
}

export function buildBatchDownloadPlans(
  items: {
    avatar: GenerationItem;
    storefront: GenerationItem;
    poster: GenerationItem;
  },
  shopName: string,
  currentPlatform: PlatformSpec,
  directoryPath: string,
  kinds: readonly ThreePieceBatchKind[] = ["avatar", "storefront", "poster"]
): BatchDownloadPlan[] {
  const selected = new Set(kinds);
  const orderedKinds = (["avatar", "storefront", "poster"] as const).filter((kind) => selected.has(kind));
  const orderedItems = orderedKinds.map((kind) => ({ kind, item: items[kind] }));

  if (!canBatchDownloadAssets(orderedItems.map((entry) => entry.item))) {
    throw new Error("已选择的图片全部生成成功后才能批量下载");
  }

  return orderedItems.map(({ kind, item }) => {
    const spec = getGeneratedAssetExportSpec(kind, shopName, currentPlatform);
    return {
      kind,
      rawBase64: item.rawBase64!,
      outputPath: joinDirectoryAndFileName(directoryPath, spec.fileName),
      targetWidth: spec.targetWidth,
      targetHeight: spec.targetHeight,
      maxBytes: spec.maxBytes,
      saveOriginal: spec.saveOriginal,
    };
  });
}

export function joinDirectoryAndFileName(directoryPath: string, fileName: string) {
  if (directoryPath.endsWith("\\") || directoryPath.endsWith("/")) {
    return `${directoryPath}${fileName}`;
  }
  return `${directoryPath}\\${fileName}`;
}
