'use client';

import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { UploadDialog } from '@/components/media/UploadDialog';

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 flex flex-col overflow-hidden">
        <Header />
        <div className="flex-1 overflow-auto p-6">
          {children}
        </div>
      </main>

      {/* Modals and dialogs */}
      <UploadDialog />
    </div>
  );
}
