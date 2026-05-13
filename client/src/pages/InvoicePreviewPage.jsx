import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Download, Pencil, Printer, Wallet, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { invoiceApi } from '../api/endpoints';
import InvoiceTemplate from '../components/invoice/InvoiceTemplate';
import RecordPaymentModal from '../components/invoice/RecordPaymentModal';
import SendEmailModal from '../components/invoice/SendEmailModal';
import { downloadInvoicePdf } from '../utils/pdfGenerator';
import { formatCurrency, formatDate } from '../utils/format';

export default function InvoicePreviewPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [invoice, setInvoice] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showPayment, setShowPayment] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
  const templateRef = useRef();

  const load = async () => {
    setLoading(true);
    try {
      const data = await invoiceApi.get(id);
      setInvoice(data.invoice);
      setPayments(data.payments || []);
    } catch (err) {
      toast.error('Failed to load invoice');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  // Auto-download if ?download=1 in URL
  useEffect(() => {
    if (!loading && invoice && params.get('download') === '1') {
      setTimeout(() => handleDownload(), 400);
    }
    // eslint-disable-next-line
  }, [loading, invoice]);

  const handleDownload = async () => {
    if (!templateRef.current) return;
    try {
      await downloadInvoicePdf(templateRef.current, `Invoice-${invoice.invoice_number}.pdf`);
      toast.success('PDF downloaded');
    } catch (err) {
      toast.error('Download failed');
      console.error(err);
    }
  };

  const handlePrint = () => window.print();

  if (loading) return <div className="p-8 text-slate-400">Loading...</div>;
  if (!invoice) return <div className="p-8 text-slate-500">Invoice not found.</div>;

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-4 no-print">
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-navy">
          <ArrowLeft size={16} /> Back to Dashboard
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowEmail(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm bg-brand-teal text-white rounded-lg hover:bg-brand-tealDark"
          >
            <Mail size={16} /> Email
          </button>
          <button
            onClick={() => setShowPayment(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700"
          >
            <Wallet size={16} /> Record Payment
          </button>
          <Link
            to={`/invoices/${invoice.id}/edit`}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <Pencil size={16} /> Edit
          </Link>
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <Printer size={16} /> Print
          </button>
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm bg-brand-navy text-white rounded-lg hover:bg-brand-navy/90"
          >
            <Download size={16} /> Download PDF
          </button>
        </div>
      </div>

      {/* Summary banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 grid grid-cols-2 md:grid-cols-4 gap-4 no-print">
        <SummaryItem label="Invoice" value={invoice.invoice_number} />
        <SummaryItem label="Total" value={formatCurrency(invoice.total)} />
        <SummaryItem label="Paid" value={formatCurrency(invoice.amount_paid || 0)} />
        <SummaryItem label="Outstanding" value={formatCurrency(invoice.balance || 0)} accent />
      </div>

      {/* Invoice template (also what gets PDF'd) */}
      <div className="bg-slate-100 p-6 rounded-xl flex justify-center overflow-x-auto">
        <div className="shadow-xl">
          <InvoiceTemplate ref={templateRef} invoice={invoice} />
        </div>
      </div>

      {/* Payment history */}
      {payments.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 mt-6 no-print">
          <h2 className="font-semibold text-brand-navy mb-3">Payment history</h2>
          <table className="w-full text-sm">
            <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left py-2">Date</th>
                <th className="text-left py-2">Note</th>
                <th className="text-right py-2">Amount</th>
              </tr>
            </thead>
            <tbody>
              {payments.map(p => (
                <tr key={p.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-2">{formatDate(p.payment_date)}</td>
                  <td className="py-2 text-slate-600">{p.note || '-'}</td>
                  <td className="py-2 text-right font-medium">{formatCurrency(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showPayment && (
        <RecordPaymentModal
          invoice={invoice}
          onClose={() => setShowPayment(false)}
          onSaved={() => { setShowPayment(false); load(); }}
        />
      )}

      {showEmail && (
        <SendEmailModal
          invoice={invoice}
          templateRef={templateRef}
          onClose={() => setShowEmail(false)}
          onSent={() => setShowEmail(false)}
        />
      )}
    </div>
  );
}

function SummaryItem({ label, value, accent }) {
  return (
    <div>
      <div className="text-xs text-slate-500 uppercase tracking-wider">{label}</div>
      <div className={`text-lg font-bold ${accent ? 'text-amber-600' : 'text-brand-navy'}`}>{value}</div>
    </div>
  );
}
