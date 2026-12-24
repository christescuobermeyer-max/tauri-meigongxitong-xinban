export function selectAvatarReferenceImages(images: string[]): string[] {
  return images;
}

export function selectProductUploadReferenceImages(
  images: Array<{ productOssUrl?: string; productBase64?: string; base64?: string }>
): string[] {
  return images.map((image) => image.productOssUrl || image.productBase64 || image.base64)
    .filter((value): value is string => Boolean(value));
}

export function selectStorefrontReferenceImages(item: {
  remoteUrl?: string;
  rawBase64: string | null;
}): string[] | null {
  if (item.remoteUrl) return [item.remoteUrl];
  if (item.rawBase64) return [item.rawBase64];
  return null;
}

export function selectPosterReferenceImages(item: {
  remoteUrl?: string;
  rawBase64: string | null;
}): string[] | null {
  if (item.remoteUrl) return [item.remoteUrl];
  return null;
}
