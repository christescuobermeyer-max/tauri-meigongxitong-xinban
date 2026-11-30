// 表格批量生成：读取美团批量上架表格（xlsx）里的商品名称，按菜名纯文字生成产品图（不带参考图）。
import type JSZip from "jszip";
import type { Platform } from "../types";

export const PRODUCT_TABLE_MAX_ITEMS = 100;

export interface ProductTableRow {
  name: string;
  category: string;
}

export type ProductTableNameMode = "with" | "without";

const PREFERRED_SHEET = "菜品录入";
const NAME_HEADER = "商品名称";
const CATEGORY_HEADER = "分类名称";
const SKIPPED_ROW_MARKS = new Set(["说明", "示例商品"]);

export async function parseProductTable(data: ArrayBuffer | Uint8Array): Promise<ProductTableRow[]> {
  let zip: JSZip;
  try {
    const { default: JSZipLoader } = await import("jszip");
    zip = await JSZipLoader.loadAsync(data);
  } catch {
    throw new Error("无法读取表格，请上传 .xlsx 格式的美团批量上架表格");
  }
  const sheetPath = await resolveSheetPath(zip);
  const sheetXml = await zip.file(sheetPath)?.async("string");
  if (!sheetXml) throw new Error("表格里没有找到工作表");
  const sharedStrings = parseSharedStrings((await zip.file("xl/sharedStrings.xml")?.async("string")) ?? "");
  return extractProductRows(parseSheetRows(sheetXml, sharedStrings));
}

// 多规格商品会占多行，按商品名称去重；只保留表头之后、非说明/示例的行。
export function extractProductRows(rows: string[][]): ProductTableRow[] {
  const headerIndex = rows.findIndex((row) => row.some((cell) => cell.trim() === NAME_HEADER));
  if (headerIndex < 0) throw new Error(`表格里没有找到「${NAME_HEADER}」列`);
  const header = rows[headerIndex];
  const nameColumn = header.findIndex((cell) => cell.trim() === NAME_HEADER);
  const categoryColumn = header.findIndex((cell) => cell.trim() === CATEGORY_HEADER);
  const seen = new Set<string>();
  const result: ProductTableRow[] = [];
  for (const row of rows.slice(headerIndex + 1)) {
    if (SKIPPED_ROW_MARKS.has((row[0] ?? "").trim())) continue;
    const name = (row[nameColumn] ?? "").trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    result.push({ name, category: categoryColumn >= 0 ? (row[categoryColumn] ?? "").trim() : "" });
  }
  if (result.length === 0) throw new Error("表格里没有读到商品名称");
  return result;
}

export function buildProductTablePrompt(
  shopName: string,
  productName: string,
  platform: Platform,
  includeProductName: boolean
): string {
  const ratio = platform === "taobao" ? "1:1 正方形" : "4:3 横版";
  const nameRule = includeProductName
    ? `画面上方用清晰美观的中文标题写出菜名「${productName.trim()}」，除菜名外不要出现任何其他文字、数字、价格、品牌、logo、水印，菜名必须准确无错别字。`
    : "画面中不要出现任何文字、数字、标签、价格、品牌、logo、水印。";
  return `请为外卖店铺「${shopName.trim()}」生成一张外卖平台商品主图，${ratio}构图，铺满画面，四角直角，无白边。

商品名称：${productName.trim()}
请根据商品名称和店铺名称判断这道菜的真实做法和常见样子，画出这道菜本身；商品名称括号里的内容是规格或备注（如串数、份量、做法、品牌），只用来理解份量和做法，不要把品牌画出来。

风格要求：写实的商业美食摄影，菜品居中摆放、占画面约 70%，主体清晰锐利、色泽诱人、有食欲；份量真实，不要夸张；餐具和背景要符合这家店的经营品类与氛围，背景适当虚化，光线明亮温暖。
${nameRule}`;
}

async function resolveSheetPath(zip: JSZip): Promise<string> {
  const workbook = (await zip.file("xl/workbook.xml")?.async("string")) ?? "";
  const rels = (await zip.file("xl/_rels/workbook.xml.rels")?.async("string")) ?? "";
  const sheets = [...workbook.matchAll(/<sheet\b[^>]*>/g)].map((match) => ({
    name: decodeXml(readAttribute(match[0], "name")),
    relationId: readAttribute(match[0], "r:id"),
  }));
  const sheet = sheets.find((item) => item.name === PREFERRED_SHEET) ?? sheets[0];
  if (!sheet) throw new Error("表格里没有找到工作表");
  const relation = [...rels.matchAll(/<Relationship\b[^>]*>/g)]
    .map((match) => match[0])
    .find((tag) => readAttribute(tag, "Id") === sheet.relationId);
  const target = relation ? readAttribute(relation, "Target") : "";
  if (!target) throw new Error("表格结构异常，找不到工作表文件");
  return target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
}

function parseSharedStrings(xml: string): string[] {
  return [...xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((match) => readTextRuns(match[1]));
}

function parseSheetRows(xml: string, sharedStrings: string[]): string[][] {
  return [...xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map((rowMatch) => {
    const row: string[] = [];
    for (const cell of rowMatch[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const column = columnIndex(readAttribute(cell[1], "r"));
      if (column < 0) continue;
      row[column] = readCellValue(readAttribute(cell[1], "t"), cell[2] ?? "", sharedStrings);
    }
    return Array.from(row, (value) => value ?? "");
  });
}

function readCellValue(type: string, body: string, sharedStrings: string[]): string {
  if (type === "inlineStr") return readTextRuns(body);
  const value = decodeXml(body.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "");
  if (type === "s") return sharedStrings[Number(value)] ?? "";
  return value;
}

function readTextRuns(xml: string): string {
  return [...xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((match) => decodeXml(match[1])).join("");
}

function columnIndex(reference: string): number {
  const letters = reference.match(/^[A-Z]+/)?.[0];
  if (!letters) return -1;
  return [...letters].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0) - 1;
}

function readAttribute(tag: string, name: string): string {
  const escaped = name.replace(":", "\\:");
  return tag.match(new RegExp(`\\s${escaped}="([^"]*)"`))?.[1] ?? "";
}

function decodeXml(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, "&");
}
