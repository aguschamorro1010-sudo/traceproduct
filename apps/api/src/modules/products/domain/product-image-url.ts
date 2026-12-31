/** The suffix changes with the image, so browsers can cache each one for long. */
export const productImageUrl = (id: string, reference: string | null): string | null =>
  reference && `/api/v1/products/${id}/image?v=${reference.slice(-8)}`;
