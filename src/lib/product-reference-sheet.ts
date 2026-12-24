import type { UploadedImage } from "../types";

// 每组按从左到右、从上到下排放，位置与全店图提示词中的主打产品对应。
export async function buildProductReferenceSheet(group: UploadedImage[]): Promise<UploadedImage> {
  if (group.length === 1) return group[0];
  const cell = 768;
  const canvas = document.createElement("canvas");
  canvas.width = cell * 2;
  canvas.height = group.length > 2 ? cell * 2 : cell;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建产品参考图画布");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const [index, image] of group.entries()) {
    const photo = new Image();
    photo.src = `data:${image.mime};base64,${image.productBase64}`;
    await photo.decode();
    const scale = (cell - 16) / Math.max(photo.naturalWidth, photo.naturalHeight);
    const width = photo.naturalWidth * scale;
    const height = photo.naturalHeight * scale;
    const x = (index % 2) * cell + (cell - width) / 2;
    const y = Math.floor(index / 2) * cell + (cell - height) / 2;
    ctx.drawImage(photo, x, y, width, height);
  }
  const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
  const base64 = dataUrl.split(",")[1];
  if (!base64) throw new Error("产品参考图生成失败");
  const size = Math.ceil(base64.length * 3 / 4);
  const id = `products-${group.map((image) => image.id).join("-")}`;
  return {
    id, name: `${id}.jpg`, productName: "", mime: "image/jpeg", dataUrl,
    base64, productBase64: base64, size, productSize: size, originalSize: size,
  };
}
