import serifUrl from "../assets/fonts/showcase-serif.woff2?url";
import sansUrl from "../assets/fonts/showcase-sans.woff2?url";
import type { GenerationItem, PlatformSpec } from "../types";
import { imageBase64ToDataUrl } from "./oss-image-download";
import { pickSavePath, saveBase64Image } from "./tauri";
import { THREE_PIECE_ORDER, type ThreePieceAssetKind } from "./three-piece-selection";
import {
  SHOWCASE_DOWNLOAD_SCALE,
  SHOWCASE_FONTS,
  renderThreePieceShowcase,
  showcaseFileName,
  type ShowcaseImages,
} from "./three-piece-showcase";
import { replaceFileExtension } from "./utils";

export type ShowcaseSources = Partial<Record<ThreePieceAssetKind, string>>;

// OFL 思源宋体 Heavy（GB2312 常用字子集）/ 思源黑体 Bold（仅图下说明用字），各电脑排出来一致。
let fontsReady: Promise<void> | null = null;

function loadShowcaseFonts(): Promise<void> {
  fontsReady ??= Promise.all([
    [SHOWCASE_FONTS.serif, serifUrl],
    [SHOWCASE_FONTS.sans, sansUrl],
  ].map(async ([family, url]) => {
    const face = new FontFace(family, `url(${url})`);
    await face.load();
    document.fonts.add(face);
  })).then(() => undefined, () => undefined);
  return fontsReady;
}

/** 只用内存里的原图（data URL），避免远程图片污染画布导致无法导出。 */
export function getShowcaseSources(items: Record<ThreePieceAssetKind, GenerationItem>): ShowcaseSources {
  const sources: ShowcaseSources = {};
  for (const kind of THREE_PIECE_ORDER) {
    const item = items[kind];
    if (item.status !== "succeeded") continue;
    if (item.rawBase64) sources[kind] = imageBase64ToDataUrl(item.rawBase64);
    else if (item.rawDataUrl?.startsWith("data:")) sources[kind] = item.rawDataUrl;
  }
  return sources;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("图片加载失败"));
    image.src = src;
  });
}

/** 返回 JPEG data URL；scale=1 用于弹窗预览，下载用 SHOWCASE_DOWNLOAD_SCALE 出高清原图。 */
export async function buildThreePieceShowcase(
  shopName: string,
  platform: PlatformSpec,
  sources: ShowcaseSources,
  scale = 1
): Promise<string> {
  await loadShowcaseFonts();
  const images: ShowcaseImages = {};
  await Promise.all(THREE_PIECE_ORDER.map(async (kind) => {
    const src = sources[kind];
    if (src) images[kind] = await loadImage(src);
  }));
  const canvas = document.createElement("canvas");
  renderThreePieceShowcase(canvas, { shopName, platform, images, scale });
  return canvas.toDataURL("image/jpeg", 0.92);
}

/** 批量下载时附带的第 4 张：高清排版展示图。没有可用原图时返回 undefined。 */
export function getShowcaseBatchFile(
  items: Record<ThreePieceAssetKind, GenerationItem>,
  shopName: string,
  platform: PlatformSpec
) {
  const sources = getShowcaseSources(items);
  if (Object.keys(sources).length === 0) return undefined;
  return {
    fileName: showcaseFileName(shopName, platform),
    createBase64: () => buildThreePieceShowcase(shopName, platform, sources, SHOWCASE_DOWNLOAD_SCALE),
  };
}

export async function saveThreePieceShowcase(
  items: Record<ThreePieceAssetKind, GenerationItem>,
  shopName: string,
  platform: PlatformSpec
): Promise<string | null> {
  const file = getShowcaseBatchFile(items, shopName, platform);
  if (!file) throw new Error("还没有生成成功的图片");
  const selectedPath = await pickSavePath(file.fileName, [
    { name: "JPEG 图像", extensions: ["jpg", "jpeg"] },
  ]);
  if (!selectedPath) return null;
  return await saveBase64Image({
    base64_data: await file.createBase64(),
    output_path: replaceFileExtension(selectedPath, "jpg"),
  });
}
