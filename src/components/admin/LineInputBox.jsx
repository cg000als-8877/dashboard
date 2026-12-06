"use client";

import React, { useState, useEffect } from 'react';
import { cn } from '@/components/layout/Sidebar';
import { formatMoney } from '@/lib/adminClientUtils';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';

const CORNER_SHADE_PRESETS = [
  [
    'radial-gradient(ellipse 70% 45% at 0% 0%, color-mix(in srgb, var(--color-primary) 14%, transparent) 0%, color-mix(in srgb, var(--color-primary) 4%, transparent) 46%, transparent 76%)',
    'radial-gradient(ellipse 64% 42% at 100% 100%, color-mix(in srgb, var(--color-primary) 11%, transparent) 0%, color-mix(in srgb, var(--color-primary) 3%, transparent) 46%, transparent 76%)',
    'radial-gradient(ellipse 45% 32% at 100% 0%, color-mix(in srgb, var(--color-primary) 6%, transparent) 0%, transparent 72%)',
  ],
  [
    'radial-gradient(ellipse 70% 45% at 100% 0%, color-mix(in srgb, var(--color-primary) 14%, transparent) 0%, color-mix(in srgb, var(--color-primary) 4%, transparent) 46%, transparent 76%)',
    'radial-gradient(ellipse 64% 42% at 0% 100%, color-mix(in srgb, var(--color-primary) 11%, transparent) 0%, color-mix(in srgb, var(--color-primary) 3%, transparent) 46%, transparent 76%)',
    'radial-gradient(ellipse 45% 32% at 100% 100%, color-mix(in srgb, var(--color-primary) 6%, transparent) 0%, transparent 72%)',
  ],
  [
    'radial-gradient(ellipse 68% 46% at 0% 100%, color-mix(in srgb, var(--color-primary) 14%, transparent) 0%, color-mix(in srgb, var(--color-primary) 4%, transparent) 46%, transparent 76%)',
    'radial-gradient(ellipse 60% 40% at 100% 0%, color-mix(in srgb, var(--color-primary) 10%, transparent) 0%, color-mix(in srgb, var(--color-primary) 3%, transparent) 46%, transparent 76%)',
    'radial-gradient(ellipse 48% 30% at 0% 0%, color-mix(in srgb, var(--color-primary) 7%, transparent) 0%, transparent 72%)',
  ],
  [
    'radial-gradient(ellipse 68% 46% at 100% 100%, color-mix(in srgb, var(--color-primary) 14%, transparent) 0%, color-mix(in srgb, var(--color-primary) 4%, transparent) 46%, transparent 76%)',
    'radial-gradient(ellipse 60% 40% at 0% 0%, color-mix(in srgb, var(--color-primary) 10%, transparent) 0%, color-mix(in srgb, var(--color-primary) 3%, transparent) 46%, transparent 76%)',
    'radial-gradient(ellipse 48% 30% at 0% 100%, color-mix(in srgb, var(--color-primary) 7%, transparent) 0%, transparent 72%)',
  ],
];

