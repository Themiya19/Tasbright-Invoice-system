import { useState } from 'react';
import { X, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import api from '../../api/client';

export default function SendEmailModal({ invoice, templateRef, onClose, onSent }) {
  const [to, setTo] = useState(invoice.client_email || '');
  const [subject, setSubject] = useState(`Invoice ${invoice.invoice_number}`);
  const [body, setBody] = useState(
    `Hi ${invoice.client_name},\n\nPlease find attached invoice ${invoice.invoice_number} for $${(invoice.total || 0).toFixed(2)}.\n\nPayment details are on the invoice. Let us know if you have any questions.\n\nThanks,\nTasbright Cleaning Services`
  );
  const [sending, setSending] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!to) return toast.error('Recipient email required');
    if (!templateRef?.current) return toast.error('Invoice template not ready, close and try again');

    setSending(true);
    const loadingId = toast.loading('Generating PDF...');
    try {
      // Render invoice → canvas → PDF → base64
      const canvas = await html2canvas(templateRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      });
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      if (imgHeight <= pageHeight) {
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, imgWidth, imgHeight);
      } else {
        let y = 0, remaining = imgHeight;
        while (remaining > 0) {
          pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, -y, imgWidth, imgHeight);
          remaining -= pageHeight;
          y += pageHeight;
          if (remaining > 0) pdf.addPage();
        }
      }
      const pdfBase64 = pdf.output('datauristring');

      toast.loading('Sending email...', { id: loadingId });
      await api.post('/email/invoice', {
        invoice_id: invoice.id,
        to,
        subject,
        body,
        pdf_base64: pdfBase64,
      });
      toast.success('Email sent', { id: loadingId });
      onSent?.();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || 'Failed to send', { id: loadingId });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 sticky top-0 bg-white">
          <div>
            <h2 className="font-semibold text-brand-navy">Email Invoice</h2>
            <p className="text-xs text-slate-500">Invoice {invoice.invoice_number} will be attached as PDF</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X size={20} /></button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-4">
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">To *</span>
            <input type="email" required value={to} onChange={(e) => setTo(e.target.value)}
              placeholder="client@example.com"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40" />
          </label>
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">Subject</span>
            <input value={subject} onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40" />
          </label>
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">Message</span>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={7}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-teal/40" />
          </label>
          <div className="text-xs text-slate-500 bg-slate-50 rounded-lg p-3">
            <strong>Heads up:</strong> SMTP credentials must be set in <code>server/.env</code> for emails to send.
            Until then this button will return a 503.
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">Cancel</button>
            <button type="submit" disabled={sending}
              className="inline-flex items-center gap-2 bg-brand-navy text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-navy/90 disabled:opacity-60">
              <Send size={16} /> {sending ? 'Sending...' : 'Send Email'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
