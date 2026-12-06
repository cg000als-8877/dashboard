"use client";

import React, { useState, useMemo } from 'react';
import { cn } from '@/components/layout/Sidebar';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'finance', label: 'Finance' },
  { id: 'lines', label: 'Lines' },
  { id: 'production', label: 'Output' },
];

function toTitleCase(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function formatLineLabel(name) {
  return String(name || '')
    .replace(/^LINE\s*([A-D])/i, (_, ch) => `Line ${ch.toUpperCase()}`)
    .trim();
}

function buildTakeawaysFromMetrics(stats, lines, dailyTrends) {
  const activeLines = (lines || []).filter(
    (l) => (l.totalProduction || 0) > 0 || (l.totalCost || 0) > 0
  );

  const items = [];
  const totalCost = Math.round(stats.totalCost || 0);
  const totalIncome = Math.round(stats.totalIncome || 0);
  const netProfit = Math.round(stats.netProfit || 0);
  const workingDays = stats.workingDays || 0;
  const avgDailyProfit = Math.round(stats.averageDailyProfit || 0);
  const totalProd = Math.round(stats.totalProduction || 0);

  // 1. Overall balance
  items.push({
    id: 'net-balance',
    category: 'finance',
    label: netProfit >= 0 ? 'Net profit' : 'Net loss',
    value: `${netProfit >= 0 ? '+BDT ' : '-BDT '}${Math.abs(netProfit).toLocaleString()}`,
    tone: netProfit >= 0 ? 'success' : 'danger',
    note: `BDT ${totalIncome.toLocaleString()} income against BDT ${totalCost.toLocaleString()} cost`,
  });

  // 2. Daily run rate
  items.push({
    id: 'daily-rate',
    category: 'finance',
    label: avgDailyProfit >= 0 ? 'Daily profit average' : 'Daily loss average',
    value: `${avgDailyProfit >= 0 ? '+BDT ' : '-BDT '}${Math.abs(avgDailyProfit).toLocaleString()} / day`,
    tone: avgDailyProfit >= 0 ? 'success' : 'danger',
    note: `Across ${workingDays} active ${workingDays === 1 ? 'day' : 'days'}`,
  });

  // 3. Cost recovery ratio
  const recoveryPct = totalCost > 0 ? (totalIncome / totalCost) * 100 : 0;
  items.push({
    id: 'recovery-rate',
    category: 'finance',
    label: 'Cost recovery',
    value: `${recoveryPct.toFixed(1)}%`,
    tone: recoveryPct >= 100 ? 'success' : 'warning',
    note:
      recoveryPct >= 100
        ? 'Revenue covers full operating cost'
        : `${Math.max(0, 100 - recoveryPct).toFixed(1)}% below breakeven`,
  });

  if (activeLines.length > 0) {
    // 4. Highest output line
    const byProd = [...activeLines].sort(
      (a, b) => (b.totalProduction || 0) - (a.totalProduction || 0)
    );
    const topProdLine = byProd[0];
    const prodShare = totalProd > 0 ? Math.round(((topProdLine.totalProduction || 0) / totalProd) * 100) : 0;
    items.push({
      id: 'top-volume',
      category: 'production',
      label: 'Top volume line',
      value: `${formatLineLabel(topProdLine.name)} (${Math.round(topProdLine.totalProduction || 0).toLocaleString()} pcs)`,
      tone: 'primary',
      note: `${toTitleCase(topProdLine.item || 'Active')} accounts for ${prodShare}% of factory output`,
    });

    // 5. Highest deficit or highest profit line
    const byProfit = [...activeLines].sort((a, b) => (a.netProfit || 0) - (b.netProfit || 0));
    const lowestProfitLine = byProfit[0];
    if ((lowestProfitLine.netProfit || 0) < 0) {
      const rec =
        lowestProfitLine.totalCost > 0
          ? ((lowestProfitLine.totalIncome / lowestProfitLine.totalCost) * 100).toFixed(1)
          : '0.0';
      items.push({
        id: 'largest-loss',
        category: 'lines',
        label: 'Largest loss line',
        value: `${formatLineLabel(lowestProfitLine.name)} (-BDT ${Math.abs(Math.round(lowestProfitLine.netProfit || 0)).toLocaleString()})`,
        tone: 'danger',
        note: `${toTitleCase(lowestProfitLine.item || 'Active')} at ${rec}% cost recovery`,
      });
    } else {
      const bestLine = byProfit[byProfit.length - 1];
      items.push({
        id: 'top-profit-line',
        category: 'lines',
        label: 'Top earning line',
        value: `${formatLineLabel(bestLine.name)} (+BDT ${Math.round(bestLine.netProfit || 0).toLocaleString()})`,
        tone: 'success',
        note: `${toTitleCase(bestLine.item || 'Active')} leads net profit`,
      });
    }

    // 6. Highest cost concentration
    const byCost = [...activeLines].sort((a, b) => (b.totalCost || 0) - (a.totalCost || 0));
    const topCostLine = byCost[0];
    const costShare = totalCost > 0 ? Math.round(((topCostLine.totalCost || 0) / totalCost) * 100) : 0;
    items.push({
      id: 'cost-share',
      category: 'finance',
      label: 'Highest cost line',
      value: `${formatLineLabel(topCostLine.name)} (BDT ${Math.round(topCostLine.totalCost || 0).toLocaleString()})`,
      tone: 'warning',
      note: `${costShare}% of total factory expenditure`,
    });

    // 7. CM rate spread across active lines
    const withCm = activeLines.filter((l) => parseFloat(l.averageCm || 0) > 0);
    if (withCm.length > 0) {
      const byCm = [...withCm].sort(
        (a, b) => parseFloat(b.averageCm || 0) - parseFloat(a.averageCm || 0)
      );
      const bestCm = byCm[0];
      const lowCm = byCm[byCm.length - 1];
      items.push({
        id: 'cm-spread',
        category: 'lines',
        label: 'Highest CM rate',
        value: `BDT ${Math.round(parseFloat(bestCm.averageCm || 0)).toLocaleString()} / dzn`,
        tone: 'success',
        note:
          byCm.length > 1 && bestCm.id !== lowCm.id
            ? `${formatLineLabel(bestCm.name)} vs BDT ${Math.round(parseFloat(lowCm.averageCm || 0)).toLocaleString()}/dzn on ${formatLineLabel(lowCm.name)}`
            : `On ${formatLineLabel(bestCm.name)} (${toTitleCase(bestCm.item || 'Active')})`,
      });
    }

    // 8. Active line recovery spread (only active lines, not idle lines at 0%)
    if (activeLines.length > 1) {
      const withRec = activeLines.map((l) => ({
        ...l,
        recPct: l.totalCost > 0 ? (l.totalIncome / l.totalCost) * 100 : 0,
      }));
      withRec.sort((a, b) => a.recPct - b.recPct);
      const minRec = withRec[0];
      const maxRec = withRec[withRec.length - 1];
      items.push({
        id: 'recovery-spread',
        category: 'lines',
        label: 'Active recovery range',
        value: `${minRec.recPct.toFixed(1)}% - ${maxRec.recPct.toFixed(1)}%`,
        tone: 'primary',
        note: `${formatLineLabel(minRec.name)} lowest vs ${formatLineLabel(maxRec.name)} highest among active lines`,
      });
    }
  }

  // 9. Latest shift summary
  if (Array.isArray(dailyTrends) && dailyTrends.length > 0) {
    const latest = dailyTrends[dailyTrends.length - 1];
    if ((latest.production || 0) > 0 || (latest.cost || 0) > 0) {
      items.push({
        id: 'latest-shift',
        category: 'production',
        label: 'Latest shift output',
        value: `${Math.round(latest.production || 0).toLocaleString()} pcs`,
        tone: 'primary',
        note: `${latest.date}: BDT ${Math.round(latest.income || 0).toLocaleString()} income vs BDT ${Math.round(latest.cost || 0).toLocaleString()} cost`,
      });
    }
  }

  // 10. Breakeven daily volume target (only when net negative)
  if (netProfit < 0 && totalProd > 0 && workingDays > 0) {
    const avgIncomePerPcs = totalIncome / totalProd;
    const extraDailyPcs = avgIncomePerPcs > 0 ? Math.round(Math.abs(netProfit) / workingDays / avgIncomePerPcs) : 0;
    if (extraDailyPcs > 0) {
      items.push({
        id: 'breakeven-target',
        category: 'production',
        label: 'Breakeven gap',
        value: `+${extraDailyPcs.toLocaleString()} pcs / day`,
        tone: 'warning',
        note: 'Additional daily pieces needed to cover current cost at active CM rates',
      });
    }
  }

  // 11. Active floor lines
  items.push({
    id: 'active-lines',
    category: 'lines',
    label: 'Active lines',
    value: `${activeLines.length} of ${Math.max(lines?.length || 0, 4)}`,
    tone: 'neutral',
    note:
      activeLines.length > 0
        ? activeLines.map((l) => `${formatLineLabel(l.name)} (${toTitleCase(l.item || 'Active')})`).join(', ')
        : 'No active production lines recorded',
  });

  return items;
}

function buildFallbackFromRawInsights(insights = []) {
  return insights.map((rawHtml, idx) => {
    const cleanText = String(rawHtml || '').replace(/<[^>]+>/g, '').trim();
    const colonIdx = cleanText.indexOf(':');
    const rawTitle = colonIdx > 0 ? cleanText.slice(0, colonIdx).trim() : `Note ${idx + 1}`;
    const body = colonIdx > 0 ? cleanText.slice(colonIdx + 1).trim() : cleanText;

    const lower = rawTitle.toLowerCase();
    let category = 'finance';
    if (lower.includes('line') || lower.includes('deficit') || lower.includes('cm')) category = 'lines';
    else if (lower.includes('volume') || lower.includes('output') || lower.includes('breakeven')) category = 'production';

    return {
      id: `fallback-${idx}`,
      category,
      label: toTitleCase(rawTitle),
      value: '',
      tone: 'neutral',
      note: body,
    };
  });
}

const VALUE_TONE_CLASSES = {
  danger: 'text-[var(--color-danger-text)]',
  success: 'text-[var(--color-success-text)]',
  warning: 'text-[var(--color-warning-text,var(--color-warning))]',
  primary: 'text-[var(--color-primary)]',
  neutral: 'text-[var(--color-text-main)]',
};

export function SystemIntelligenceCards({
  insights = [],
  stats = null,
  lines = null,
  dailyTrends = [],
}) {
  const [activeTab, setActiveTab] = useState('all');

  const takeaways = useMemo(() => {
    if (stats && lines) {
      return buildTakeawaysFromMetrics(stats, lines, dailyTrends);
    }
    return buildFallbackFromRawInsights(insights);
  }, [stats, lines, dailyTrends, insights]);

  const filteredItems = useMemo(() => {
    if (activeTab === 'all') return takeaways;
    return takeaways.filter((item) => item.category === activeTab);
  }, [takeaways, activeTab]);

  if (takeaways.length === 0) return null;

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Clean Single-Row Filter Bar */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--color-bg-card)] shadow-sm select-none">
        {CATEGORIES.map((cat, idx) => {
          const isSelected = activeTab === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveTab(cat.id)}
              aria-pressed={isSelected}
              className={cn(
                'relative overflow-hidden py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer outline-none text-center whitespace-nowrap',
                isSelected
                  ? 'bg-[var(--color-primary)] text-[var(--color-on-primary,white)] shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface)]'
              )}
            >
              {(idx === 0 || idx === 2 || idx === 3) && (
                <WinterSnowCap
                  size="tab"
                  seed={`insight-cat-${cat.id}`}
                  variant={idx === 2 ? 4 : idx === 3 ? 1 : 0}
                />
              )}
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Takeaway Rows Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
        {filteredItems.map((item) => (
          <div
            key={item.id}
            className="relative overflow-hidden rounded-2xl bg-[var(--color-bg-card)] p-3.5 sm:p-4 shadow-sm flex flex-col justify-between gap-1.5"
          >
            <WinterSnowCap seed={`insight-card-${item.id}`} />
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs font-medium text-[var(--color-text-muted)] shrink-0">
                {item.label}
              </span>
              {item.value && (
                <span
                  className={cn(
                    'text-sm sm:text-base font-semibold tabular-nums text-right',
                    VALUE_TONE_CLASSES[item.tone] || VALUE_TONE_CLASSES.neutral
                  )}
                >
                  {item.value}
                </span>
              )}
            </div>

            {item.note && (
              <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                {item.note}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
