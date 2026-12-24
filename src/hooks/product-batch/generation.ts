import type { Dispatch, SetStateAction } from "react";
import type { GenerationItem, ShopNameMode } from "../../types";
import { buildProductBatchPromptConfig } from "../../lib/prompt-config";
import { buildProductBatchPrompt } from "../../lib/prompts";
import { resolveProductBatchReferenceImages, type ProductBatchReferences } from "../../lib/product-batch";
import { emptyItem, runOneGeneration, type RunOneResult } from "../../lib/workspace-session";
import type { Platform, PlatformSpec, GenerationLine, ThemeColor, BrandStyle, UploadedImage } from "../../types";
import type { ProductBatchProductNameMode, ProductBatchReferenceBowlMode, Options } from "./types";

const noopSetter: Dispatch<SetStateAction<GenerationItem>> = () => undefined;

export function createProductBatchRunner({ onToast, onRecordHistory, createProductSetter }: Pick<Options, "onToast" | "onRecordHistory"> & {
  createProductSetter: (id: string) => Dispatch<SetStateAction<GenerationItem>>;
}) {
  async function runBatchItem(
    sourceImage: UploadedImage,
    references: ProductBatchReferences,
    snapshot: {
      shopName: string;
      shopNameMode: ShopNameMode;
      platform: Platform;
      currentPlatform: PlatformSpec;
      generationLine: GenerationLine;
      themeColor: ThemeColor | "";
      brandStyle: BrandStyle | "";
      productNameMode: ProductBatchProductNameMode;
      referenceBowlMode: ProductBatchReferenceBowlMode;
    }
  ): Promise<RunOneResult | null> {
    const resolvedProductName = sourceImage.productName.trim() || "未命名产品";
    const includeShopName = snapshot.shopNameMode === "with";
    const includeProductName = snapshot.productNameMode === "with";
    const productNameForGeneration = includeProductName ? resolvedProductName : "";
    const { referenceImages, productSet } = resolveProductBatchReferenceImages(references, sourceImage.id);

    const appearance = {
      themeColor: snapshot.themeColor || undefined,
      brandStyle: snapshot.brandStyle || undefined,
    };

    const result = await runOneGeneration({
      kind: "product",
      sourceImages: [sourceImage],
      referenceImages,
      promptOverride: buildProductBatchPrompt(
        snapshot.shopName,
        resolvedProductName,
        snapshot.platform,
        appearance,
        { includeShopName, includeProductName, productSet, matchReferenceBowl: snapshot.referenceBowlMode === "match" }
      ),
      // 云端单品模板限定两张参考图，多产品时发送上面的完整提示词。
      promptConfig: productSet ? undefined : buildProductBatchPromptConfig({
        shopName: snapshot.shopName,
        productName: resolvedProductName,
        platform: snapshot.platform,
        appearance,
        includeShopName,
        includeProductName,
        matchReferenceBowl: snapshot.referenceBowlMode === "match",
      }),
      setters: {
        avatar: noopSetter,
        storefront: noopSetter,
        poster: noopSetter,
        product: createProductSetter(sourceImage.id),
      },
      shopName: snapshot.shopName,
      productName: productNameForGeneration,
      historyProductName: resolvedProductName,
      platform: snapshot.platform,
      currentPlatform: snapshot.currentPlatform,
      avatar: emptyItem("avatar"),
      storefront: emptyItem("storefront"),
      avatarMode: "image",
      avatarCategory: "",
      generationLine: snapshot.generationLine,
      onToast,
    });

    if (!result) return null;

    onRecordHistory(
      "product",
      {
        kind: "product",
        rawBase64: result.rawBase64,
        rawDataUrl: result.rawDataUrl,
        remoteUrl: result.remoteUrl,
        generationLine: result.generationLine,
        status: "succeeded",
        elapsedMs: result.elapsedMs,
        attempt: result.attempt,
        historyRecorded: result.historyRecorded,
        historyError: result.historyError,
        productName: result.productName,
      },
      snapshot.shopName,
      snapshot.platform
    );

    return result;
  }

  return runBatchItem;
}
