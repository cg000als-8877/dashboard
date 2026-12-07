"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine,
  Tooltip,
} from 'recharts';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';
import { useKpiData } from '@/utils/useKpiData';

function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

const DEFAULT_MONTHS = [
  { id: 'live', name: 'Current month (Live)', short: 'Current' },
  { id: '2026-10', name: 'October 2026', short: 'Oct' },
  { id: '2026-09', name: 'September 2026', short: 'Sep' },
  { id: '2026-08', name: 'August 2026', short: 'Aug' },
];

const METRICS = [
  { id: 'profit', label: 'Net' },
  { id: 'income', label: 'Income' },
  { id: 'cost', label: 'Cost' },
  { id: 'production', label: 'Output' },
];

const VIEW_MODES = [
  { id: 'daily', label: 'Daily' },
  { id: 'cumulative', label: 'Cumulative' },
  { id: 'totals', label: 'Totals' },
];

function formatCompactMonth(meta) {
  const raw = meta?.name || '';
  const parts = raw.replace(/\s*\(Live\)/i, '').trim().split(/\s+/);
  if (parts.length >= 2 && /^\d{4}$/.test(parts[1])) {
    return `${parts[0].slice(0, 3)} '${parts[1].slice(2)}`;
  }
  return meta?.short || raw || 'Month';
}

function formatMetricVal(val, metricId) {
  if (val === null || val === undefined || isNaN(val)) return '0';
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : val > 0 && metricId === 'profit' ? '+' : '';

  if (metricId === 'production') {
    if (abs >= 1000000) return `${(val / 1000000).toFixed(1)}M pcs`;
    if (abs >= 1000) return `${Math.round(val / 1000)}k pcs`;
    return `${Math.round(val).toLocaleString()} pcs`;
  }

  if (abs >= 10000000) return `${sign}BDT ${(abs / 10000000).toFixed(2)} Cr`;
  if (abs >= 100000) return `${sign}BDT ${(abs / 100000).toFixed(1)} Lac`;
  if (abs >= 1000) return `${sign}BDT ${Math.round(abs / 1000)}k`;
  return `${sign}BDT ${Math.round(abs).toLocaleString()}`;
}

