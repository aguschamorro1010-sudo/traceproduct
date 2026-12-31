import type { PassportDetail } from '@traceproduct/contracts';
import type { TransactionRunner } from '@traceproduct/database';
import { conflict, isOpenStatus, notFound, resolvePublicFields } from '@traceproduct/domain';
import type { Actor } from '../../../shared/actor.js';
import type { ActivityLog } from '../../activity/domain/activity-log.js';
import type { ProductRepository } from '../../products/domain/product.repository.js';
import type {
  DraftData,
  PassportRepository,
  PassportTarget,
} from '../domain/passport.repository.js';
import type { PassportPresenter } from './passport-presenter.js';

/**
 * Creates the first draft of a passport, or the next version of one already published. The
 * new version starts from the last one and does not affect what the public sees.
 */
export class CreateDraft {
  constructor(
    private readonly passports: PassportRepository,
    private readonly products: ProductRepository,
    private readonly activity: ActivityLog,
    private readonly presenter: PassportPresenter,
    private readonly transactions: TransactionRunner,
  ) {}

  execute(actor: Actor, target: PassportTarget): Promise<PassportDetail> {
    const { workspaceId } = actor;
    return this.transactions.run(async () => {
      const product = await this.products.find(workspaceId, target.productId);
      if (!product) throw notFound('product');
      const variant = product.variants.find(({ id }) => id === target.variantId);
      if (target.variantId && !variant) throw notFound('variant');
      if (target.batchId && !variant?.batches.some(({ id }) => id === target.batchId)) {
        throw notFound('batch');
      }

      const { id, created } = await this.passports.ensure(workspaceId, target);
      const template = await this.passports.currentTemplate(workspaceId, target.productId);
      let versionNumber = 1;
      let draft: DraftData;
      if (created) {
        draft = {
          content: {
            ...(product.materials.length && {
              fiberComposition: product.materials.map(({ materialId, percentage, component }) => ({
                materialId,
                percentage,
                component,
              })),
            }),
            ...(product.manufacturingCountry && {
              manufacturingCountry: product.manufacturingCountry,
            }),
          },
          publicFields: template.fields
            .filter((field) => field.publishable && field.type === 'richText')
            .map((field) => field.key),
          fieldSources: {},
        };
      } else {
        const { latest } = (await this.passports.lock(workspaceId, id))!;
        if (isOpenStatus(latest.status)) {
          throw conflict('draft_exists', 'Este pasaporte ya tiene una versión en preparación.', {
            passportId: id,
            versionNumber: latest.versionNumber,
          });
        }
        versionNumber = latest.versionNumber + 1;
        draft = latest;
      }

      await this.passports.insertDraft(
        id,
        versionNumber,
        template,
        { ...draft, publicFields: resolvePublicFields(template, draft.publicFields) },
        actor.reference,
      );
      const record = (await this.passports.find(workspaceId, id))!;
      await this.passports.linkDocuments(
        record.latest.id,
        (draft.content['documents'] as string[] | undefined) ?? [],
      );
      await this.activity.record(actor, {
        event: 'passport.draft_created',
        entityType: 'passport',
        entityId: id,
        version: versionNumber,
        details: { name: product.name },
      });
      return this.presenter.detail(workspaceId, record);
    });
  }
}
