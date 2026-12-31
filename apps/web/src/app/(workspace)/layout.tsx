import { Suspense, type ReactNode } from 'react';
import { Providers } from '@/components/providers';
import { WorkspaceShell } from '@/components/workspace-shell';

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <WorkspaceShell>
        <Suspense>{children}</Suspense>
      </WorkspaceShell>
    </Providers>
  );
}
