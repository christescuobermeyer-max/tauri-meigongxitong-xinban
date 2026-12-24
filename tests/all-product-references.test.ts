import { deepEqual, equal, ok } from "node:assert/strict";
import { resolveReferenceImages } from "../src/lib/generation-flow";
import { buildProductBatchPrompt } from "../src/lib/prompts";
import { resolveProductBatchReferenceImages } from "../src/lib/product-batch";
import type { UploadedImage } from "../src/types";

const images = Array.from({ length: 20 }, (_, i) =>
  ({ id: String(i), productOssUrl: "product-" + i }) as UploadedImage
);
const five = images.slice(0, 5);
for (const kind of ["avatar", "storefront", "poster"] as const) {
  deepEqual(resolveReferenceImages(kind, five), five.map((image) => image.productOssUrl));
}
for (const kind of ["product", "detail_page"] as const) {
  deepEqual(resolveReferenceImages(kind, five), ["product-0"]);
}

// 全店图的 20 款产品必须独立生成，重试任意一款时也只能带上它自己的产品图。
const style = { productOssUrl: "style" } as UploadedImage;
for (const image of [...images, images[12]]) {
  const references = resolveProductBatchReferenceImages([style], image);
  deepEqual(references, ["style", image.productOssUrl]);
  deepEqual(resolveReferenceImages("product", images, references), references);
}
for (const includeShopName of [true, false]) {
  for (const includeProductName of [true, false]) {
    const prompt = buildProductBatchPrompt("测试店铺", "测试菜品", "meituan", {}, {
      includeShopName, includeProductName, matchReferenceBowl: true,
    });
    ok(prompt.includes("每次只从产品图列表中取当前正在生成的这一张产品图"));
    ok(!prompt.includes("每款都要清晰可辨"));
    equal(prompt.includes("测试店铺"), includeShopName);
    equal(prompt.includes("测试菜品"), includeProductName);
  }
}
