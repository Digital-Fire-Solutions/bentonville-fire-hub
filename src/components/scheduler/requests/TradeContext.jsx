import React from 'react';
import { Clock, Scale, Timer } from 'lucide-react';
import { getSwapContext, TRADE_NOTICE_HOURS } from '../../../utils/swapContext';

/**
 * Pre-decision readout for a trade: net hours either way and how much notice
 * it was filed with. Rank fit and fatigue are checked at approval time.
 */
export default function TradeContext({ swap }) {
  const ctx = getSwapContext({ swap });
  const beneficiary = ctx.netHours > 0
    ? { name: swap.target_employee_name, hours: ctx.netHours }
    : ctx.netHours < 0
    ? { name: swap.requesting_employee_name, hours: Math.abs(ctx.netHours) }
    : null;

  return (
    <div className="space-y-1.5 mb-2">
      <div className="flex items-center gap-1.5 text-xs text-slate-300 bg-slate-800/50 rounded px-2 py-1">
        <Scale className="w-3 h-3 shrink-0 text-slate-400" />
        <span>
          {swap.requesting_employee_name} gives {ctx.requesterHours}h · {swap.target_employee_name} gives {ctx.targetHours}h
          {beneficiary
            ? <> — <span className="text-amber-400 font-medium">{beneficiary.name} picks up {beneficiary.hours}h more</span></>
            : <> — even trade</>}
        </span>
      </div>

      {ctx.noticeHours !== null && (
        <div className={`flex items-center gap-1.5 text-xs rounded px-2 py-1 ${
          ctx.alreadyStarted || ctx.shortNotice ? 'text-amber-400 bg-amber-500/10' : 'text-green-400 bg-green-500/10'
        }`}>
          <Timer className="w-3 h-3 shrink-0" />
          {ctx.alreadyStarted
            ? 'Shift has already started'
            : ctx.shortNotice
            ? `Short notice — ${ctx.noticeHours}h, under the ${TRADE_NOTICE_HOURS}h standard`
            : `${Math.round(ctx.noticeHours / 24)}d notice`}
        </div>
      )}

      {ctx.waitingDays !== null && (
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 px-2">
          <Clock className="w-3 h-3" />Filed {ctx.waitingDays === 0 ? 'today' : `${ctx.waitingDays}d ago`}
        </div>
      )}
    </div>
  );
}