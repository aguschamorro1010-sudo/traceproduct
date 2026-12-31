import type { PassportDetail } from '@traceproduct/contracts';
import type { TransactionRunner } from '@traceproduct/database';
import { notFound, ruleViolation, transition } from '@traceproduct/domain';
import type { Actor } from '../../../shared/actor.js';
import type { ActivityLog } from '../../activity/domain/activity-log.js';
import type { PassportRepository } from '../domain/passport.repository.js';
import { validateVersion, type PassportPresenter } from './passport-presenter.js';

const events = {
  submit_review: 'passport.review_requested',
  approve: 'passport.approved',
  request_changes: 'passport.changes_requested',
} as const;

export class ReviewPassport {
  constructor(
    private readonly passports: PassportRepository,
    private readonly activity: ActivityLog,
    private readonly presenter: PassportPresenter,
    private readonly transactions: TransactionRunner,
  ) {}

  execute(
    actor: Actor,
    id: string,
    action: keyof typeof events,
    note: string | null = null,
  ): Promise<PassportDetail> {
    const { workspaceId } = actor;
    return this.transactions.run(async () => {
      const passport = await this.passports.lock(workspaceId, id);
      if (!passport) throw notFound('passport');
      const { latest } = passport;
      const status = transition(latest.status, action) as 'draft' | 'in_review' | 'approved';
      if (action !== 'request_changes') {
        const { invalid, missing } = validateVersion(
          latest,
          await this.passports.references(workspaceId),
        );
        if (invalid.length + missing.length > 0) {
          throw ruleViolation(
            'passport_incomplete',
            'Completa los campos señalados antes de continuar.',
            { issues: [...missing, ...invalid] },
          );
        }
      }
      await this.passports.changeStatus(
        latest.id,
        {
          status,
          reviewNote: action === 'request_changes' ? note : null,
          reviewedBy: action === 'approve' ? actor.reference : null,
        },
        actor.reference,
      );
      await this.activity.record(actor, {
        event: events[action],
        entityType: 'passport',
        entityId: id,
        version: latest.versionNumber,
        details: { name: passport.product.name, ...(note ? { note } : {}) },
      });
      return this.presenter.detail(workspaceId, (await this.passports.find(workspaceId, id))!);
    });
  }
}
