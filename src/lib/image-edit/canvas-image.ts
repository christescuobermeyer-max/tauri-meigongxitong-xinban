import type { UploadedImage } from "../../types";
import { compressImageFile } from "../image-compression";
import { extractProductNameFromFileName, uid } from "../utils";
import { frameBounds, markWidth, MARK_COLOR, type EditFrame } from "./canvas-geometry";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_PIXELS = 24_000_000;
const MAX_EDGE = 8192;

export async function decodeEditImage(source: Blob | string): Promise<HTMLImageElement> {
  const url = typeof source === "string" ? source : URL.createObjectURL(source);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    if (image.naturalWidth * image.naturalHeight > MAX_PIXELS || Math.max(image.naturalWidth, image.naturalHeight) > MAX_EDGE) {
      throw new Error("图片尺寸过大，请选择不超过 2400 万像素且单边不超过 8192 像素的图片");
    }
    return image;
  } finally {
    if (typeof source !== "string") URL.revokeObjectURL(url);
  }
}

export async function prepareEditImage(file: File, productName?: string): Promise<UploadedImage> {
  const supported = ACCEPTED_TYPES.includes(file.type) || (!file.type && /\.(png|jpe?g|webp)$/i.test(file.name));
  if (!supported) throw new Error("请选择 PNG、JPEG 或 WebP 图片");
  if (file.size > MAX_FILE_BYTES) throw new Error("图片超过 10 MB");
  await decodeEditImage(file);
  const compressed = await compressImageFile(file, 1024, 0.85);
  return {
    id: uid(), name: file.name || "剪贴板图片.png", productName: productName ?? extractProductNameFromFileName(file.name),
    originalFile: file, dataUrl: compressed.dataUrl, base64: compressed.base64, productBase64: compressed.base64,
    mime: compressed.mime, size: compressed.size, productSize: compressed.size, originalSize: compressed.originalSize,
  };
}

export function renderEditImage(image: HTMLImageElement, frame: EditFrame, guide = false, maxDimension = Infinity) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const crop = frameBounds(frame, width, height);
  const scale = Math.min(1, maxDimension / Math.max(crop.width, crop.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(crop.width * scale));
  canvas.height = Math.max(1, Math.round(crop.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("无法创建图像画布");
  context.scale(canvas.width / crop.width, canvas.height / crop.height);
  context.save();
  context.translate(-crop.x, -crop.y);
  const offsets = [[0, 0], [height, 0], [width, height], [0, width]];
  context.translate(offsets[frame.turn][0], offsets[frame.turn][1]);
  context.rotate(frame.turn * Math.PI / 2);
  context.drawImage(image, 0, 0);
  context.restore();
  if (guide) {
    context.strokeStyle = MARK_COLOR;
    context.lineWidth = markWidth(crop.width, crop.height);
    context.lineJoin = "round";
    context.lineCap = "round";
    for (const mark of frame.marks) {
      if (mark.type === "box") {
        const { x, y, width, height } = mark.region;
        context.strokeRect(x, y, width, height);
      } else {
        context.beginPath();
        context.moveTo(mark.points[0].x, mark.points[0].y);
        for (const point of mark.points) context.lineTo(point.x, point.y);
        context.stroke();
      }
    }
  }
  return canvas;
}

export async function canvasFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error("图片编码失败")), "image/png");
  });
  return new File([blob], name, { type: "image/png" });
}

export async function base64FromBlob(blob: Blob): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("图片读取失败"));
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.readAsDataURL(blob);
  });
}

export async function prepareEditedSource(image: UploadedImage, frame?: EditFrame): Promise<UploadedImage> {
  if (!frame || (!frame.crop && frame.turn === 0)) return image;
  const decoded = await decodeEditImage(image.originalFile ?? image.dataUrl);
  const edited = await canvasFile(renderEditImage(decoded, frame, false, 1024), "画布编辑.png");
  const prepared = await prepareEditImage(edited, image.productName);
  return { ...prepared, id: image.id };
}

export async function prepareCanvasGuide(image: UploadedImage, frame: EditFrame): Promise<UploadedImage> {
  const decoded = await decodeEditImage(image.originalFile ?? image.dataUrl);
  const file = await canvasFile(renderEditImage(decoded, frame, true, 1024), "圈选引导.png");
  return prepareEditImage(file);
}
