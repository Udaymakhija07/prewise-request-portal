import type { Metadata } from 'next';
import { AppShell } from '@/components/app-shell';
import { PortalProvider } from '@/components/portal-context';
import './globals.css';

export const metadata: Metadata = {
  title: 'Prewise Flow · Request & Approval Governance Portal',
  description:
    'Controlled request workflow system with RBAC, centralized state machine, Zod validation, structured LLM intake extraction, and tamper-evident audit logging.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <PortalProvider>
          <AppShell>{children}</AppShell>
        </PortalProvider>
      </body>
    </html>
  );
}