export function LineInputBox({
  lineId,
  draft,
  calc,
  onChangeField,
  inheritedFields = {},
  topHeaderSlot = null,
  actionSlot = null,
  wrapInputsCard = false,
}) {
  const [shadeIndex, setShadeIndex] = useState(0);

  useEffect(() => {
    if (!wrapInputsCard) return;
    const t = setTimeout(() => {
      setShadeIndex(Math.floor(Math.random() * CORNER_SHADE_PRESETS.length));
    }, 0);
    return () => clearTimeout(t);
  }, [wrapInputsCard]);

  const lineProfit = Math.round(calc?.net_profit || 0);
  const inputBg = 'bg-[var(--color-surface)] focus:bg-[var(--color-surface-hover)]';
  const fieldTone = (field, normalWeight = 'font-semibold', inheritedWeight = 'font-medium') =>
    inheritedFields?.[field]
      ? `italic ${inheritedWeight} text-[var(--color-text-secondary)]/65`
      : `not-italic ${normalWeight} text-[var(--color-text-main)]`;

  const inputsAndActions = (
    <>
      {topHeaderSlot}

      <div className="space-y-3">
        {/* Style & Item */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor={`line-${lineId}-style`}
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1"
            >
              Style
            </label>
            <input
              id={`line-${lineId}-style`}
              type="text"
              value={draft.style}
              onChange={(e) => onChangeField('style', e.target.value)}
              className={cn(
                'w-full h-10 px-3 rounded-xl text-sm outline-none border-0 transition-colors',
                inputBg,
                fieldTone('style', 'font-semibold', 'font-medium')
              )}
            />
          </div>

          <div>
            <label
              htmlFor={`line-${lineId}-item`}
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1"
            >
              Item
            </label>
            <input
              id={`line-${lineId}-item`}
              type="text"
              value={draft.item}
              onChange={(e) => onChangeField('item', e.target.value)}
              className={cn(
                'w-full h-10 px-3 rounded-xl text-sm uppercase outline-none border-0 transition-colors',
                inputBg,
                fieldTone('item', 'font-semibold', 'font-medium')
              )}
            />
          </div>
        </div>

        {/* Manpower, Contact OP, Per Head */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label
              htmlFor={`line-${lineId}-mp`}
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1 truncate"
            >
              Man power
            </label>
            <input
              id={`line-${lineId}-mp`}
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={draft.factory_workers}
              onChange={(e) => onChangeField('factory_workers', e.target.value)}
              className={cn(
                'w-full h-10 px-2.5 sm:px-3 rounded-xl text-sm tabular-nums outline-none border-0 transition-colors',
                inputBg,
                fieldTone('factory_workers')
              )}
            />
          </div>

          <div>
            <label
              htmlFor={`line-${lineId}-contact`}
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1 truncate"
            >
              Contact OP
            </label>
            <input
              id={`line-${lineId}-contact`}
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={draft.contact_op}
              onChange={(e) => onChangeField('contact_op', e.target.value)}
              className={cn(
                'w-full h-10 px-2.5 sm:px-3 rounded-xl text-sm tabular-nums outline-none border-0 transition-colors',
                inputBg,
                fieldTone('contact_op')
              )}
            />
          </div>

          <div>
            <label
              htmlFor={`line-${lineId}-perhead`}
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1 truncate"
            >
              Per head (BDT)
            </label>
            <input
              id={`line-${lineId}-perhead`}
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={draft.per_head_cost}
              onChange={(e) => onChangeField('per_head_cost', e.target.value)}
              className={cn(
                'w-full h-10 px-2.5 sm:px-3 rounded-xl text-sm tabular-nums outline-none border-0 transition-colors',
                inputBg,
                fieldTone('per_head_cost')
              )}
            />
          </div>
        </div>

        {/* Production & CM per Dozen */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor={`line-${lineId}-prod`}
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1"
            >
              Production (pcs)
            </label>
            <input
              id={`line-${lineId}-prod`}
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={draft.production_qty}
              onChange={(e) => onChangeField('production_qty', e.target.value)}
              className={cn(
                'w-full h-10 px-3 rounded-xl text-sm sm:text-base tabular-nums outline-none border-0 transition-colors',
                inputBg,
                fieldTone('production_qty')
              )}
            />
          </div>

          <div>
            <label
              htmlFor={`line-${lineId}-cm`}
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1"
            >
              CM per dozen
            </label>
            <input
              id={`line-${lineId}-cm`}
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={draft.cm_per_dzn}
              onChange={(e) => onChangeField('cm_per_dzn', e.target.value)}
              className={cn(
                'w-full h-10 px-3 rounded-xl text-sm sm:text-base tabular-nums outline-none border-0 transition-colors',
                inputBg,
                fieldTone('cm_per_dzn')
              )}
            />
          </div>
        </div>
      </div>

      {/* Optional Action Slot */}
      {actionSlot}
    </>
  );

  return (
    <div className="space-y-3">
      {wrapInputsCard ? (
        <div className="relative overflow-hidden bg-[var(--color-bg-card)] rounded-2xl p-3.5 sm:p-5 shadow-sm">
          <WinterSnowCap seed={`line-box-${shadeIndex}`} />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: CORNER_SHADE_PRESETS[shadeIndex].join(', '),
            }}
          />
          <div className="relative z-10 space-y-3.5">{inputsAndActions}</div>
        </div>
      ) : (
        inputsAndActions
      )}

      {/* Flat Calculated Summary Strip */}
      <div
        className={cn(
          'relative overflow-hidden grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4',
          wrapInputsCard
            ? 'bg-[var(--color-bg-card)] rounded-2xl px-4 py-3.5 shadow-sm'
            : 'bg-[var(--color-surface)] rounded-xl px-3.5 py-3'
        )}
      >
        {wrapInputsCard && <WinterSnowCap seed={`line-strip-${shadeIndex}`} />}
        <div>
          <p className="text-[11px] font-medium text-[var(--color-text-muted)]">Total cost</p>
          <p className="text-sm font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
            {formatMoney(calc?.total_cost)}
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[var(--color-text-muted)]">Prod (dzn)</p>
          <p className="text-sm font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
            {(calc?.production_dzn || 0).toFixed(2)} dzn
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[var(--color-text-muted)]">Total income</p>
          <p className="text-sm font-semibold tabular-nums text-[var(--color-success-text)] mt-0.5">
            {formatMoney(calc?.total_income)}
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
            {lineProfit >= 0 ? 'Profit' : 'Loss'}
          </p>
          <p
            className={cn(
              'text-sm font-semibold tabular-nums mt-0.5',
              lineProfit >= 0
                ? 'text-[var(--color-success-text)]'
                : 'text-[var(--color-danger-text)]'
            )}
          >
            {formatMoney(lineProfit)}
          </p>
        </div>
      </div>
    </div>
  );
}
