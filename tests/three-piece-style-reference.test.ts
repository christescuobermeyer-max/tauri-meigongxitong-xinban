import { deepEqual, equal, ok } from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  THREE_PIECE_STYLE_REFERENCE_CLAUSE,
  buildThreePieceStylePrompt,
  buildThreePieceStylePromptConfig,
  resolveThreePieceStyleReferenceImages,
} from "../src/lib/three-piece-style-reference";
import type { UploadedImage } from "../src/types";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const image = (productOssUrl: string) => ({ productOssUrl, productBase64: "", base64: "" }) as unknown as UploadedImage;

// 风格图排第 1 张，原本的产品图排第 2 张；没传风格图时走原流程。
for (const kind of ["avatar", "storefront", "poster"] as const) {
  deepEqual(
    resolveThreePieceStyleReferenceImages(kind, [image("https://oss/style.jpg")], [image("https://oss/dish.jpg"), image("https://oss/dish2.jpg")], "image"),
    ["https://oss/style.jpg", "https://oss/dish.jpg"]
  );
  equal(resolveThreePieceStyleReferenceImages(kind, [], [image("https://oss/dish.jpg")], "image"), null);
}

const options = { shopName: "阿牛黄焖鸡", platform: "meituan", avatarMode: "image", avatarCategory: "黄焖鸡", appearance: {} } as const;
for (const kind of ["avatar", "storefront", "poster"] as const) {
  const prompt = buildThreePieceStylePrompt({ ...options, kind });
  ok(prompt.startsWith(THREE_PIECE_STYLE_REFERENCE_CLAUSE + "输入的店铺名：阿牛黄焖鸡。"), kind);
  const config = buildThreePieceStylePromptConfig({ ...options, kind });
  equal(config?.variables.styleReference, true);
}
equal(buildThreePieceStylePromptConfig({ ...options, kind: "avatar" })?.key, "avatar.category");

// 网关渲染的说明必须与客户端逐字一致，四个三件套模板都以它开头。
ok(read("src-tauri/src/prompt_templates/context.rs").includes(`"${THREE_PIECE_STYLE_REFERENCE_CLAUSE}"`));
const templates = JSON.parse(read("prompt-templates/generation-prompts.json")).templates as Record<string, string>;
for (const key of ["avatar.category", "avatar.image", "storefront", "poster"]) {
  ok(templates[key].startsWith("{{styleReferenceClause}}输入的店铺名："), key);
}

// 三件套页面有选填的风格图上传框。
const panel = read("src/components/GeneratePanel.tsx");
ok(panel.includes("参考设计风格图（选填）") && panel.includes("images={styleImages}"));
