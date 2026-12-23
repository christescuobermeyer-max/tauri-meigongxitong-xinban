import { equal, match, ok } from "node:assert/strict";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ProductGeneratePanel from "../src/components/ProductGeneratePanel";
import ProductBatchGeneratePanel from "../src/components/ProductBatchGeneratePanel";
import { buildProductPrompt, buildProductBatchPrompt } from "../src/lib/prompts";
import { buildProductPromptConfig, buildProductBatchPromptConfig } from "../src/lib/prompt-config";

const shopName = "南街小馆";
const productName = "红烧牛肉饭";
const image = {
  id: "1", name: "food.jpg", dataUrl: "data:image/jpeg;base64,AA==", mime: "image/jpeg",
  productName, base64: "AA==", productBase64: "AA==", size: 1, productSize: 1, originalSize: 1,
};
const noop = () => {};
type PanelProps = ComponentProps<typeof ProductGeneratePanel> & ComponentProps<typeof ProductBatchGeneratePanel>;
for (const [Panel, prompt, config] of [
  [ProductGeneratePanel, buildProductPrompt, buildProductPromptConfig],
  [ProductBatchGeneratePanel, buildProductBatchPrompt, buildProductBatchPromptConfig],
] as const) {
  for (const includeShopName of [true, false]) {
    for (const includeProductName of [true, false]) {
      const options = { includeShopName, includeProductName, matchReferenceBowl: true };
      const text = prompt(shopName, productName, "meituan", {}, options);
      equal(text.includes(shopName), includeShopName);
      equal(text.includes(productName), includeProductName);
      ok(!text.includes("未命名店铺"));
      if (!includeShopName) {
        ok(text.includes("不要写入店铺名称"));
        ok(!text.includes("请参考输入的店铺名"));
      }
      if (Panel === ProductBatchGeneratePanel) ok(text.includes("碗的形状、颜色"));
      const remote = config({ shopName, productName, platform: "meituan", ...options });
      // 现有网关模板强制补店名，无店名时应使用上面的完整 prompt。
      equal(Boolean(remote), includeShopName);
      if (remote) equal(remote.variables.includeProductName, includeProductName);

      for (const name of [shopName, "", "  "]) {
        const html = renderToStaticMarkup(createElement<PanelProps>(Panel, {
          storeLabel: "店铺2", shopName: name, productName, platform: "meituan",
          shopNameMode: includeShopName ? "with" : "without",
          productNameMode: includeProductName ? "with" : "without",
          images: [image], styleImages: [image], entries: [], referenceBowlMode: "free",
          themeColor: "", brandStyle: "", busy: false,
          product: { kind: "product", status: "idle", rawBase64: null, rawDataUrl: null },
          uploadingOss: false, elapsed: 0,
          setShopName: noop, setShopNameMode: noop, setProductName: noop, setProductNameMode: noop,
          setPlatform: noop, setThemeColor: noop, setBrandStyle: noop, setReferenceBowlMode: noop,
          setImages: noop, setStyleImages: noop, onGenerate: noop,
        }));
        ok(html.includes("店铺2 店铺名称"), "标明当前店铺编号");
        ok(html.includes(">必填</span>"));
        ok(html.indexOf("店铺2 店铺名称") < html.indexOf("店铺名称显示方式"));
        match(html, /店铺名称显示方式.*>带店铺名称<.*>不带店铺名称</);
        const input = html.match(/<input[^>]*maxLength="40"[^>]*>/)?.[0];
        ok(input);
        equal(input.includes("disabled"), false);
        ok(input.includes("required"));
        if (!name.trim()) ok(html.includes("上方店铺标签"));
        const button = html.match(/<button[^>]*btn--primary[^>]*>/)?.[0];
        ok(button);
        equal(button.includes("disabled"), !name.trim());
        equal(html.includes("先填写店铺名称"), !name.trim());
      }
    }
  }
}
