import type { ReactNode } from 'react';
import { WorkspaceHeader } from './workspace-header';

export function WorkspaceShell({ children }: { children: ReactNode }) {
  return (
    <div className="workspace-shell">
      <WorkspaceHeader />
      {children}
    </div>
  );
}
