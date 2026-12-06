"use client";

import React, { useState, useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { useKpiData } from '@/utils/useKpiData';
import {
  DailyPerformanceChart,
  IncomeVsCostChart,
  MonthlyProfitBarChart,
} from '@/components/dashboard/DashboardCharts';
import { MonthComparisonChart } from '@/components/dashboard/MonthComparisonChart';
import { SystemIntelligenceCards } from '@/components/dashboard/SystemIntelligenceCards';
import { AnalyticsSkeleton } from '@/components/ui/Skeletons';
import { cn } from '@/components/layout/Sidebar';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';

export default function Analytics() {
  const [activeTab, setActiveTab] = useState('analytics');
  const { stats, lines, dailyTrends, insights, loading, error } = useKpiData();

  const periodSubtitle = useMemo(() => {
    const latest = dailyTrends?.length > 0 ? dailyTrends[dailyTrends.length - 1]?.date : null;
    if (!latest) return 'Monthly trends and charts';
    try {
      return `${format(parseISO(latest), 'MMMM yyyy')} trends`;
    } catch {
      return 'Monthly trends and charts';
    }
  }, [dailyTrends]);

  if (loading) {
    return <AnalyticsSkeleton />;
  }

  if (error) {
    return (
      <div className="mt-12 rounded-2xl bg-[var(--color-danger)]/12 p-5 text-center text-sm font-medium text-[var(--color-danger-text)]">
        Could not load analytics: {error}
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Page Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-3 px-0.5 sm:px-0">
        <div className="text-center md:text-left">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--color-text-main)]">
            {activeTab === 'analytics' ? 'Analytics' : 'Insights'}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-0.5">
            {activeTab === 'analytics'
              ? periodSubtitle
              : 'Key numbers and line notes from active production data'}
          </p>
        </div>

        {/* 2-Tab Switcher */}
        <div className="inline-grid grid-cols-2 gap-1 p-1 w-full md:w-auto md:min-w-[240px] bg-[var(--color-bg-card)] rounded-xl shadow-sm select-none">
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={cn(
              'relative overflow-hidden py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer outline-none text-center whitespace-nowrap',
              activeTab === 'analytics'
                ? 'bg-[var(--color-primary)] text-[var(--color-on-primary,white)] shadow-xs'
                : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface)]'
            )}
          >
            <WinterSnowCap size="tab" seed="analytics-tab-charts" variant={0} />
            Analytics
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('intelligence')}
            className={cn(
              'relative overflow-hidden py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer outline-none text-center whitespace-nowrap',
              activeTab === 'intelligence'
                ? 'bg-[var(--color-primary)] text-[var(--color-on-primary,white)] shadow-xs'
                : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface)]'
            )}
          >
            <WinterSnowCap size="tab" seed="analytics-tab-insights" variant={3} />
            Insights
          </button>
        </div>
      </header>

      {/* Tab 1: Charts */}
      {activeTab === 'analytics' && (
        <div className="space-y-4 sm:space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:gap-6">
            <IncomeVsCostChart data={dailyTrends} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            <DailyPerformanceChart data={dailyTrends} />
            <MonthlyProfitBarChart data={dailyTrends} />
          </div>

          <MonthComparisonChart />
        </div>
      )}

      {/* Tab 2: Clean Operational Takeaways */}
      {activeTab === 'intelligence' && (
        <SystemIntelligenceCards
          stats={stats}
          lines={lines}
          dailyTrends={dailyTrends}
          insights={insights}
        />
      )}
    </div>
  );
}
