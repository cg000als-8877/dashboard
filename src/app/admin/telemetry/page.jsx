import React, { Suspense } from 'react';
import { AdminTelemetryWorkspace } from '@/components/admin/AdminTelemetryWorkspace';

export const metadata = {
  title: 'Line Telemetry — Backend',
  description: 'Inspect sheet telemetry per line and tap any day to edit inputs.',
};

export default function AdminTelemetryPage() {
  return (
    <Suspense fallback={null}>
      <AdminTelemetryWorkspace />
    </Suspense>
  );
}
