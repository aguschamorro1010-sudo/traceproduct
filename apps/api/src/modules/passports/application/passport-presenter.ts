import type { DraftResult, PassportDetail, PassportVersion } from '@traceproduct/contracts';
import { validateContent, type TemplateValidation } from '@traceproduct/domain';
import { productImageUrl } from '../../products/domain/product-image-url.js';
import type {
  PassportRecord,
  PassportRepository,
  VersionRecord,
  WorkspaceReferences,
} from '../domain/passport.repository.js';

export const publicPassportUrl = (webUrl: string, reference: string): string =>
  `${webUrl}/p/${reference}`;

export function validateVersion(
  version: Pick<VersionRecord, 'template' | 'content'>,
  references: WorkspaceReferences,
): TemplateValidation {
  return validateContent(version.template, version.content, {
    materialIds: new Set(references.materials.keys()),
    supplierIds: new Set(references.suppliers.keys()),
    documentIds: new Set(references.documents.keys()),
  });
}

export function presentVersion(record: VersionRecord): PassportVersion {
  const { id: _id, template: _template, ...version } = record;
  return version;
}

export class PassportPresenter {
  constructor(
    private readonly passports: PassportRepository,
    private readonly webUrl: string,
  ) {}

  async detail(workspaceId: string, record: PassportRecord): Promise<PassportDetail> {
    const { product, latest, published } = record;
    return {
      id: record.id,
      reference: record.reference,
      product: {
        id: product.id,
        name: product.name,
        sku: product.sku,
        imageUrl: productImageUrl(product.id, product.imageReference),
      },
      variantId: record.variantId,
      batchId: record.batchId,
      published: published && {
        versionNumber: published.versionNumber,
        publishedAt: published.publishedAt,
      },
      publicUrl: published ? publicPassportUrl(this.webUrl, record.reference) : null,
      template: latest.template,
      ...(await this.draft(workspaceId, latest)),
    };
  }

  async draft(workspaceId: string, version: VersionRecord): Promise<DraftResult> {
    return {
      version: presentVersion(version),
      validation: validateVersion(version, await this.passports.references(workspaceId)),
    };
  }
}
