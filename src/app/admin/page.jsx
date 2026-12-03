import React, { Suspense } from 'react';
import { AdminEntryWorkspace } from '@/components/admin/AdminEntryWorkspace';

export const metadata = {
  title: 'Daily Input — Backend',
  description: 'Enter daily floor production across Lines A, B, C, and D.',
};

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <AdminEntryWorkspace />
    </Suspense>
  );
}
