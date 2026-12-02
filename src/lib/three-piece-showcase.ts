// 三件套排版展示图：把已生成的头像 / 店招 / 海报原图拼进固定版式（不调用 AI）。
// 版式照用户 2026-12-02 选定的「套餐组合-焦糖秋味」浅米色展示图：店名、平台、尺寸会变，其余文字固定。
import type { PlatformSpec } from "../types";
import { safeFileName } from "./utils";
import { THREE_PIECE_ORDER, type ThreePieceAssetKind } from "./three-piece-selection";

export const SHOWCASE_FONTS = { serif: "CSGH Showcase Serif", sans: "CSGH Showcase Sans" } as const;

const SERIF = `"${SHOWCASE_FONTS.serif}", "Songti SC", "STSong", "SimSun", serif`;
const SANS = `"${SHOWCASE_FONTS.sans}", "Microsoft YaHei", "PingFang SC", sans-serif`;
const TIMES = `"Times New Roman", Times, serif`;

const W = 2160;
const MARGIN = 90;
const GAP = 50;
const CONTENT_W = W - 2 * MARGIN;
const TOP = 340;
const ROW_GAP = 110;
const FOOTER_H = 230;
const SINGLE_ROW_MAX_H = 1000;
/** 下载用 2 倍分辨率（4320 宽）出高清原图；弹窗预览用 1 倍。 */
export const SHOWCASE_DOWNLOAD_SCALE = 2;

const BG_TOP = "rgb(246, 238, 224)";
const BG_BOTTOM = "rgb(228, 214, 190)";
const INK = "rgb(70, 40, 28)";
const SUB = "rgb(140, 115, 90)";
const RED = "rgb(176, 40, 30)";
const DESIGN = "rgb(200, 180, 150)";

export const SHOWCASE_KIND_LABEL: Record<ThreePieceAssetKind, string> = {
  avatar: "店铺头像",
  storefront: "店招",
  poster: "海报",
};

export interface ShowcaseImageSize {
  width: number;
  height: number;
}

