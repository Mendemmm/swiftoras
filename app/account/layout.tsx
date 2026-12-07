import type { ReactNode } from 'react';
import { WorkspaceShell } from '../ui/workspace-shell';

export default function AccountLayout({ children }: { children: ReactNode }) {
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
