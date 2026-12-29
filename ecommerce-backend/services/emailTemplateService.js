function createEmailContent({ subject, html, text = '' }) {
  if (!subject || !String(subject).trim()) {
    throw new Error('Email subject is required');
  }

  if (!html || !String(html).trim()) {
    throw new Error('Email html content is required');
  }

  return {
    subject: String(subject).trim(),
    html: String(html),
    text: String(text || ''),
  };
}

function buildCustomerVerificationEmailTemplate({ firstName, verifyUrl }) {
  const safeFirstName = String(firstName || '').trim() || 'Customer';
  const safeVerifyUrl = String(verifyUrl || '').trim();

  if (!safeVerifyUrl) {
    throw new Error('verifyUrl is required for customer verification email template');
  }

  const subject = 'Verify your email address';
  const text = `Hello ${safeFirstName},\n\nPlease verify your email by clicking this link:\n${safeVerifyUrl}\n\nIf you did not create this account, please ignore this email.`;

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #111827;">
      <h2 style="margin-bottom: 8px;">Verify your email address</h2>
      <p>Hello ${safeFirstName},</p>
      <p>Thanks for registering. Please confirm your email address to activate your account.</p>
      <p style="margin: 24px 0;">
        <a href="${safeVerifyUrl}" style="background:#111827;color:#ffffff;padding:10px 16px;text-decoration:none;border-radius:6px;display:inline-block;">
          Verify Email
        </a>
      </p>
      <p>If the button does not work, use this link:</p>
      <p><a href="${safeVerifyUrl}">${safeVerifyUrl}</a></p>
      <p>If you did not create this account, you can ignore this email.</p>
    </div>
  `;

  return createEmailContent({ subject, html, text });
}

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

function buildPaymentReceiptEmailTemplate({ order }) {
  const currency = String(order.currency || 'AED');
  const money = (value) => `${currency} ${Number(value || 0).toFixed(2)}`;
  const items = order.items || [];
  const rows = items.map((item) => `
    <tr>
      <td style="padding:10px 6px;border-bottom:1px solid #e5e7eb;">${escapeHtml(item.name)}${item.variantLabel ? ` (${escapeHtml(item.variantLabel)})` : ''}</td>
      <td style="padding:10px 6px;text-align:center;border-bottom:1px solid #e5e7eb;">${Number(item.quantity)}</td>
      <td style="padding:10px 6px;text-align:right;border-bottom:1px solid #e5e7eb;">${escapeHtml(money(item.unitPrice))}</td>
      <td style="padding:10px 6px;text-align:right;border-bottom:1px solid #e5e7eb;">${escapeHtml(money(item.lineTotal))}</td>
    </tr>`).join('');
  const totals = [
    ['Subtotal', order.subtotal],
    ...(order.discount > 0 ? [['Discount', -order.discount]] : []),
    ['Shipping', order.shipping],
    ['VAT', order.tax],
    ...(order.paymentFee > 0 ? [['Payment fee', order.paymentFee]] : []),
    ['Total paid', order.grandTotal],
  ];
  const totalRows = totals.map(([label, amount]) => `
    <tr><td colspan="3" style="padding:6px;text-align:right;">${label}</td>
    <td style="padding:6px;text-align:right;"><strong>${escapeHtml(money(amount))}</strong></td></tr>`).join('');
  const text = [
    `Hello ${order.shippingAddress?.fullName || 'there'},`,
    'Your payment was successful. Thank you for your order.',
    `Order ID: ${order.orderNumber}`,
    ...items.map((item) => `${item.name} | Qty: ${item.quantity} | Unit price: ${money(item.unitPrice)} | Total: ${money(item.lineTotal)}`),
    ...totals.map(([label, amount]) => `${label}: ${money(amount)}`),
  ].join('\n');
  const html = `
    <div style="font-family:Arial,sans-serif;color:#111827;line-height:1.5;max-width:640px;margin:auto;">
      <h2>Payment receipt</h2>
      <p>Hello ${escapeHtml(order.shippingAddress?.fullName || 'there')},</p>
      <p>Your payment was successful. Thank you for your order.</p>
      <p>Order ID: <strong>${escapeHtml(order.orderNumber)}</strong></p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <thead><tr style="background:#f3f4f6;">
          <th style="padding:8px;text-align:left;">Product</th><th>Qty</th><th>Unit price</th><th>Total</th>
        </tr></thead>
        <tbody>${rows}${totalRows}</tbody>
      </table>
    </div>`;
  return createEmailContent({ subject: `Payment receipt - ${order.orderNumber}`, html, text });
}

const ORDER_STATUS_COPY = {
  CONFIRMED: { subject: 'We received your order', headline: 'Thank you for your order!', body: 'Your order is confirmed and we are getting it ready.' },
  PENDING_PAYMENT: { subject: 'Your order is awaiting payment', headline: 'Your order is reserved', body: 'We will send you a payment link shortly to complete your order.' },
  PROCESSING: { subject: 'Your order is being prepared', headline: 'We are preparing your order', body: 'Our team is packing your items.' },
  SHIPPED: { subject: 'Your order has shipped', headline: 'Your order is on its way', body: 'Your parcel has left our warehouse.' },
  OUT_FOR_DELIVERY: { subject: 'Your order is out for delivery', headline: 'Arriving today', body: 'Your parcel is out for delivery.' },
  DELIVERED: { subject: 'Your order was delivered', headline: 'Delivered', body: 'Your parcel has been delivered. We hope you love it!' },
  CANCELLED: { subject: 'Your order was cancelled', headline: 'Order cancelled', body: 'Your order has been cancelled. Any payment taken will be refunded.' },
};

function buildOrderStatusEmailTemplate({ order, orderUrl }) {
  const copy = ORDER_STATUS_COPY[order.orderStatus] || ORDER_STATUS_COPY.CONFIRMED;
  const currency = escapeHtml(order.currency || 'AED');
  const money = (value) => `${currency} ${Number(value || 0).toFixed(2)}`;
  const name = escapeHtml(order.shippingAddress?.fullName || 'there');
  const rows = (order.items || []).map((item) => `
      <tr>
        <td style="padding:6px 0;">${escapeHtml(item.name)}${item.variantLabel ? ` <span style="color:#6b7280;">(${escapeHtml(item.variantLabel)})</span>` : ''} × ${Number(item.quantity)}</td>
        <td style="padding:6px 0;text-align:right;">${money(item.lineTotal)}</td>
      </tr>`).join('');
  const tracking = order.fulfillment?.trackingNumber
    ? `<p>Tracking: <strong>${escapeHtml(order.fulfillment.carrier || '')} ${escapeHtml(order.fulfillment.trackingNumber)}</strong></p>`
    : '';
  const link = orderUrl
    ? `<p style="margin:24px 0;"><a href="${escapeHtml(orderUrl)}" style="background:#111827;color:#fff;padding:10px 16px;text-decoration:none;border-radius:6px;display:inline-block;">View your order</a></p>`
    : '';

  const subject = `${copy.subject} · ${order.orderNumber}`;
  const text = `Hello ${order.shippingAddress?.fullName || ''},\n\n${copy.body}\nOrder ${order.orderNumber} — total ${order.currency} ${Number(order.grandTotal || 0).toFixed(2)}.${orderUrl ? `\n\n${orderUrl}` : ''}`;
  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #111827; max-width: 560px;">
      <h2 style="margin-bottom: 8px;">${escapeHtml(copy.headline)}</h2>
      <p>Hello ${name},</p>
      <p>${escapeHtml(copy.body)}</p>
      <p>Order number: <strong>${escapeHtml(order.orderNumber)}</strong></p>
      ${tracking}
      <table style="width:100%;border-collapse:collapse;border-top:1px solid #e5e7eb;margin-top:12px;">
        ${rows}
        <tr><td style="padding-top:12px;border-top:1px solid #e5e7eb;"><strong>Total</strong></td>
        <td style="padding-top:12px;border-top:1px solid #e5e7eb;text-align:right;"><strong>${money(order.grandTotal)}</strong></td></tr>
      </table>
      ${link}
    </div>
  `;

  return createEmailContent({ subject, html, text });
}

module.exports = {
  createEmailContent,
  buildCustomerVerificationEmailTemplate,
  buildOrderStatusEmailTemplate,
  buildPaymentReceiptEmailTemplate,
};