export interface ShowcaseBox {
  kind: ThreePieceAssetKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ShowcaseLayout {
  width: number;
  height: number;
  boxes: ShowcaseBox[];
}

export type ShowcaseImages = Partial<Record<ThreePieceAssetKind, CanvasImageSource & ShowcaseImageSize>>;

/** 第一排头像 + 店招等高并排，第二排整张海报；只生成了部分图时只排有的。 */
export function layoutThreePieceShowcase(
  sizes: Partial<Record<ThreePieceAssetKind, ShowcaseImageSize>>
): ShowcaseLayout {
  const boxes: ShowcaseBox[] = [];
  let y = TOP;
  const { avatar, storefront, poster } = sizes;

  if (avatar && storefront) {
    const ratio = storefront.width / storefront.height;
    const h = Math.round((CONTENT_W - GAP) / (1 + ratio));
    boxes.push({ kind: "avatar", x: MARGIN, y, w: h, h });
    boxes.push({ kind: "storefront", x: MARGIN + h + GAP, y, w: CONTENT_W - h - GAP, h });
    y += h + ROW_GAP;
  } else if (avatar || storefront) {
    const kind: ThreePieceAssetKind = avatar ? "avatar" : "storefront";
    const size = (avatar ?? storefront)!;
    const ratio = size.width / size.height;
    const w = Math.min(CONTENT_W, Math.round(SINGLE_ROW_MAX_H * ratio));
    const h = Math.round(w / ratio);
    boxes.push({ kind, x: Math.round((W - w) / 2), y, w, h });
    y += h + ROW_GAP;
  }

  if (poster) {
    const h = Math.round(CONTENT_W / (poster.width / poster.height));
    boxes.push({ kind: "poster", x: MARGIN, y, w: CONTENT_W, h });
    y += h + ROW_GAP;
  }

  return { width: W, height: y + FOOTER_H, boxes };
}

export function showcasePlatformShortLabel(platform: PlatformSpec) {
  return platform.label;
}

export function showcasePlatformLongLabel(platform: PlatformSpec) {
  return platform.id === "meituan" ? "美团外卖" : platform.label;
}

export function showcaseRatioLabel(width: number, height: number) {
  const ratio = width / height;
  if (Math.abs(ratio - 1) < 0.02) return "1:1";
  if (Math.abs(ratio - 16 / 9) < 0.03) return "16:9";
  if (Math.abs(ratio - 21 / 9) < 0.03) return "21:9";
  if (Math.abs(ratio - Math.round(ratio)) < 0.02) return `${Math.round(ratio)}:1`;
  return `${ratio.toFixed(1)}:1`;
}

export function showcaseExportSize(kind: ThreePieceAssetKind, platform: PlatformSpec) {
  if (kind === "avatar") return platform.avatar;
  if (kind === "storefront") return platform.storefront;
  return platform.poster.export;
}

/** 图片下方说明的后半段，例如「美团 1:1 · 800×800」。 */
export function showcaseCaptionSpec(kind: ThreePieceAssetKind, platform: PlatformSpec) {
  const { w, h } = showcaseExportSize(kind, platform);
  return `${showcasePlatformShortLabel(platform)} ${showcaseRatioLabel(w, h)} · ${w}×${h}`;
}

export function showcaseTitle(shopName: string) {
  const name = shopName.trim();
  return name ? `${name} · 三件套设计` : "店铺三件套设计";
}

export function showcaseFileName(shopName: string, platform: PlatformSpec) {
  return `${safeFileName(shopName)}_${platform.id}_三件套排版展示.jpg`;
}

export function renderThreePieceShowcase(
  canvas: HTMLCanvasElement,
  input: { shopName: string; platform: PlatformSpec; images: ShowcaseImages; scale?: number }
) {
  const { shopName, platform, images, scale = 1 } = input;
  const sizes: Partial<Record<ThreePieceAssetKind, ShowcaseImageSize>> = {};
  for (const kind of THREE_PIECE_ORDER) {
    const image = images[kind];
    if (image) sizes[kind] = { width: image.width, height: image.height };
  }
  const layout = layoutThreePieceShowcase(sizes);
  const H = layout.height;
  canvas.width = Math.round(layout.width * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建画布");
  ctx.scale(scale, scale);

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, BG_TOP);
  bg.addColorStop(1, BG_BOTTOM);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";

  // 标题「店名 · 三件套设计」，店名太长自动缩小字号
  const title = showcaseTitle(shopName);
  let size = 92;
  ctx.font = `${size}px ${SERIF}`;
  while (size > 56 && ctx.measureText(title).width > 1280) {
    size -= 2;
    ctx.font = `${size}px ${SERIF}`;
  }
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.fillText(title, MARGIN, 110 + (92 - size) * 0.7 + 1.16 * size);
  ctx.font = `34px ${TIMES}`;
  ctx.fillStyle = SUB;
  ctx.fillText("SHOP DESIGN  ·  AVATAR / SIGNBOARD / POSTER", MARGIN, 256);

  ctx.textAlign = "right";
  ctx.font = `40px ${SERIF}`;
  ctx.fillStyle = INK;
  ctx.fillText(`${showcasePlatformLongLabel(platform)} · 店铺三件套`, W - MARGIN, 186);
  ctx.fillStyle = RED;
  ctx.fillRect(W - MARGIN - 640, 213, 640, 4);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  for (const box of layout.boxes) {
    const image = images[box.kind];
    if (!image) continue;
    ctx.save();
    ctx.shadowColor = "rgba(8, 4, 2, 0.35)";
    // 阴影参数不随画布缩放变化，要手动乘倍数
    ctx.shadowBlur = 32 * scale;
    ctx.shadowOffsetX = 6 * scale;
    ctx.shadowOffsetY = 14 * scale;
    ctx.fillStyle = BG_TOP;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.restore();
    ctx.drawImage(image, box.x, box.y, box.w, box.h);
    drawCaption(ctx, box.x + box.w / 2, box.y + box.h + 65, SHOWCASE_KIND_LABEL[box.kind], showcaseCaptionSpec(box.kind, platform));
  }

  ctx.textAlign = "left";
  ctx.font = `46px ${SERIF}`;
  ctx.fillStyle = INK;
  ctx.fillText(`${showcasePlatformShortLabel(platform)} 外卖店铺三件套`, MARGIN, H - 97);
  ctx.font = `28px ${TIMES}`;
  ctx.fillStyle = SUB;
  ctx.fillText("DECORATION AND DESIGN OF CATERING PLATFORMS", MARGIN, H - 60);
  ctx.textAlign = "right";
  ctx.font = `120px ${TIMES}`;
  ctx.fillStyle = DESIGN;
  ctx.fillText("DESIGN", W - MARGIN, H - 52);
}

function drawCaption(ctx: CanvasRenderingContext2D, centerX: number, baseline: number, name: string, spec: string) {
  const separator = "  ·  ";
  ctx.font = `34px ${SANS}`;
  ctx.textAlign = "left";
  const parts: [string, string][] = [[name, INK], [separator, RED], [spec, SUB]];
  let x = centerX - parts.reduce((sum, [text]) => sum + ctx.measureText(text).width, 0) / 2;
  for (const [text, color] of parts) {
    ctx.fillStyle = color;
    ctx.fillText(text, x, baseline);
    x += ctx.measureText(text).width;
  }
}
