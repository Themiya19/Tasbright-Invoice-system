import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

/**
 * Convert an in-DOM element to a downloaded A4 PDF.
 * @param {HTMLElement} element - the invoice template DOM node
 * @param {string} filename
 */
export async function downloadInvoicePdf(element, filename = 'invoice.pdf') {
  if (!element) throw new Error('No element to capture');

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
  });

  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

  const pageWidth = pdf.internal.pageSize.getWidth();    // 210
  const pageHeight = pdf.internal.pageSize.getHeight();  // 297

  const imgWidth = pageWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;

  // If invoice fits on one page, render once. Otherwise split across pages.
  if (imgHeight <= pageHeight) {
    pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
  } else {
    let y = 0;
    let remaining = imgHeight;
    while (remaining > 0) {
      pdf.addImage(imgData, 'PNG', 0, -y, imgWidth, imgHeight);
      remaining -= pageHeight;
      y += pageHeight;
      if (remaining > 0) pdf.addPage();
    }
  }

  pdf.save(filename);
}
