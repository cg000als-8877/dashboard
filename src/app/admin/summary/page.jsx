import React from 'react';
import { AdminSummaryWorkspace } from '@/components/admin/AdminSummaryWorkspace';

export const metadata = {
  title: 'Overall Summary — Backend',
  description: 'Overall monthly costing summary matching Home dashboard and OVERALL sheet.',
};

export default function AdminSummaryPage() {
  return <AdminSummaryWorkspace />;
}
