const MAX_BYTES = 1_000_000; // как в презентации: файл больше 1 МБ — 400 ещё до загрузки

export interface EncodedImage {
  base64: string;
  mimeType: string;
  dataUrl: string;
  bytes: number;
}

const b64bytes = (b64: string) => Math.floor((b64.length * 3) / 4);

function fromDataUrl(dataUrl: string): EncodedImage {
  const [head, base64] = dataUrl.split(',');
  const mimeType = head.slice(5, head.indexOf(';'));
  return { base64, mimeType, dataUrl, bytes: b64bytes(base64) };
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Не удалось открыть изображение'));
    img.src = src;
  });
}

/** Читает фото задачи и при необходимости ужимает до ≤ 1 МБ. */
export async function encodeImageFile(file: File): Promise<EncodedImage> {
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) throw new Error('Поддерживаются PNG, JPEG и WebP');
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Не удалось прочитать файл'));
    r.readAsDataURL(file);
  });
  const enc = fromDataUrl(dataUrl);
  if (enc.bytes <= MAX_BYTES && file.type !== 'image/webp') return enc;

  const img = await loadImage(dataUrl);
  let scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  for (let i = 0; i < 5; i++) {
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const out = fromDataUrl(c.toDataURL('image/jpeg', 0.85));
    if (out.bytes <= MAX_BYTES) return out;
    scale *= 0.7;
  }
  throw new Error('Изображение слишком большое — сделайте снимок поменьше');
}

/** Рисунок с канваса → PNG на белом фоне, ≤ 1 МБ. */
export function encodeCanvas(source: HTMLCanvasElement, cssWidth: number, cssHeight: number): EncodedImage {
  let scale = Math.min(2, source.width / cssWidth);
  for (let i = 0; i < 4; i++) {
    const c = document.createElement('canvas');
    c.width = Math.round(cssWidth * scale);
    c.height = Math.round(cssHeight * scale);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(source, 0, 0, c.width, c.height);
    const out = fromDataUrl(c.toDataURL('image/png'));
    if (out.bytes <= MAX_BYTES) return out;
    scale *= 0.7;
  }
  throw new Error('Рисунок слишком большой');
}
