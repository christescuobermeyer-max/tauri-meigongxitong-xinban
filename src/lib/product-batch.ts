import type { GenerationItem, GenerationStatus, UploadedImage } from "../types";

export const PRODUCT_BATCH_MAX_IMAGES = 20;

export interface ProductBatchEntry {
  sourceImageId: string;
  sourceName: string;
  productName: string;
  previewUrl: string;
  item: GenerationItem;
}

export type GenerationItemUpdate =
  | GenerationItem
  | ((previous: GenerationItem) => GenerationItem);

export function buildProductBatchEntries(
  images: UploadedImage[],
  status: GenerationStatus = "idle"
): ProductBatchEntry[] {
  return images.map((image, index) => ({
    sourceImageId: image.id,
    sourceName: image.name,
    productName: resolveProductBatchName(image, index),
    previewUrl: image.dataUrl,
    item: {
      kind: "product",
      rawBase64: null,
      rawDataUrl: null,
      status,
    },
  }));
}

export function syncProductBatchEntries(
  images: UploadedImage[],
  previousEntries: ProductBatchEntry[]
): ProductBatchEntry[] {
  return images.map((image, index) => {
    const previous = previousEntries.find((entry) => entry.sourceImageId === image.id);
    return {
      sourceImageId: image.id,
      sourceName: image.name,
      productName: resolveProductBatchName(image, index),
      previewUrl: image.dataUrl,
      item: previous?.item ?? {
        kind: "product",
        rawBase64: null,
        rawDataUrl: null,
        status: "idle",
      },
    };
  });
}

export function applyProductBatchEntryUpdate(
  entries: ProductBatchEntry[],
  sourceImageId: string,
  update: GenerationItemUpdate
) {
  return entries.map((entry) => {
    if (entry.sourceImageId !== sourceImageId) return entry;
    const nextItem = typeof update === "function" ? update(entry.item) : update;
    return {
      ...entry,
      item: nextItem,
    };
  });
}

export function hasBusyProductBatchEntries(entries: ProductBatchEntry[]) {
  return entries.some((entry) => entry.item.status === "queued" || entry.item.status === "running");
}

export function getProductBatchCompletedCount(entries: ProductBatchEntry[]) {
  return entries.filter((entry) => entry.item.status === "succeeded").length;
}

// 一次请求最多 7 张参考图，预留第 1 张给设计风格图。20 款产品每组最多 4 款。
export function groupProductImages(images: UploadedImage[]) {
  const size = Math.max(1, Math.ceil(images.length / 6));
  const groups: UploadedImage[][] = [];
  for (let start = 0; start < images.length; start += size) {
    groups.push(images.slice(start, start + size));
  }
  return groups;
}

export interface ProductBatchReferences {
  style: string;
  groups: { ids: string[]; url: string }[];
}

export function resolveProductBatchReferenceImages(
  { style, groups }: ProductBatchReferences,
  sourceId: string
) {
  const main = groups.find((group) => group.ids.includes(sourceId));
  if (!main) throw new Error("未找到当前产品的参考图");
  const ordered = [main, ...groups.filter((group) => group !== main)];
  return {
    referenceImages: [style, ...ordered.map((group) => group.url)],
    productSet: ordered.length > 1
      ? { sizes: ordered.map((group) => group.ids.length), focusIndex: main.ids.indexOf(sourceId) }
      : undefined,
  };
}

function resolveProductBatchName(image: UploadedImage, index: number) {
  return image.productName.trim() || `产品${index + 1}`;
}
