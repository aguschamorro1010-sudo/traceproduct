import type { Job } from '@traceproduct/contracts';
import { Badge, type IconName, type Tone } from '@traceproduct/ui';

const states: Record<Job['status'], { tone: Tone; icon: IconName; label: string }> = {
  queued: { tone: 'neutral', icon: 'clock', label: 'En cola' },
  processing: { tone: 'info', icon: 'history', label: 'En curso' },
  waiting: { tone: 'warning', icon: 'clock', label: 'En espera' },
  completed: { tone: 'success', icon: 'checkCircle', label: 'Completado' },
  failed: { tone: 'danger', icon: 'warning', label: 'Fallido' },
};

export const isActive = (status: Job['status']): boolean =>
  status === 'queued' || status === 'processing' || status === 'waiting';

export function JobBadge({ status }: { status: Job['status'] }) {
  const { tone, icon, label } = states[status];
  return (
    <Badge tone={tone} icon={icon}>
      {label}
    </Badge>
  );
}
