import type { PassportDetail } from '@traceproduct/contracts';
import type { TransactionRunner } from '@traceproduct/database';
import {
  buildPublicSnapshot,
  isCompositionList,
  notFound,
  ruleViolation,
  transition,
} from '@traceproduct/domain';
import type { Actor } from '../../../shared/actor.js';
import type { ActivityLog } from '../../activity/domain/activity-log.js';
import type { ProductRepository } from '../../products/domain/product.repository.js';
import type { PassportRepository } from '../domain/passport.repository.js';
import type { PassportPresenter } from './passport-presenter.js';

export class PublishPassport {
  constructor(
    private readonly passports: PassportRepository,
    private readonly products: ProductRepository,
    private readonly activity: ActivityLog,
    private readonly presenter: PassportPresenter,
    private readonly transactions: TransactionRunner,
  ) {}

  /** The previous version stays public until this transaction commits. */
  publish(actor: Actor, id: string): Promise<PassportDetail> {
    const { workspaceId } = actor;
    return this.transactions.run(async () => {
      const passport = await this.passports.lock(workspaceId, id);
      if (!passport) throw notFound('passport');
      const { latest, product } = passport;
      transition(latest.status, 'publish');

      const references = await this.passports.references(workspaceId);
      const snapshot = buildPublicSnapshot({
        template: latest.template,
        content: latest.content,
        publicFields: latest.publicFields,
        product,
        ...references,
      });
      await this.passports.publish(passport, latest.id, snapshot, actor.reference);

      // The catalogue shows the composition of the last publication of the whole product.
      const composition = latest.content['fiberComposition'];
      if (!passport.variantId && isCompositionList(composition)) {
        await this.products.replaceComposition(workspaceId, product.id, composition);
      }
      await this.activity.record(actor, {
        event: 'passport.published',
        entityType: 'passport',
        entityId: id,
        version: latest.versionNumber,
        details: { name: product.name, reference: passport.reference },
      });
      return this.presenter.detail(workspaceId, (await this.passports.find(workspaceId, id))!);
    });
  }

  archive(actor: Actor, id: string): Promise<PassportDetail> {
    const { workspaceId } = actor;
    return this.transactions.run(async () => {
      const passport = await this.passports.lock(workspaceId, id);
      if (!passport) throw notFound('passport');
      if (!passport.published) {
        throw ruleViolation('not_published', 'El pasaporte no tiene una versión publicada.');
      }
      await this.passports.archive(passport, actor.reference);
      await this.activity.record(actor, {
        event: 'passport.archived',
        entityType: 'passport',
        entityId: id,
        version: passport.published.versionNumber,
        details: { name: passport.product.name },
      });
      return this.presenter.detail(workspaceId, (await this.passports.find(workspaceId, id))!);
    });
  }
}
