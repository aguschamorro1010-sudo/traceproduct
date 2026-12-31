import { ruleViolation } from './errors.js';

export const passportStatuses = [
  'draft',
  'in_review',
  'approved',
  'published',
  'archived',
] as const;
export type PassportStatus = (typeof passportStatuses)[number];

export const passportActions = [
  'submit_review',
  'approve',
  'request_changes',
  'publish',
  'archive',
] as const;
export type PassportAction = (typeof passportActions)[number];

/**
 * "Requires changes" is a transition, not a state: the same unpublished version goes back
 * to draft with a note. Editing a published version starts a new version instead.
 */
const transitions: Record<PassportAction, Partial<Record<PassportStatus, PassportStatus>>> = {
  submit_review: { draft: 'in_review' },
  approve: { in_review: 'approved' },
  request_changes: { in_review: 'draft', approved: 'draft' },
  publish: { approved: 'published' },
  archive: { published: 'archived' },
};

export function transition(from: PassportStatus, action: PassportAction): PassportStatus {
  const next = transitions[action][from];
  if (!next) {
    throw ruleViolation(
      'invalid_transition',
      `La acción «${action}» no está disponible para una versión en estado «${from}».`,
      { from, action },
    );
  }
  return next;
}

export const isOpenStatus = (status: PassportStatus): boolean =>
  status === 'draft' || status === 'in_review' || status === 'approved';
