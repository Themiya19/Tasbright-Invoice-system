import { forwardRef } from 'react';
import { useSettings } from '../../context/SettingsContext';
import { formatCurrency, formatDate } from '../../utils/format';

/**
 * QuoteTemplate - mirrors InvoiceTemplate visually so clients recognise the
 * Tasbright brand, but with "QUOTE" header and "Valid until" instead of
 * payment / amount-due block.
 */
const QuoteTemplate = forwardRef(function QuoteTemplate({ quote }, ref) {
  const { company: COMPANY } = useSettings();
  if (!quote) return null;
  const items = (quote.items && quote.items.length > 0)
    ? quote.items
    : [];

  const amount = Number(quote.amount) || 0;
  const gst = Number(quote.gst) || 0;
  const total = Number(quote.total) || 0;

  return (
    <div
      ref={ref}
      className="relative bg-white mx-auto"
      style={{ width: '794px', minHeight: '1123px', fontFamily: 'Inter, system-ui, sans-serif', color: '#0e2a5a' }}
    >
      <svg viewBox="0 0 794 260" className="absolute top-0 left-0" style={{ width: '420px' }} preserveAspectRatio="none">
        <defs>
          <linearGradient id="qTealTop" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7fd2c4" />
            <stop offset="100%" stopColor="#4eb4a4" />
          </linearGradient>
        </defs>
        <polygon points="0,0 420,0 0,260" fill="url(#qTealTop)" />
      </svg>

      <svg viewBox="0 0 794 260" className="absolute bottom-0 right-0" style={{ width: '420px' }} preserveAspectRatio="none">
        <defs>
          <linearGradient id="qTealBot" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#4eb4a4" />
            <stop offset="100%" stopColor="#7fd2c4" />
          </linearGradient>
        </defs>
        <polygon points="794,260 794,0 0,260" fill="url(#qTealBot)" />
      </svg>

      <div className="relative px-16 pt-24 pb-32">
        <h1 className="text-center font-bold tracking-wide mb-2" style={{ fontSize: '26px', letterSpacing: '0.08em' }}>
          QUOTE N<span style={{ fontSize: '20px' }}>O </span>{quote.quote_number}
        </h1>
        {quote.valid_until && (
          <p className="text-center text-sm text-slate-600 mb-10">
            Valid until {formatDate(quote.valid_until)}
          </p>
        )}
        {!quote.valid_until && <div className="mb-10"></div>}

        <div className="grid grid-cols-2 gap-8 mb-10 text-[14px]">
          <div className="space-y-3">
            <div className="text-slate-600">{quote.client_email || ''}</div>
            <div className="font-bold">{quote.client_address || ''}</div>
            <div className="font-bold">{formatDate(quote.issue_date)}</div>
          </div>
          <div className="space-y-2 text-right">
            <div className="font-bold">{COMPANY.name}</div>
            <div><span className="font-bold">M -</span> {COMPANY.phone}</div>
            <div><span className="font-bold">E -</span>{' '}
              <span style={{ color: '#3b7aaf', textDecoration: 'underline' }}>{COMPANY.email}</span>
            </div>
            <div className="font-bold">ABN {COMPANY.abn}</div>
          </div>
        </div>

        {quote.client_name && (
          <div className="mb-6 text-[14px]">
            <div className="text-slate-500 text-xs uppercase tracking-wider mb-1">Quote for</div>
            <div className="font-semibold">{quote.client_name}</div>
          </div>
        )}

        <div className="border-t border-slate-300 mb-2"></div>
        {items.map((it, idx) => {
          const qty = Number(it.quantity) || 1;
          const unit = Number(it.unit_price) || 0;
          const amt = Number(it.amount) || (qty * unit);
          const showQty = qty !== 1;
          return (
            <div key={idx} className="grid grid-cols-12 py-2 text-[14px]">
              <div className={showQty ? 'col-span-8' : 'col-span-9'}>
                {it.description}
                {showQty && <span className="text-slate-500"> ({qty} × {formatCurrency(unit)})</span>}
              </div>
              <div className="col-span-3 col-start-10 text-right">{formatCurrency(amt)}</div>
            </div>
          );
        })}
        <div className="border-b border-slate-300 mb-10"></div>

        <div className="flex justify-end mb-10">
          <div className="w-[320px] border border-slate-300">
            <div className="flex justify-between px-4 py-2">
              <span className="font-bold text-[14px]">Amount</span>
              <span className="font-bold text-[14px]">{formatCurrency(amount)}</span>
            </div>
            <div className="flex justify-between px-4 py-2 border-t border-slate-300">
              <span className="text-[13px] text-slate-600 text-right w-full pr-4">GST</span>
              <span className="text-[13px]">{gst > 0 ? formatCurrency(gst) : '-'}</span>
            </div>
            <div className="flex justify-between px-4 py-3 border-t-[3px] border-slate-800">
              <span className="font-bold text-[15px]">Total</span>
              <span className="font-bold text-[15px]">{formatCurrency(total)}</span>
            </div>
          </div>
        </div>

        {quote.notes && (
          <div className="mb-8">
            <h2 className="font-bold text-[14px] mb-2 uppercase tracking-wider text-slate-600">Terms / Notes</h2>
            <p className="text-[13px] text-slate-700 whitespace-pre-line">{quote.notes}</p>
          </div>
        )}

        <div className="text-[12px] text-slate-500 italic">
          This quote is provided for your consideration. To accept, please reply confirming acceptance.
        </div>

        <div className="absolute right-16 bottom-20 flex items-center gap-2">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-brand-teal to-brand-tealDark flex items-center justify-center text-white font-bold text-lg">tB</div>
          <div className="leading-tight">
            <div className="font-bold text-brand-navy text-[18px]" style={{ letterSpacing: '0.04em' }}>tasbright</div>
            <div className="text-[10px] tracking-[0.25em] text-brand-navy">CLEANING SERVICES</div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default QuoteTemplate;
