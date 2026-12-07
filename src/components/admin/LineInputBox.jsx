"use client";

import React from 'react';
import { cn } from '@/components/layout/Sidebar';
import { formatMoney } from '@/lib/adminClientUtils';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';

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
  const lineProfit = Math.round(calc?.net_profit || 0);
  const inputBg = 'bg-[var(--color-surface)] focus:bg-[var(--color-surface-hover)]';
  const hasCarriedValues = Object.values(inheritedFields || {}).some(Boolean);
  const fieldTone = (field) =>
    inheritedFields?.[field]
      ? 'font-normal text-[var(--color-text-secondary)]/75'
      : 'font-medium text-[var(--color-text-main)]';

  const inputsAndActions = (
    <>
      {topHeaderSlot}

      <div className="space-y-4">
        {/* Style & Item */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor={`line-${lineId}-style`}
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5"
            >
              Style
            </label>
            <input
              id={`line-${lineId}-style`}
              type="text"
              value={draft.style}
              onChange={(e) => onChangeField('style', e.target.value)}
              className={cn(
                'w-full h-10 px-3 rounded-xl text-sm outline-none border-0 transition-colors duration-150',
                inputBg,
                fieldTone('style')
              )}
            />
          </div>

          <div>
            <label
              htmlFor={`line-${lineId}-item`}
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5"
            >
              Item
            </label>
            <input
              id={`line-${lineId}-item`}
              type="text"
              value={draft.item}
              onChange={(e) => onChangeField('item', e.target.value)}
              className={cn(
                'w-full h-10 px-3 rounded-xl text-sm outline-none border-0 transition-colors duration-150',
                inputBg,
                fieldTone('item')
              )}
            />
          </div>
        </div>

        {/* Manpower, Contact OP, Per Head */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label
              htmlFor={`line-${lineId}-mp`}
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5 truncate"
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
                'w-full h-10 px-3 rounded-xl text-sm tabular-nums outline-none border-0 transition-colors duration-150',
                inputBg,
                fieldTone('factory_workers')
              )}
            />
          </div>

          <div>
            <label
              htmlFor={`line-${lineId}-contact`}
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5 truncate"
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
                'w-full h-10 px-3 rounded-xl text-sm tabular-nums outline-none border-0 transition-colors duration-150',
                inputBg,
                fieldTone('contact_op')
              )}
            />
          </div>

          <div>
            <label
              htmlFor={`line-${lineId}-perhead`}
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5 truncate"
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
                'w-full h-10 px-3 rounded-xl text-sm tabular-nums outline-none border-0 transition-colors duration-150',
                inputBg,
                fieldTone('per_head_cost')
              )}
            />
          </div>
        </div>

        {/* Production & CM per Dozen */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor={`line-${lineId}-prod`}
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5"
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
                'w-full h-10 px-3 rounded-xl text-sm sm:text-base tabular-nums outline-none border-0 transition-colors duration-150',
                inputBg,
                fieldTone('production_qty')
              )}
            />
          </div>

          <div>
            <label
              htmlFor={`line-${lineId}-cm`}
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5"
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
                'w-full h-10 px-3 rounded-xl text-sm sm:text-base tabular-nums outline-none border-0 transition-colors duration-150',
                inputBg,
                fieldTone('cm_per_dzn')
              )}
            />
          </div>
        </div>

        {hasCarriedValues && (
          <p className="text-xs text-[var(--color-text-muted)]">
            Muted figures are carried forward from the last active entry
          </p>
        )}
      </div>

      {/* Optional Action Slot */}
      {actionSlot}
    </>
  );

  return (
    <div className="space-y-4">
      {wrapInputsCard ? (
        <div className="relative bg-[var(--color-bg-card)] rounded-2xl p-4 sm:p-6 shadow-sm">
          <WinterSnowCap placement="rim" seed={`line-box-${lineId}`} variant={2} />
          <div className="relative z-10 space-y-4">{inputsAndActions}</div>
        </div>
      ) : (
        inputsAndActions
      )}

      {/* Live Costing Summary (The focal moment) */}
      <div
        className={cn(
          'relative grid grid-cols-2 sm:grid-cols-4 gap-4',
          wrapInputsCard
            ? 'bg-[var(--color-bg-card)] rounded-2xl p-4 sm:p-5 shadow-sm'
            : 'bg-[var(--color-surface)] rounded-xl p-4'
        )}
      >
        {wrapInputsCard && (
          <WinterSnowCap placement="rim" seed={`line-strip-${lineId}`} variant={1} />
        )}
        <div>
          <p className="text-xs font-medium text-[var(--color-text-muted)]">Total cost</p>
          <p className="text-base font-medium tabular-nums text-[var(--color-text-main)] mt-1">
            {formatMoney(calc?.total_cost)}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-[var(--color-text-muted)]">Dozen output</p>
          <p className="text-base font-medium tabular-nums text-[var(--color-text-main)] mt-1">
            {(calc?.production_dzn || 0).toFixed(2)} dzn
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-[var(--color-text-muted)]">Total income</p>
          <p className="text-base font-medium tabular-nums text-[var(--color-success-text)] mt-1">
            {formatMoney(calc?.total_income)}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-[var(--color-text-muted)]">
            {lineProfit >= 0 ? 'Profit' : 'Loss'}
          </p>
          <p
            className={cn(
              'text-base font-medium tabular-nums mt-1',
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
