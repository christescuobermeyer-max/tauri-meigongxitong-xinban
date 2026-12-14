import type { AssetKind, GenerationLine, PlatformSpec } from "../types";

const WIDE_STOREFRONT_SIZE = "16:9";
const IMAGE_GENERATION_STOREFRONT_SIZE = "1536x1024";
const LINE3_STOREFRONT_SIZE = "3:2";
const DETAIL_PAGE_GENERATION_SIZE = "1024x1536";
const YUNWU_POSTER_SIZE = "21:9";
const MANXIAOBAI_WIDE_SIZE = "2384x1024";
const NOVAEWORLD_POSTER_SIZE = "1792x768";

export function resolveStorefrontGenerationSize(line: GenerationLine = "line5") {
  return line === "line3" ? LINE3_STOREFRONT_SIZE : WIDE_STOREFRONT_SIZE;
}

export function resolvePSignboardGenerationSize(line: GenerationLine = "line5") {
  if (line === "line5") return "auto";
  if (line === "line2") return "16:9";
  if (line === "line4" || line === "line6") return MANXIAOBAI_WIDE_SIZE;
  return IMAGE_GENERATION_STOREFRONT_SIZE;
}

export function resolveGenerationSize(
  kind: AssetKind,
  currentPlatform: PlatformSpec,
  line: GenerationLine = "line5"
) {
  if (line === "line5") return resolveApimartGenerationSize(kind, currentPlatform);
  if (kind === "avatar") return "1024x1024";
  if (kind === "storefront" || kind === "p_signboard") {
    return resolveStorefrontGenerationSize(line);
  }
  if (kind === "poster") {
    if (line === "line2") return YUNWU_POSTER_SIZE;
    if (line === "line4" || line === "line6") return MANXIAOBAI_WIDE_SIZE;
    if (line === "line7" || line === "line8" || line === "line9" || line === "line10" || line === "line11" || line === "line12") return NOVAEWORLD_POSTER_SIZE;
    return currentPlatform.poster.sourceLabel;
  }
  if (kind === "detail_page") return DETAIL_PAGE_GENERATION_SIZE;
  if (kind === "picture_wall") return "1024x1536";
  if (kind === "product") return formatSize(currentPlatform.product.source);
  return IMAGE_GENERATION_STOREFRONT_SIZE;
}

function resolveApimartGenerationSize(kind: AssetKind, currentPlatform: PlatformSpec) {
  if (kind === "avatar") return "1:1";
  if (kind === "storefront") return "16:9";
  if (kind === "poster") return "21:9";
  if (kind === "p_signboard") return "auto";
  if (kind === "product") return currentPlatform.id === "taobao" ? "1:1" : "4:3";
  if (kind === "detail_page") return DETAIL_PAGE_GENERATION_SIZE;
  if (kind === "picture_wall") return "3:4";
  return IMAGE_GENERATION_STOREFRONT_SIZE;
}

function formatSize(size: { w: number; h: number }) {
  return `${size.w}x${size.h}`;
}
