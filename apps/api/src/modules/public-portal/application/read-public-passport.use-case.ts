import { legalNotice, type PublicPassport } from '@traceproduct/contracts';
import { notFound, type Locale } from '@traceproduct/domain';
import { imageWidths, readProductImage, type ObjectStorage } from '@traceproduct/storage';
import type { PublicPassportRepository } from '../domain/public-passport.repository.js';

export class ReadPublicPassport {
  constructor(
    private readonly publications: PublicPassportRepository,
    private readonly storage: ObjectStorage,
  ) {}

  /** Fields are listed one by one, so nothing new in the snapshot leaks by accident. */
  async execute(reference: string): Promise<PublicPassport> {
    const { snapshot, version, publishedAt } = await this.current(reference);
    const base = `/api/v1/public/passports/${reference}`;
    return {
      reference,
      product: { name: snapshot.product.name, brand: snapshot.product.brand },
      materials: snapshot.materials,
      manufacturingCountry: snapshot.manufacturingCountry,
      version,
      publishedAt,
      defaultLocale: snapshot.defaultLocale,
      image: snapshot.imageReference
        ? { url: `${base}/image?v=${version}`, widths: [...imageWidths] }
        : null,
      details: snapshot.details,
      suppliers: snapshot.suppliers.map(({ name, country }) => ({ name, country })),
      documents: snapshot.documents.map(({ id, title, kind }) => ({
        title,
        kind,
        url: `${base}/documents/${id}`,
      })),
      legalNotice,
    };
  }

  async image(reference: string, width: number): Promise<Buffer> {
    const { snapshot } = await this.current(reference);
    const image =
      snapshot.imageReference &&
      (await readProductImage(this.storage, snapshot.imageReference, width));
    if (!image) throw notFound('image');
    return image;
  }

  async document(reference: string, id: string) {
    const { snapshot } = await this.current(reference);
    const listed = snapshot.documents.some((document) => document.id === id);
    const document = listed ? await this.publications.documentObject(id) : null;
    const content = document && (await this.storage.get(document.objectKey));
    if (!document || !content) throw notFound('document');
    return { ...document, content };
  }

  async recordView(reference: string, source: 'qr' | 'link', locale: Locale): Promise<void> {
    await this.publications.recordView(await this.current(reference), source, locale);
  }

  private async current(reference: string) {
    const publication = await this.publications.findCurrent(reference);
    if (!publication) throw notFound('passport');
    return publication;
  }
}
