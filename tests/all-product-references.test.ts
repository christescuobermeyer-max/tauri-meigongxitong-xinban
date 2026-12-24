import { deepEqual, equal, ok } from "node:assert/strict";
import { resolveReferenceImages } from "../src/lib/generation-flow";
import { buildProductBatchPrompt } from "../src/lib/prompts";
import { resolveProductBatchReferenceImages, groupProductImages } from "../src/lib/product-batch";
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

for (let count = 1; count <= 20; count++) {
  const products = images.slice(0, count);
  const groups = groupProductImages(products).map((items, index) => ({
    ids: items.map((item) => item.id),
    url: "sheet-" + index,
  }));
  ok(groups.length <= 6);
  ok(groups.every((group) => group.ids.length <= (count > 6 ? 4 : 1)));
  deepEqual(groups.flatMap((group) => group.ids), products.map((item) => item.id));
  for (const product of products) {
    const { referenceImages, productSet } = resolveProductBatchReferenceImages(
      { style: "style", groups }, product.id
    );
    equal(referenceImages[0], "style");
    deepEqual(referenceImages.slice(1).sort(), groups.map((group) => group.url).sort());
    const main = groups.find((group) => group.url === referenceImages[1])!;
    if (count === 1) {
      equal(productSet, undefined);
      continue;
    }
    ok(productSet);
    equal(main.ids[productSet.focusIndex], product.id);
    deepEqual(productSet.sizes, referenceImages.slice(1).map((url) => groups.find((g) => g.url === url)!.ids.length));
    const prompt = buildProductBatchPrompt("测试店铺", "测试产品", "meituan", {}, {
      includeShopName: false, includeProductName: false, matchReferenceBowl: true, productSet,
    });
    ok(prompt.includes(`全部${count}款产品`));
    ok(prompt.includes("碗的形状"));
    ok(!/测试店铺|测试产品|只包含两张|只从产品图列表/.test(prompt));
  }
}
