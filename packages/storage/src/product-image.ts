import { createHash } from 'node:crypto';
import { ruleViolation } from '@traceproduct/domain';
import sharp from 'sharp';
import type { ObjectStorage } from './index.js';

export const imageWidths = [320, 640, 1200] as const;

/**
 * Stores one WebP per width and returns the reference shared by all of them. The reference
 * derives from the content, so a new image never replaces the one in a published version.
 */
export async function storeProductImage(
  storage: ObjectStorage,
  workspaceId: string,
  source: Uint8Array,
): Promise<string> {
  const hash = createHash('sha256').update(source).digest('hex').slice(0, 32);
  const reference = `workspaces/${workspaceId}/images/${hash}`;
  let variants: { width: number; body: Buffer }[];
  try {
    variants = await Promise.all(
      imageWidths.map(async (width) => ({
        width,
        body: await sharp(source, { limitInputPixels: 50_000_000 })
          .rotate()
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: 78 })
          .toBuffer(),
      })),
    );
  } catch (error) {
    throw ruleViolation('invalid_image', 'No se pudo leer la imagen. Usa JPG, PNG o WebP.', {
      cause: error instanceof Error ? error.message : undefined,
    });
  }
  await Promise.all(
    variants.map(({ width, body }) =>
      storage.put(`${reference}-${width}.webp`, body, 'image/webp'),
    ),
  );
  return reference;
}

export function readProductImage(
  storage: ObjectStorage,
  reference: string,
  requestedWidth: number,
): Promise<Buffer | null> {
  const width = imageWidths.find((candidate) => candidate >= requestedWidth) ?? imageWidths.at(-1)!;
  return storage.get(`${reference}-${width}.webp`);
}
