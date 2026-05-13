import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Pencil, Printer, ArrowRightCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { quoteApi } from '../api/endpoints';
import QuoteTemplate from '../components/quote/QuoteTemplate';
import { downloadInvoicePdf } from '../utils/pdfGenerator';
import { formatCurrency, formatDate } from '../utils/format';

export default function QuotePreviewPage() {
  const { id } = useParams();
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(true);
  const templateRef = useRef();

  const load = async () => {
    setLoading(true);
    try {
      const { quote } = await quoteApi.get(id);
      setQuote(quote);
    } catch {
      toast.error('Failed to load quote');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  const handleDownload = async () => {
    if (!templateRef.current) return;
    try {
      await downloadInvoicePdf(templateRef.current, `Quote-${quote.quote_number}.pdf`);
      toast.success('PDF downloaded');
    } catch (err) {
      toast.error('Download failed');
      console.error(err);
    }
  };

  const handleConvert = async () => {
    if (!confirm(`Convert ${quote.quote_number} into an invoice?`)) return;
    try {
      const { invoice } = await quoteApi.convert(quote.id);
      toast.success(`Invoice ${invoice.invoice_number} created`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Convert failed');
    }
  };

  if (loading) return <div className="p-8 text-slate-400">Loading...</div>;
  if (!quote) return <div className="p-8 text-slate-500">Quote not found.</div>;

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-4 no-print flex-wrap gap-2">
        <Link to="/quotes" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-navy">
          <ArrowLeft size={16} /> Back to Quotes
        </Link>
        <div className="flex items-center gap-2">
          {quote.status !== 'converted' && (
            <button onClick={handleConvert}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700">
              <ArrowRightCircle size={16} /> Convert to Invoice
            </button>
          )}
          <Link to={`/quotes/${quote.id}/edit`}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg hover:bg-slate-50">
            <Pencil size={16} /> Edit
          </Link>
          <button onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg hover:bg-slate-50">
            <Printer size={16} /> Print
          </button>
          <button onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm bg-brand-navy text-white rounded-lg hover:bg-brand-navy/90">
            <Download size={16} /> Download PDF
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 grid grid-cols-2 md:grid-cols-4 gap-4 no-print">
        <SummaryItem label="Quote" value={quote.quote_number} />
        <SummaryItem label="Total" value={formatCurrency(quote.total)} />
        <SummaryItem label="Status" value={quote.status} />
        <SummaryItem label="Valid until" value={quote.valid_until ? formatDate(quote.valid_until) : '—'} />
      </div>

      <div className="bg-slate-100 p-6 rounded-xl flex justify-center overflow-x-auto">
        <div className="shadow-xl">
          <QuoteTemplate ref={templateRef} quote={quote} />
        </div>
      </div>
    </div>
  );
}

function SummaryItem({ label, value }) {
  return (
    <div>
      <div className="text-xs text-slate-500 uppercase tracking-wider">{label}</div>
      <div className="text-lg font-bold text-brand-navy capitalize">{value}</div>
    </div>
  );
}
