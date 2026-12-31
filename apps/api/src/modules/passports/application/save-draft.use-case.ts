import type { DraftResult, SaveDraftInput } from '@traceproduct/contracts';
import type { TransactionRunner } from '@traceproduct/database';
import {
  canonicalJson,
  conflict,
  isStructuralIssue,
  notFound,
  resolvePublicFields,
  ruleViolation,
} from '@traceproduct/domain';
import type { Actor } from '../../../shared/actor.js';
import type { ActivityLog } from '../../activity/domain/activity-log.js';
import type { PassportRepository } from '../domain/passport.repository.js';
import { validateVersion, type PassportPresenter } from './passport-presenter.js';

export class SaveDraft {
  constructor(
    private readonly passports: PassportRepository,
    private readonly activity: ActivityLog,
    private readonly presenter: PassportPresenter,
    private readonly transactions: TransactionRunner,
  ) {}

  execute(actor: Actor, id: string, input: SaveDraftInput): Promise<DraftResult> {
    const { workspaceId } = actor;
    return this.transactions.run(async () => {
      const passport = await this.passports.lock(workspaceId, id);
      if (!passport) throw notFound('passport');
      const { latest } = passport;
      if (latest.status !== 'draft') {
        throw ruleViolation(
          'passport_not_editable',
          'Esta versión ya no está en borrador. Solicita cambios o crea una nueva versión.',
          { status: latest.status, versionNumber: latest.versionNumber },
        );
      }

      const { template } = latest;
      const known = new Set(template.fields.map((field) => field.key));
      const draft = {
        content: input.content,
        publicFields: resolvePublicFields(template, input.publicFields),
        fieldSources: Object.fromEntries(
          Object.entries(input.fieldSources).filter(([key, source]) => known.has(key) && source),
        ),
      };
      const references = await this.passports.references(workspaceId);
      const rejected = validateVersion(
        { template, content: draft.content },
        references,
      ).invalid.filter(isStructuralIssue);
      if (rejected.length > 0) {
        throw ruleViolation('invalid_content', 'Hay datos que no se pueden guardar.', {
          issues: rejected,
        });
      }

      const saved = await this.passports.saveDraft(
        latest.id,
        input.expectedRevision,
        draft,
        actor.reference,
      );
      if (!saved) {
        throw conflict(
          'revision_conflict',
          'Otra persona guardó una versión más reciente de este borrador.',
          {
            expectedRevision: input.expectedRevision,
            currentRevision: latest.revision,
            current: await this.presenter.draft(workspaceId, latest),
          },
        );
      }
      await this.passports.linkDocuments(
        latest.id,
        (draft.content['documents'] as string[] | undefined) ?? [],
      );
      await this.activity.recordEdit(actor, {
        event: 'passport.draft_updated',
        entityType: 'passport',
        entityId: id,
        version: latest.versionNumber,
        details: { name: passport.product.name },
        fields: [...known].filter(
          (key) => canonicalJson(latest.content[key]) !== canonicalJson(draft.content[key]),
        ),
      });
      return this.presenter.draft(
        workspaceId,
        (await this.passports.find(workspaceId, id))!.latest,
      );
    });
  }
}
