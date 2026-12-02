"use client";

import React, { use } from 'react';
import { ArchiveMonthView } from '@/components/dashboard/ArchiveMonthView';

export default function ArchiveMonthPage({ params }) {
  const { month } = use(params);

  return (
    <div className="relative scroll-smooth">
      <ArchiveMonthView month={month} />
    </div>
  );
}
