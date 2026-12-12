import { IMAGE_EDIT_LABEL, type ImageEditKind } from "./types";
import { shouldUseOptionalReferenceAsEditBase, type ImageEditGuide } from "./references";

export function buildImageEditPrompt(options: {
  kind: ImageEditKind;
  instruction: string;
  referenceUrl?: string;
  referenceUrls?: string[];
  optionalReferenceUrls?: string[];
  shopName: string;
  productName?: string;
  batchIndex?: number;
  batchTotal?: number;
  guide?: ImageEditGuide;
}) {
  const label = IMAGE_EDIT_LABEL[options.kind];
  const shop = options.shopName.trim() || "未命名店铺";
  const product = options.productName?.trim();
  const productText = options.kind === "product" && product ? `产品名称：“${product}”。` : "";
  const referenceUrls = normalizeReferenceUrls(options.referenceUrls, options.referenceUrl);
  const optionalReferenceUrls = normalizeReferenceUrls(options.optionalReferenceUrls);
  const optionalReferenceAsEditBase =
    optionalReferenceUrls.length > 0 && shouldUseOptionalReferenceAsEditBase(options.instruction);
  const referenceText = formatReferenceText(
    label,
    referenceUrls,
    optionalReferenceAsEditBase ? optionalReferenceUrls.length : 0
  );
  const optionalReferenceText = formatOptionalReferenceText(
    referenceUrls.length,
    optionalReferenceUrls,
    optionalReferenceAsEditBase
  );
  const roleText = formatImageEditRoleText(
    label,
    referenceUrls.length,
    optionalReferenceUrls.length,
    optionalReferenceAsEditBase
  );
  const packageText =
    options.kind === "product" && referenceUrls.length > 1
      ? `本次是多产品套餐图修改，请把这 ${referenceUrls.length} 张产品图中的主体食物都合理融入同一张成图，不能遗漏任何一张，不能只保留第一张。`
      : "";
  const batchText =
    options.batchIndex && options.batchTotal
      ? `本次是批量逐张修改中的第 ${options.batchIndex}/${options.batchTotal} 张，只处理当前这一张原图，不要融合、引用或复刻其他批量图片的主体内容。`
      : "";
  const guideText = options.guide ? `第 ${options.guide.guideIndex} 张是第 ${options.guide.targetIndex} 张的圈选引导图，只用红色标记定位用户要求修改的区域。保留干净底图及其他素材原有角色，成图中不要绘制标记。` : "";
  return `店铺名称：“${shop}”。${productText}${referenceText}${optionalReferenceText}${roleText}${packageText}${batchText}${guideText}请严格以上传图片为基础，按照修改要求：“${options.instruction.trim()}” 对图片进行修改和调整。除非修改要求明确要求替换主体、食物或参考图元素，否则保持原图主体、基础构图、透视关系和平台展示用途不变，只修改用户明确提出的内容。除非修改要求中明确说明，不要添加促销价格、二维码、地址、电话、联系方式或其他无关营销元素。`;
}

function normalizeReferenceUrls(referenceUrls?: string[], fallback?: string) {
  const urls = referenceUrls?.filter(Boolean) ?? [];
  if (urls.length > 0) return urls;
  return fallback ? [fallback] : [];
}

function formatReferenceText(label: string, referenceUrls: string[], startIndex = 0) {
  if (referenceUrls.length <= 1) {
    const orderText = startIndex > 0 ? `（传图顺序第 ${startIndex + 1} 张）` : "";
    return `上传的${label} OSS 地址${orderText}：${referenceUrls[0] || ""}。`;
  }
  const list = referenceUrls.map((url, index) => `第 ${startIndex + index + 1} 张 ${url}`).join("；");
  return `上传的${label} OSS 地址共 ${referenceUrls.length} 张：${list}。`;
}

function formatOptionalReferenceText(
  sourceCount: number,
  optionalReferenceUrls: string[],
  optionalReferenceFirst: boolean
) {
  if (optionalReferenceUrls.length === 0) return "";
  const prefix = `可选参考图 OSS 地址共 ${optionalReferenceUrls.length} 张`;
  const startIndex = optionalReferenceFirst ? 0 : sourceCount;
  const list = optionalReferenceUrls
    .map((url, index) => `第 ${startIndex + index + 1} 张 ${url}`)
    .join("；");
  return `${prefix}：${list}。`;
}

function formatImageEditRoleText(
  label: string,
  sourceCount: number,
  optionalReferenceCount: number,
  optionalReferenceFirst: boolean
) {
  if (optionalReferenceCount === 0) return "";
  const sourceStart = optionalReferenceFirst ? optionalReferenceCount + 1 : 1;
  const sourceRange =
    sourceCount > 1 ? `第 ${sourceStart}-${sourceStart + sourceCount - 1} 张` : `第 ${sourceStart} 张`;
  const optionalStart = optionalReferenceFirst ? 1 : sourceCount + 1;
  const optionalRange =
    optionalReferenceCount > 1
      ? `第 ${optionalStart}-${optionalStart + optionalReferenceCount - 1} 张`
      : `第 ${optionalStart} 张`;
  const baseRule = optionalReferenceFirst
    ? `请严格区分图片角色：${optionalRange}是“参考图（可选）”，也是最终画面的底图/场景图；${sourceRange}是主上传区的${label}原图/产品主体图，是要放入参考图场景的食物来源。除非修改要求明确指定使用参考图里的食物，严禁把参考图中的菜品、食物或商品主体复制、迁移或替换到主上传区原图里。`
    : `请严格区分图片角色：${sourceRange}是主上传区的${label}原图/产品主体图；${optionalRange}是“参考图（可选）”，默认只用于风格、构图、容器、场景、光影或细节参照。除非修改要求明确指定使用参考图里的食物，严禁把参考图中的菜品、食物或商品主体复制、迁移或替换到主上传区原图里。`;
  if (!optionalReferenceFirst) return baseRule;
  return `${baseRule}本次修改要求明确要把产品图食物放入参考图场景：最终画面必须以“参考图（可选）”作为构图、锅/盘/容器、背景、光影和透视基础；移除参考图锅里或容器里的原有食物，只保留容器与环境；再把主上传区产品图中的食物主体替换到参考图对应位置。严禁反向操作，不能把参考图里的食物替换到产品图中。`;
}