export function MonthComparisonChart() {
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [availableMonths, setAvailableMonths] = useState(DEFAULT_MONTHS);
  const [month1, setMonth1] = useState('live');
  const [month2, setMonth2] = useState('2026-09');
  const [activeMetric, setActiveMetric] = useState('profit');
  const [viewMode, setViewMode] = useState('daily');

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 0);
    const checkMobile = () => setIsMobile(window.innerWidth < 640);
    checkMobile();
    window.addEventListener('resize', checkMobile);

    fetch('/api/archive')
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.months) && data.months.length > 0) {
          const fetched = data.months.map((m) => ({
            id: m.isRunning ? 'live' : m.id,
            name: m.name + (m.isRunning ? ' (Live)' : ''),
            short: m.name.split(' ')[0],
          }));
          const seen = new Set();
          const merged = [...fetched, ...DEFAULT_MONTHS].filter((m) => {
            if (seen.has(m.id)) return false;
            seen.add(m.id);
            return true;
          });
          setAvailableMonths(merged);
        }
      })
      .catch(() => {});

    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', checkMobile);
    };
  }, []);

  const m1Payload = useKpiData(month1);
  const m2Payload = useKpiData(month2);

  const m1Meta = availableMonths.find((m) => m.id === month1) || {
    name: 'Month A',
    short: 'Month A',
  };
  const m2Meta = availableMonths.find((m) => m.id === month2) || {
    name: 'Month B',
    short: 'Month B',
  };

  const {
    chartData,
    totalsData,
    m1Total,
    m2Total,
    varianceDiff,
    m1PacedTotal,
    m2PacedTotal,
    pacedDaysLimit,
  } = useMemo(() => {
    const trends1 = m1Payload?.dailyTrends || [];
    const trends2 = m2Payload?.dailyTrends || [];
    const stats1 = m1Payload?.stats;
    const stats2 = m2Payload?.stats;

    const map1 = {};
    trends1.forEach((d) => {
      const dayNum = parseInt(d.date.split('-')[2], 10);
      if (!isNaN(dayNum)) map1[dayNum] = d;
    });

    const map2 = {};
    trends2.forEach((d) => {
      const dayNum = parseInt(d.date.split('-')[2], 10);
      if (!isNaN(dayNum)) map2[dayNum] = d;
    });

    const maxDay1 = trends1.length > 0 ? Math.max(...Object.keys(map1).map(Number)) : 0;
    const maxDay2 = trends2.length > 0 ? Math.max(...Object.keys(map2).map(Number)) : 0;
    const maxDayOverall = Math.max(maxDay1, maxDay2, 30);

    let cum1 = 0;
    let cum2 = 0;
    const dailyPoints = [];

    const matchedDays = Math.min(maxDay1 > 0 ? maxDay1 : 1, maxDay2 > 0 ? maxDay2 : 1);
    let pacedSum1 = 0;
    let pacedSum2 = 0;

    for (let day = 1; day <= maxDayOverall; day++) {
      const d1 = map1[day];
      const d2 = map2[day];

      const rawVal1 = d1 ? d1[activeMetric] || 0 : null;
      const rawVal2 = d2 ? d2[activeMetric] || 0 : null;

      if (rawVal1 !== null) cum1 += rawVal1;
      if (rawVal2 !== null) cum2 += rawVal2;

      if (day <= matchedDays) {
        if (rawVal1 !== null) pacedSum1 += rawVal1;
        if (rawVal2 !== null) pacedSum2 += rawVal2;
      }

      dailyPoints.push({
        day,
        val1Daily: day <= maxDay1 ? rawVal1 ?? 0 : null,
        val2Daily: day <= maxDay2 ? rawVal2 ?? 0 : null,
        val1Cum: day <= maxDay1 ? cum1 : null,
        val2Cum: day <= maxDay2 ? cum2 : null,
      });
    }

    const totalsPoints = [
      { category: 'Net', val1: stats1?.netProfit ?? 0, val2: stats2?.netProfit ?? 0 },
      { category: 'Income', val1: stats1?.totalIncome ?? 0, val2: stats2?.totalIncome ?? 0 },
      { category: 'Cost', val1: stats1?.totalCost ?? 0, val2: stats2?.totalCost ?? 0 },
      { category: 'Output', val1: stats1?.totalProduction ?? 0, val2: stats2?.totalProduction ?? 0 },
    ];

    let tot1 = 0;
    let tot2 = 0;
    if (activeMetric === 'profit') {
      tot1 = stats1?.netProfit ?? 0;
      tot2 = stats2?.netProfit ?? 0;
    } else if (activeMetric === 'income') {
      tot1 = stats1?.totalIncome ?? 0;
      tot2 = stats2?.totalIncome ?? 0;
    } else if (activeMetric === 'cost') {
      tot1 = stats1?.totalCost ?? 0;
      tot2 = stats2?.totalCost ?? 0;
    } else if (activeMetric === 'production') {
      tot1 = stats1?.totalProduction ?? 0;
      tot2 = stats2?.totalProduction ?? 0;
    }

    return {
      chartData: dailyPoints,
      totalsData: totalsPoints,
      m1Total: tot1,
      m2Total: tot2,
      varianceDiff: tot1 - tot2,
      m1PacedTotal: pacedSum1,
      m2PacedTotal: pacedSum2,
      pacedDaysLimit: matchedDays,
    };
  }, [m1Payload, m2Payload, activeMetric]);

  const color1 = 'var(--color-primary)';
  const color2 = 'var(--color-warning, #F59E0B)';

  const isDiffGood = activeMetric === 'cost' ? varianceDiff <= 0 : varianceDiff >= 0;

  return (
    <section className="relative rounded-2xl bg-[var(--color-bg-card)] p-4 sm:p-5 md:p-6 shadow-sm space-y-4">
      <WinterSnowCap placement="rim" seed="month-comparison-card" variant={3} />

      {/* Header + Unified Side-by-Side Series Pickers */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm sm:text-base font-semibold text-[var(--color-text-main)]">
            Month comparison
          </h2>
          <span className="text-[11px] font-medium text-[var(--color-text-muted)] lg:hidden">
            {m1Meta.short} vs {m2Meta.short}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 w-full lg:w-auto lg:min-w-[360px]">
          {[
            {
              key: 'a',
              tag: 'A',
              value: month1,
              onChange: setMonth1,
              meta: m1Meta,
              color: color1,
              ariaLabel: 'Select Month A',
            },
            {
              key: 'b',
              tag: 'B',
              value: month2,
              onChange: setMonth2,
              meta: m2Meta,
              color: color2,
              ariaLabel: 'Select Month B',
            },
          ].map((picker) => (
            <label
              key={picker.key}
              className="relative flex items-center gap-2 bg-[var(--color-surface)] hover:bg-[var(--color-bg-card-hover)] transition-colors px-2.5 sm:px-3 py-2 rounded-xl text-xs cursor-pointer"
            >
              <span
                className="w-2.5 h-1 rounded-xs shrink-0"
                style={{ backgroundColor: picker.color }}
                aria-hidden="true"
              />
              <span className="text-[11px] font-medium text-[var(--color-text-muted)] shrink-0">
                {picker.tag}
              </span>
              <span className="font-semibold text-[var(--color-text-main)] truncate min-w-0 flex-1">
                <span className="sm:hidden">{formatCompactMonth(picker.meta)}</span>
                <span className="hidden sm:inline">{picker.meta.name}</span>
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--color-text-muted)] pointer-events-none shrink-0" />
              <select
                value={picker.value}
                onChange={(e) => picker.onChange(e.target.value)}
                aria-label={picker.ariaLabel}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              >
                {availableMonths.map((m) => (
                  <option
                    key={m.id}
                    value={m.id}
                    className="bg-[var(--color-bg-card)] text-[var(--color-text-main)]"
                  >
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </div>

      {/* Primary Metric Tabs & Quiet View Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="grid grid-cols-4 gap-1 bg-[var(--color-surface)] p-1 rounded-xl w-full sm:w-auto">
          {METRICS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveMetric(m.id)}
              className={cn(
                'px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer select-none text-center whitespace-nowrap',
                activeMetric === m.id
                  ? 'bg-[var(--color-bg-card)] text-[var(--color-primary)] shadow-xs'
                  : 'bg-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]'
              )}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-1 bg-[var(--color-surface)]/55 p-1 rounded-xl w-full sm:w-auto">
          {VIEW_MODES.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setViewMode(v.id)}
              className={cn(
                'px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer select-none text-center whitespace-nowrap',
                viewMode === v.id
                  ? 'bg-[var(--color-bg-card)]/90 text-[var(--color-text-main)] font-semibold shadow-xs'
                  : 'bg-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]'
              )}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Unboxed Quiet Comparison Figures */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-3 py-1">
        <div>
          <div className="flex items-center gap-1.5">
            <span
              className="w-2 h-1 rounded-xs shrink-0"
              style={{ backgroundColor: color1 }}
              aria-hidden="true"
            />
            <p className="text-[11px] font-medium text-[var(--color-text-muted)] truncate">
              {m1Meta.short} total
            </p>
          </div>
          <p className="text-sm sm:text-base font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5 truncate">
            {formatMetricVal(m1Total, activeMetric)}
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
            {m1Payload?.stats?.workingDays || 0} days
          </p>
        </div>

        <div>
          <div className="flex items-center gap-1.5">
            <span
              className="w-2 h-1 rounded-xs shrink-0"
              style={{ backgroundColor: color2 }}
              aria-hidden="true"
            />
            <p className="text-[11px] font-medium text-[var(--color-text-muted)] truncate">
              {m2Meta.short} total
            </p>
          </div>
          <p className="text-sm sm:text-base font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5 truncate">
            {formatMetricVal(m2Total, activeMetric)}
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
            {m2Payload?.stats?.workingDays || 0} days
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
            Difference
          </p>
          <p
            className={cn(
              'text-sm sm:text-base font-semibold tabular-nums mt-0.5 truncate',
              isDiffGood
                ? 'text-[var(--color-success-text)]'
                : 'text-[var(--color-danger-text)]'
            )}
          >
            {formatMetricVal(varianceDiff, activeMetric)}
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">Full period gap</p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
            First {pacedDaysLimit}d pace
          </p>
          <p className="text-sm sm:text-base font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5 truncate">
            {formatMetricVal(m1PacedTotal, activeMetric)}
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums mt-0.5 truncate">
            vs {formatMetricVal(m2PacedTotal, activeMetric)}
          </p>
        </div>
      </div>

      {/* Chart Area */}
      <div className="w-full h-[260px] sm:h-[320px] min-h-[210px] min-w-0 relative z-10 outline-none select-none [&_*]:outline-none [-webkit-tap-highlight-color:transparent]">
        {!mounted ? (
          <div className="w-full h-full flex items-center justify-center bg-[var(--color-surface)] rounded-xl">
            <span className="text-xs font-medium text-[var(--color-text-muted)]">
              Loading chart
            </span>
          </div>
        ) : viewMode === 'totals' ? (
          <ResponsiveContainer width="100%" height="100%" debounce={50} style={{ outline: 'none' }}>
            <BarChart
              accessibilityLayer={false}
              style={{ outline: 'none' }}
              data={totalsData}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="4 4"
                stroke="var(--color-border)"
                vertical={false}
                opacity={0.45}
              />
              <XAxis
                dataKey="category"
                stroke="var(--color-border)"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: 'var(--color-text-muted)', fontWeight: 500 }}
                dy={6}
              />
              <YAxis
                width={42}
                stroke="var(--color-border)"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: 'var(--color-text-muted)', fontWeight: 500 }}
                tickFormatter={(val) => {
                  if (Math.abs(val) >= 1000000) return `${Math.round(val / 1000000)}M`;
                  if (Math.abs(val) >= 1000) return `${Math.round(val / 1000)}k`;
                  return val;
                }}
              />
              <Tooltip
                cursor={{ fill: 'var(--color-surface)', opacity: 0.4 }}
                contentStyle={{
                  backgroundColor: 'var(--color-bg-card)',
                  border: 'none',
                  borderRadius: '10px',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.22)',
                  padding: '8px 12px',
                }}
                itemStyle={{ fontSize: '12px', fontWeight: 600 }}
                labelStyle={{
                  color: 'var(--color-text-muted)',
                  marginBottom: '4px',
                  fontSize: '11px',
                  fontWeight: 600,
                }}
                formatter={(val, name, item) => [
                  formatMetricVal(
                    val,
                    item?.payload?.category === 'Output' ? 'production' : 'profit'
                  ),
                  name,
                ]}
              />
              <Bar
                dataKey="val1"
                name={m1Meta.name}
                fill={color1}
                radius={[4, 4, 0, 0]}
                isAnimationActive={!isMobile}
              />
              <Bar
                dataKey="val2"
                name={m2Meta.name}
                fill={color2}
                radius={[4, 4, 0, 0]}
                isAnimationActive={!isMobile}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%" debounce={50} style={{ outline: 'none' }}>
            <AreaChart
              accessibilityLayer={false}
              style={{ outline: 'none' }}
              data={chartData}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="cmpGradM1" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color1} stopOpacity={0.2} />
                  <stop offset="95%" stopColor={color1} stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="cmpGradM2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color2} stopOpacity={0.14} />
                  <stop offset="95%" stopColor={color2} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="4 4"
                stroke="var(--color-border)"
                vertical={false}
                opacity={0.45}
              />
              {activeMetric === 'profit' && (
                <ReferenceLine
                  y={0}
                  stroke="var(--color-text-muted)"
                  strokeOpacity={0.3}
                  strokeDasharray="3 3"
                />
              )}
              <XAxis
                dataKey="day"
                stroke="var(--color-border)"
                tickLine={false}
                axisLine={false}
                interval={isMobile ? 3 : 2}
                tick={{ fontSize: 10, fill: 'var(--color-text-muted)', fontWeight: 500 }}
                tickFormatter={(d) => `${d}`}
                dy={6}
              />
              <YAxis
                width={42}
                stroke="var(--color-border)"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: 'var(--color-text-muted)', fontWeight: 500 }}
                tickFormatter={(val) => {
                  if (Math.abs(val) >= 1000000) return `${Math.round(val / 1000000)}M`;
                  if (Math.abs(val) >= 1000) return `${Math.round(val / 1000)}k`;
                  return val;
                }}
              />
              <Tooltip
                cursor={{ stroke: 'var(--color-border)', strokeWidth: 1, strokeDasharray: '4 4' }}
                contentStyle={{
                  backgroundColor: 'var(--color-bg-card)',
                  border: 'none',
                  borderRadius: '10px',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.22)',
                  padding: '8px 12px',
                }}
                itemStyle={{ fontSize: '12px', fontWeight: 600 }}
                labelStyle={{
                  color: 'var(--color-text-muted)',
                  marginBottom: '4px',
                  fontSize: '11px',
                  fontWeight: 600,
                }}
                formatter={(val, name) => [formatMetricVal(val, activeMetric), name]}
                labelFormatter={(label) => `Day ${label}`}
              />
              <Area
                type="monotone"
                dataKey={viewMode === 'cumulative' ? 'val1Cum' : 'val1Daily'}
                name={m1Meta.name}
                stroke={color1}
                strokeWidth={isMobile ? 1.75 : 2.25}
                fillOpacity={1}
                fill="url(#cmpGradM1)"
                connectNulls={false}
                isAnimationActive={!isMobile}
                activeDot={false}
              />
              <Area
                type="monotone"
                dataKey={viewMode === 'cumulative' ? 'val2Cum' : 'val2Daily'}
                name={m2Meta.name}
                stroke={color2}
                strokeWidth={isMobile ? 1.5 : 1.75}
                strokeOpacity={0.85}
                fillOpacity={1}
                fill="url(#cmpGradM2)"
                connectNulls={false}
                isAnimationActive={!isMobile}
                activeDot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
