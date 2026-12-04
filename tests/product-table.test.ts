import { equal, deepEqual, ok, rejects } from "node:assert/strict";
import JSZip from "jszip";
import { WORKSPACE_CATALOG, listWorkspaceNavigation } from "../src/lib/workspace-catalog";
import {
  buildProductTablePrompt,
  extractProductRows,
  parseProductTable,
  PRODUCT_TABLE_MAX_ITEMS,
  toProductTableRows,
} from "../src/lib/product-table";
import { readProjectFile as readFileSync } from "./helpers/source-tree.mjs";

function read(path: string) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

// 按美团批量上架模板的结构构造一个最小 xlsx：表头、说明行、示例行、多规格重复行、内联字符串、XML 转义。
async function buildWorkbook() {
  const zip = new JSZip();
  zip.file("xl/workbook.xml", `<workbook><sheets><sheet name="录入说明（必读）" sheetId="2" r:id="rId2"/><sheet name="菜品录入" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>`);
  const strings = ["分类名称", "商品名称", "说明", "必填", "示例商品", "豆腐脑", "新品上线", "西兰花 (5串起)", "锅包肉", "鱼&amp;虾"];
  zip.file("xl/sharedStrings.xml", `<sst>${strings.map((s) => `<si><t>${s}</t></si>`).join("")}</sst>`);
  const cell = (ref: string, index: number) => `<c r="${ref}" t="s"><v>${index}</v></c>`;
  zip.file("xl/worksheets/sheet1.xml", `<worksheet><sheetData>
    <row r="1">${cell("B1", 0)}${cell("C1", 1)}</row>
    <row r="2">${cell("A2", 2)}${cell("B2", 3)}${cell("C2", 3)}</row>
    <row r="3">${cell("A3", 4)}${cell("B3", 6)}${cell("C3", 5)}</row>
    <row r="4">${cell("B4", 6)}${cell("C4", 7)}<c r="E4"><v>2.2</v></c></row>
    <row r="5">${cell("B5", 6)}${cell("C5", 8)}</row>
    <row r="6">${cell("B6", 6)}${cell("C6", 8)}</row>
    <row r="7">${cell("B7", 6)}<c r="C7" t="inlineStr"><is><t>手工馄饨</t></is></c></row>
    <row r="8">${cell("B8", 6)}${cell("C8", 9)}</row>
    <row r="9"><c r="B9"/></row>
  </sheetData></worksheet>`);
  zip.file("xl/worksheets/sheet2.xml", `<worksheet><sheetData/></worksheet>`);
  return zip.generateAsync({ type: "uint8array" });
}

const rows = await parseProductTable(await buildWorkbook());
deepEqual(rows.map((row) => row.name), ["西兰花 (5串起)", "锅包肉", "手工馄饨", "鱼&虾"]);
equal(rows[0].category, "新品上线");

await rejects(parseProductTable(new Uint8Array([1, 2, 3])), /xlsx/);
await rejects(Promise.resolve().then(() => extractProductRows([["分类名称", "价格"]])), /商品名称/);
await rejects(Promise.resolve().then(() => extractProductRows([["分类名称", "商品名称"], ["说明", "必填"]])), /没有读到/);

const meituan = buildProductTablePrompt(" 老张烧烤 ", " 锅包肉 ", "meituan", false);
ok(meituan.includes("「老张烧烤」"));
ok(meituan.includes("商品名称：锅包肉"));
ok(meituan.includes("4:3 横版"));
ok(meituan.includes("不要出现任何文字"));
const taobao = buildProductTablePrompt("老张烧烤", "锅包肉", "taobao", true);
ok(taobao.includes("1:1 正方形"));
ok(taobao.includes("写出菜名「锅包肉」"));
ok(meituan.includes("写实的商业美食摄影"), "没传风格图时保持原来的写实摄影风格");
ok(!meituan.includes("参考设计风格图"));

// 上传参考设计风格图后：沿用风格，但菜必须换成表格里的商品，不能照搬参考图
const styled = buildProductTablePrompt("老张烧烤", "锅包肉", "meituan", false, true);
ok(styled.includes("商品名称：锅包肉"));
ok(styled.includes("参考设计风格图"));
ok(styled.includes("背景、构图、拍摄角度、光线、色调"));
ok(styled.includes("不能保留参考图的原菜品和配菜"), "参考图的配菜也不能照搬，产品图要和实物一致");
ok(styled.includes("不要出现任何文字"));
ok(!styled.includes("写实的商业美食摄影"), "有风格图时不再强制写实摄影，避免和风格图冲突");
const styledWithName = buildProductTablePrompt("老张烧烤", "锅包肉", "taobao", true, true);
ok(styledWithName.includes("1:1 正方形"));
ok(styledWithName.includes("写出菜名「锅包肉」"));

equal(WORKSPACE_CATALOG.productTable.title, "表格批量生成");
ok(listWorkspaceNavigation(false).some((item) => item.key === "productTable"));

const hook = read("src/hooks/useProductTableWorkspace.ts");
ok(hook.includes("product_images: snapshot.styleReference ? [snapshot.styleReference] : []"));
ok(hook.includes("syncImagesWithOss(styleImages, setStyleImages)"), "风格图应先上传 OSS，所有商品共用同一张");
const page = read("src/components/ProductTablePage.tsx");
ok(page.includes("参考设计风格图"));
ok(page.includes("slot.setStyleImages"));
ok(hook.includes('asset_kind: "product"'));
ok(read("src/hooks/generation/useWorkspaceSlots.ts").includes("productTableSlots"));
ok(read("src/components/WorkspacePages.tsx").includes('workspace.tab === "productTable"'));
ok(read("package.json").includes('"jszip"'));

// 输入文字模式：AI 整理结果再兜底去空、去重、限量，异常字段不进入批量生图
const organized = toProductTableRows([
  { name: " 烤羊肉串（10串） ", category: "烧烤" },
  { name: "可乐", category: 1 },
  { name: "烤羊肉串（10串）", category: "烧烤" },
  { name: "" },
  { name: 3 },
]);
deepEqual(organized, [
  { name: "烤羊肉串（10串）", category: "烧烤" },
  { name: "可乐", category: "" },
]);
equal(toProductTableRows(Array.from({ length: 150 }, (_, i) => ({ name: `菜${i}` }))).length, PRODUCT_TABLE_MAX_ITEMS);
await rejects(Promise.resolve().then(() => toProductTableRows([])), /没有从文字里识别到/);
await rejects(Promise.resolve().then(() => toProductTableRows(undefined)), /没有从文字里识别到/);
ok(hook.includes('"/api/product-names-organize"'), "输入文字模式走云端网关的产品名称整理接口");
ok(page.includes("AI 整理产品名称"));
ok(page.includes('slot.source === "text"'));
const templates = JSON.parse(read("prompt-templates/generation-prompts.json"));
ok(templates.templates["product_table.organize_names"].includes("{{maxItems}}"));
