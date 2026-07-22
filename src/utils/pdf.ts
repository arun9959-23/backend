import PDFDocument from 'pdfkit';
import { Response } from 'express';

export const generatePdfStream = (challan: any, res: Response) => {
  const doc = new PDFDocument({ margin: 40, size: 'A4' });

  doc.pipe(res);

  // Colors
  const primaryColor = '#1e293b'; // Slate 800
  const accentColor = '#2563eb'; // Blue 600
  const grayColor = '#64748b'; // Slate 500
  const borderColor = '#e2e8f0';

  // Header Banner
  doc
    .fillColor(accentColor)
    .rect(40, 40, 515, 60)
    .fill();

  doc
    .fillColor('#ffffff')
    .fontSize(22)
    .font('Helvetica-Bold')
    .text('MINI ERP OPERATIONS', 55, 52);

  doc
    .fontSize(10)
    .font('Helvetica')
    .text('Wholesale & Distribution Portal | Official Sales Delivery Challan', 55, 78);

  // Document Title & Metadata Box
  doc.y = 120;
  doc
    .fillColor(primaryColor)
    .fontSize(16)
    .font('Helvetica-Bold')
    .text(`DELIVERY CHALLAN #${challan.challanNumber}`, 40, 120);

  doc
    .fontSize(10)
    .font('Helvetica')
    .fillColor(grayColor)
    .text(`Status: ${challan.status}`, 40, 140)
    .text(`Date Issued: ${new Date(challan.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`, 40, 154)
    .text(`Issued By: ${challan.createdByName}`, 40, 168);

  // Customer Information Box (Right Column)
  doc
    .fillColor(primaryColor)
    .fontSize(12)
    .font('Helvetica-Bold')
    .text('CUSTOMER DETAILS', 340, 120);

  doc
    .fontSize(10)
    .font('Helvetica')
    .fillColor(primaryColor)
    .text(challan.customerNameSnapshot, 340, 138)
    .fillColor(grayColor)
    .text(`Mobile: ${challan.customerMobileSnapshot}`, 340, 154)
    .text(`Address: ${challan.customerAddressSnapshot}`, 340, 168, { width: 215 });

  // Divider Line
  doc.y = 210;
  doc
    .strokeColor(borderColor)
    .lineWidth(1)
    .moveTo(40, 210)
    .lineTo(555, 210)
    .stroke();

  // Table Header
  const tableTop = 230;
  doc
    .fillColor('#f8fafc')
    .rect(40, tableTop, 515, 25)
    .fill();

  doc
    .fillColor(primaryColor)
    .fontSize(10)
    .font('Helvetica-Bold')
    .text('SKU', 50, tableTop + 7)
    .text('Item Description', 140, tableTop + 7)
    .text('Qty', 360, tableTop + 7, { width: 40, align: 'right' })
    .text('Unit Price', 410, tableTop + 7, { width: 60, align: 'right' })
    .text('Total', 480, tableTop + 7, { width: 65, align: 'right' });

  // Table Rows
  let y = tableTop + 30;
  doc.font('Helvetica').fontSize(9);

  challan.items.forEach((item: any, index: number) => {
    // Alternate shading
    if (index % 2 === 1) {
      doc
        .fillColor('#f1f5f9')
        .rect(40, y - 4, 515, 22)
        .fill();
    }

    doc
      .fillColor(primaryColor)
      .text(item.skuSnapshot, 50, y)
      .text(item.productNameSnapshot, 140, y, { width: 210 })
      .text(item.quantity.toString(), 360, y, { width: 40, align: 'right' })
      .text(`$${item.unitPriceSnapshot.toFixed(2)}`, 410, y, { width: 60, align: 'right' })
      .text(`$${item.totalPrice.toFixed(2)}`, 480, y, { width: 65, align: 'right' });

    y += 24;
  });

  // Table Bottom Line
  doc
    .strokeColor(borderColor)
    .lineWidth(1)
    .moveTo(40, y + 5)
    .lineTo(555, y + 5)
    .stroke();

  // Totals Section
  const totalsTop = y + 20;
  doc
    .fillColor(primaryColor)
    .fontSize(11)
    .font('Helvetica-Bold')
    .text('Total Quantity:', 340, totalsTop)
    .text(challan.totalQuantity.toString(), 480, totalsTop, { width: 65, align: 'right' });

  doc
    .fontSize(12)
    .font('Helvetica-Bold')
    .fillColor(accentColor)
    .text('Total Amount:', 340, totalsTop + 20)
    .text(`$${challan.totalAmount.toFixed(2)}`, 480, totalsTop + 20, { width: 65, align: 'right' });

  // Footer / Signatures
  const footerTop = 700;
  doc
    .strokeColor(borderColor)
    .lineWidth(1)
    .moveTo(40, footerTop)
    .lineTo(200, footerTop)
    .moveTo(395, footerTop)
    .lineTo(555, footerTop)
    .stroke();

  doc
    .fontSize(9)
    .font('Helvetica')
    .fillColor(grayColor)
    .text('Authorized Signature (Store Manager)', 40, footerTop + 8)
    .text('Customer Received Signature', 395, footerTop + 8);

  doc
    .fontSize(8)
    .text('Generated automatically by Mini ERP + CRM Portal. Thank you for your business!', 40, footerTop + 50, {
      align: 'center',
      width: 515,
    });

  doc.end();
};
