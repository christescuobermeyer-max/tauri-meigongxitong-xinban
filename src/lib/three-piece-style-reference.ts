import { buildActiveAvatarPrompt } from "./avatar-generation";
import { resolveReferenceImages } from "./generation-flow";
import { buildGenerationPromptConfig } from "./prompt-config";
import { buildAllProductsClause, buildPosterPrompt, buildStorefrontPrompt } from "./prompts";
import type { AppearanceOptions, AvatarReferenceMode, Platform, RemotePromptConfig, UploadedImage } from "../types";
import type { ThreePieceAssetKind } from "./three-piece-selection";

/**
 * 三件套「参考设计风格图」（用户 2026-12-09 要求，做法同批量产品图）：
 * 单产品沿用云端模板。多产品按实际参考图数量构造完整提示词。
 * 网关 src-tauri/src/prompt_templates/context.rs 的 styleReferenceClause 必须与这里逐字一致。
 */
export const THREE_PIECE_STYLE_REFERENCE_CLAUSE =
  "本次请求的第1张参考图是参考设计风格图，第2张参考图才是产品图；下文所说的“上传的产品图”都只指第2张产品图，不包括第1张。最终画面的整体设计风格必须以第1张参考设计风格图为准：沿用它的配色方向、背景氛围、字体设计风格、装饰元素、光影质感和版式结构，让人一眼能看出和第1张图是同一套设计风格；下文关于摄影风格和构图的描述只作补充，与第1张图冲突时以第1张图为准。第1张图只学设计风格，不能照搬其中的食物、店铺名、LOGO、文案和水印：画面中的食物必须来自第2张产品图，文字只写本店店铺名和围绕本店自拟的文案。画布比例按下文要求，不要沿用第1张图的比例。";

interface StyleRequestOptions {
  kind: ThreePieceAssetKind;
  productCount?: number;
  hasStyleReference?: boolean;
  shopName: string;
  platform: Platform;
  avatarMode: AvatarReferenceMode;
  avatarCategory: string;
  appearance: AppearanceOptions;
}

/** 风格图 + 原本会传的产品图；没传风格图或风格图未上传成功时返回 null，走原来的流程。 */
export function resolveThreePieceStyleReferenceImages(
  kind: ThreePieceAssetKind,
  styleImages: UploadedImage[],
  sourceImages: UploadedImage[],
  avatarMode: AvatarReferenceMode
): string[] | null {
  const style = styleImages[0];
  const styleReference = style?.productOssUrl || style?.productBase64 || style?.base64;
  if (!styleReference) return null;
  return [styleReference, ...resolveReferenceImages(kind, sourceImages, undefined, avatarMode)];
}

export function buildThreePieceStylePrompt(options: StyleRequestOptions): string {
  const { kind, shopName, avatarMode, avatarCategory, appearance } = options;
  const base =
    kind === "avatar"
      ? buildActiveAvatarPrompt({ shopName, mode: avatarMode, category: avatarCategory, appearance })
      : kind === "storefront"
        ? buildStorefrontPrompt(shopName, avatarCategory, appearance)
        : buildPosterPrompt(shopName, avatarCategory, appearance);
  if (options.productCount && options.productCount > 1) {
    const sources = options.hasStyleReference
      ? "第1张参考图只提供设计风格，沿用其配色、字体、装饰、光影和版式，不复制其中的食物、店名、文案、标志或水印。第2张起均为产品图。"
      : "所有参考图均为产品图。";
    return sources + buildAllProductsClause(options.productCount) + base;
  }
  return THREE_PIECE_STYLE_REFERENCE_CLAUSE + base;
}

export function buildThreePieceStylePromptConfig(options: StyleRequestOptions): RemotePromptConfig | undefined {
  if (options.productCount && options.productCount > 1) return undefined;
  const config = buildGenerationPromptConfig(options);
  if (!config) return undefined;
  return { ...config, variables: { ...config.variables, styleReference: true } };
}
