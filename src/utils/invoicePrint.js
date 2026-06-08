const TEXT = {
  inn: '\u0418\u041d\u041d',
  company: '\u041a\u043e\u043c\u043f\u0430\u043d\u0438\u044f',
  client: '\u041a\u043b\u0438\u0435\u043d\u0442',
  supplier: '\u041f\u043e\u0441\u0442\u0430\u0432\u0449\u0438\u043a',
  warehouse: '\u0421\u043a\u043b\u0430\u0434',
  delivery: '\u0414\u043e\u0441\u0442\u0430\u0432\u043a\u0430',
  responsible: '\u041e\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0439',
  driver: '\u0412\u043e\u0434\u0438\u0442\u0435\u043b\u044c',
  agent: '\u0410\u0433\u0435\u043d\u0442',
  pickup: '\u0421\u0430\u043c\u043e\u0432\u044b\u0432\u043e\u0437',
  deliveryStatus: '\u0421\u0442\u0430\u0442\u0443\u0441 \u0434\u043e\u0441\u0442\u0430\u0432\u043a\u0438',
  unloaded: '\u041e\u0442\u0433\u0440\u0443\u0436\u0435\u043d\u043e',
  delivered: '\u0414\u043e\u0441\u0442\u0430\u0432\u043b\u0435\u043d\u043e',
  assigned: '\u041d\u0430\u0437\u043d\u0430\u0447\u0435\u043d',
  arrived: '\u041f\u0440\u0438\u0431\u044b\u043b',
  paid: '\u041e\u043f\u043b\u0430\u0447\u0435\u043d\u043e',
  balance: '\u0411\u0430\u043b\u0430\u043d\u0441',
  netAmount: '\u0427\u0438\u0441\u0442\u0430\u044f \u0441\u0443\u043c\u043c\u0430',
  total: '\u0418\u0442\u043e\u0433\u043e',
  note: '\u041a\u043e\u043c\u043c\u0435\u043d\u0442\u0430\u0440\u0438\u0439',
  invoice: '\u041d\u0430\u043a\u043b\u0430\u0434\u043d\u0430\u044f',
  saleInvoice: '\u041d\u0430\u043a\u043b\u0430\u0434\u043d\u0430\u044f \u043d\u0430 \u0434\u043e\u0441\u0442\u0430\u0432\u043a\u0443',
  purchaseInvoice: '\u041f\u0440\u0438\u0445\u043e\u0434\u043d\u0430\u044f \u043d\u0430\u043a\u043b\u0430\u0434\u043d\u0430\u044f',
  invoiceLoading: '\u0424\u043e\u0440\u043c\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u0435 \u043d\u0430\u043a\u043b\u0430\u0434\u043d\u043e\u0439',
  createdBy: '\u0421\u043e\u0437\u0434\u0430\u043b',
  createdAt: '\u0421\u043e\u0437\u0434\u0430\u043d\u043e',
  generatedAt: '\u0421\u0444\u043e\u0440\u043c\u0438\u0440\u043e\u0432\u0430\u043d\u043e',
  noSign: '-',
  noData: '-',
  noPrintWindow: '\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u043e\u0442\u043a\u0440\u044b\u0442\u044c \u043e\u043a\u043d\u043e \u043f\u0435\u0447\u0430\u0442\u0438',
  numberPrefix: '\u2116',
  from: '\u043e\u0442',
  item: '\u0422\u043e\u0432\u0430\u0440',
  unit: '\u0415\u0434.',
  quantity: '\u041a\u043e\u043b-\u0432\u043e',
  price: '\u0426\u0435\u043d\u0430',
  currency: '\u0441\u043e\u043c',
};

const SALE_STATUS_LABELS = {
  draft: 'Черновик',
  confirmed: 'Подтверждена',
  shipped: 'Отгружена',
  delivered: 'Доставлена',
  payment_pending: 'Оплата на проверке',
  payment_rejected: 'Оплата отклонена',
  completed: 'Завершена',
  cancelled: 'Отменена',
};

const DELIVERY_STATUS_LABELS = {
  pending: 'Ожидает',
  delivered: 'Доставлен',
  not_delivered: 'Не доставлен',
};

const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

const formatMoney = (value) => {
  const numeric = Number(value || 0);

  if (Number.isNaN(numeric)) {
    return escapeHtml(value || '0.00');
  }

  return numeric.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + ` ${TEXT.currency}`;
};

const normalizeEntity = (entity, fallbackName = TEXT.noData) => {
  if (entity && typeof entity === 'object' && !Array.isArray(entity)) {
    return entity;
  }

  return { name: entity || fallbackName };
};

const getPackageSummary = (item) => {
  if (!item?.package_name || !item?.package_quantity) {
    return '';
  }

  const packageCount = escapeHtml(item.package_quantity);
  const packageName = escapeHtml(item.package_name);
  const baseQuantity = escapeHtml(item.quantity || '0');
  const baseUnit = escapeHtml(item.unit_display || item.unit || '');

  return `${packageCount} ${packageName} = ${baseQuantity} ${baseUnit}`.trim();
};

const getQuantityCellHtml = (item) => {
  const baseQuantity = escapeHtml(item.quantity || '0');
  const packageSummary = getPackageSummary(item);

  if (!packageSummary) {
    return `<td class="num">${baseQuantity}</td>`;
  }

  return `
    <td class="num">
      <div>${baseQuantity}</div>
      <div class="muted">${packageSummary}</div>
    </td>
  `;
};

const personBlock = (title, person) => `
  <section class="box">
    <h2>${escapeHtml(title)}</h2>
    <p class="strong">${escapeHtml(person?.legal_name || person?.name || TEXT.noData)}</p>
    <p>${escapeHtml(person?.address || '')}</p>
    <p>${escapeHtml([person?.inn && `${TEXT.inn} ${person.inn}`, person?.phone, person?.email].filter(Boolean).join(' | '))}</p>
  </section>
`;

const rowsHtml = (items = []) =>
  items
    .map(
      (item, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>
            <div class="strong">${escapeHtml(item.product_name || TEXT.noData)}</div>
            <div class="muted">${escapeHtml([item.sku, item.barcode].filter(Boolean).join(' | '))}</div>
          </td>
          <td>${escapeHtml(item.unit_display || item.unit || '')}</td>
          ${getQuantityCellHtml(item)}
          <td class="num">${formatMoney(item.price)}</td>
          <td class="num">${formatMoney(item.total)}</td>
        </tr>
      `
    )
    .join('');

const signaturesHtml = (signatures = {}) =>
  Object.entries(signatures)
    .map(
      ([label, value]) => `
        <div class="signature">
          <div class="line"></div>
          <span>${escapeHtml(value || label.replaceAll('_', ' '))}</span>
        </div>
      `
    )
    .join('');

const isSaleInvoice = (invoice) =>
  Boolean(
    invoice?.customer_name ||
      invoice?.delivery_responsible_type ||
      invoice?.assigned_agent_name ||
      invoice?.payment_marked_at ||
      invoice?.payment_reviewed_at
  );

const getCompanyData = (invoice) =>
  normalizeEntity(invoice?.company, invoice?.company_name || TEXT.company);

const getCounterpartyData = (invoice, saleInvoice) => {
  if (invoice?.counterparty && typeof invoice.counterparty === 'object') {
    return invoice.counterparty;
  }

  if (saleInvoice) {
    if (invoice?.customer && typeof invoice.customer === 'object') {
      return invoice.customer;
    }

    return normalizeEntity(
      {
        name: invoice?.customer_name || TEXT.client,
        phone: invoice?.customer_phone || '',
      },
      TEXT.client
    );
  }

  return normalizeEntity(invoice?.supplier_name || invoice?.supplier?.name || TEXT.supplier);
};

const getWarehouseData = (invoice) =>
  normalizeEntity(invoice?.warehouse, invoice?.warehouse_name || TEXT.warehouse);

const getDeliveryResponsibleLabel = (invoice) => {
  if (invoice?.delivery_responsible_type === 'pickup') {
    return TEXT.pickup;
  }

  if (invoice?.delivery_responsible_type === 'driver') {
    return invoice?.assigned_driver_name || TEXT.driver;
  }

  if (invoice?.delivery_responsible_type === 'agent') {
    return invoice?.assigned_agent_name || TEXT.agent;
  }

  return invoice?.assigned_driver_name || invoice?.assigned_agent_name || invoice?.signatures?.driver || TEXT.noData;
};

const looksBrokenText = (value) =>
  typeof value === 'string' && /[РСЃ]/.test(value.slice(0, 4));

const getSaleStatusLabel = (invoice) => {
  if (invoice?.status_display && !looksBrokenText(invoice.status_display)) {
    return invoice.status_display;
  }

  return SALE_STATUS_LABELS[invoice?.status] || invoice?.status || TEXT.noData;
};

const getDeliveryStatusLabel = (invoice) => {
  if (invoice?.delivery_status_display && !looksBrokenText(invoice.delivery_status_display)) {
    return invoice.delivery_status_display;
  }

  return DELIVERY_STATUS_LABELS[invoice?.delivery_status] || invoice?.delivery_status || TEXT.noData;
};

const getDeliveryBlockHtml = (invoice, saleInvoice) => {
  if (saleInvoice) {
    return `
      <section class="box">
        <h2>${TEXT.delivery}</h2>
        <p>${TEXT.responsible}: ${escapeHtml(getDeliveryResponsibleLabel(invoice))}</p>
        <p>${TEXT.deliveryStatus}: ${escapeHtml(getDeliveryStatusLabel(invoice))}</p>
        <p>${TEXT.unloaded}: ${escapeHtml(invoice.unloaded_at || TEXT.noData)}</p>
        <p>${TEXT.delivered}: ${escapeHtml(invoice.delivered_at || TEXT.noData)}</p>
      </section>
    `;
  }

  return `
    <section class="box">
      <h2>${TEXT.delivery}</h2>
      <p>${TEXT.driver}: ${escapeHtml(invoice.assigned_driver_name || invoice.signatures?.driver || TEXT.noData)}</p>
      <p>${TEXT.assigned}: ${escapeHtml(invoice.assigned_at || TEXT.noData)}</p>
      <p>${TEXT.arrived}: ${escapeHtml(invoice.arrived_at || TEXT.noData)}</p>
    </section>
  `;
};

const getTotalsHtml = (invoice, saleInvoice) => {
  if (saleInvoice) {
    return `
      <section class="totals">
        <div><span>${TEXT.paid}</span><strong>${formatMoney(invoice.paid_amount)}</strong></div>
        <div><span>${TEXT.balance}</span><strong>${formatMoney(invoice.balance)}</strong></div>
        <div><span>${TEXT.netAmount}</span><strong>${formatMoney(invoice.net_amount ?? invoice.total_amount)}</strong></div>
        <div class="grand"><span>${TEXT.total}</span><strong>${formatMoney(invoice.total_amount)}</strong></div>
      </section>
    `;
  }

  return `
    <section class="totals">
      <div><span>${TEXT.paid}</span><strong>${formatMoney(invoice.paid_amount)}</strong></div>
      <div><span>${TEXT.balance}</span><strong>${formatMoney(invoice.balance)}</strong></div>
      <div class="grand"><span>${TEXT.total}</span><strong>${formatMoney(invoice.total_amount)}</strong></div>
    </section>
  `;
};

const getNoteText = (invoice, saleInvoice) => {
  if (saleInvoice) {
    return invoice.note || invoice.delivery_note || invoice.payment_rejection_note || invoice.warehouse_note || TEXT.noData;
  }

  return invoice.note || invoice.driver_note || invoice.warehouse_note || TEXT.noData;
};

const getInvoiceTitle = (invoice, saleInvoice) => {
  if (saleInvoice) {
    return TEXT.saleInvoice;
  }

  if (invoice?.supplier_name || invoice?.supplier) {
    return TEXT.purchaseInvoice;
  }

  return TEXT.invoice;
};

const buildInvoiceHtml = (invoice) => {
  const saleInvoice = isSaleInvoice(invoice);
  const company = getCompanyData(invoice);
  const counterparty = getCounterpartyData(invoice, saleInvoice);
  const warehouse = getWarehouseData(invoice);
  const title = getInvoiceTitle(invoice, saleInvoice);
  const counterpartyLabel = saleInvoice ? TEXT.client : TEXT.supplier;

  return `
<!doctype html>
<html lang="ru">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=utf-8">
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} ${escapeHtml(invoice.number || '')}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      color: #111827;
      font-family: Arial, sans-serif;
      font-size: 13px;
      background: #f3f4f6;
    }
    .page {
      max-width: 960px;
      margin: 0 auto;
      padding: 32px;
      background: #fff;
      border: 1px solid #e5e7eb;
    }
    .top {
      display: flex;
      justify-content: space-between;
      gap: 24px;
      border-bottom: 2px solid #111827;
      padding-bottom: 18px;
      margin-bottom: 20px;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 24px;
      line-height: 1.2;
    }
    h2 {
      margin: 0 0 8px;
      font-size: 12px;
      color: #6b7280;
      text-transform: uppercase;
    }
    p { margin: 3px 0; }
    .meta {
      min-width: 220px;
      text-align: right;
      color: #374151;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }
    .box {
      min-height: 96px;
      padding: 12px;
      border: 1px solid #d1d5db;
      border-radius: 6px;
    }
    .strong { font-weight: 700; }
    .muted { color: #6b7280; font-size: 12px; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 16px;
    }
    th, td {
      padding: 8px;
      border: 1px solid #d1d5db;
      vertical-align: top;
    }
    th {
      background: #f9fafb;
      color: #374151;
      text-align: left;
      font-size: 12px;
      text-transform: uppercase;
    }
    .num { text-align: right; white-space: nowrap; }
    .totals {
      width: 320px;
      margin: 18px 0 0 auto;
    }
    .totals div {
      display: flex;
      justify-content: space-between;
      padding: 6px 0;
      border-bottom: 1px solid #e5e7eb;
    }
    .totals .grand {
      font-size: 16px;
      font-weight: 700;
      border-bottom: 2px solid #111827;
    }
    .note {
      margin-top: 18px;
      padding: 12px;
      min-height: 52px;
      border: 1px solid #d1d5db;
      border-radius: 6px;
    }
    .signatures {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 18px;
      margin-top: 44px;
    }
    .line {
      border-bottom: 1px solid #111827;
      height: 28px;
      margin-bottom: 6px;
    }
    .signature span {
      color: #374151;
      font-size: 12px;
    }
    @media print {
      body { padding: 0; background: #fff; }
      .page { max-width: none; border: 0; padding: 0; }
    }
  </style>
</head>
<body>
  <main class="page">
    <header class="top">
      <div>
        <h1>${escapeHtml(title)}</h1>
        <p class="strong">${TEXT.numberPrefix} ${escapeHtml(invoice.number || invoice.id || TEXT.noData)} ${TEXT.from} ${escapeHtml(invoice.date || TEXT.noData)}</p>
        <p>${escapeHtml(getSaleStatusLabel(invoice))}</p>
      </div>
      <div class="meta">
        <p>${TEXT.createdBy}: ${escapeHtml(invoice.created_by_name || TEXT.noData)}</p>
        <p>${TEXT.createdAt}: ${escapeHtml(invoice.created_at || TEXT.noData)}</p>
        <p>${TEXT.generatedAt}: ${escapeHtml(invoice.generated_at || TEXT.noData)}</p>
      </div>
    </header>

    <div class="grid">
      ${personBlock(TEXT.company, company)}
      ${personBlock(counterpartyLabel, counterparty)}
      <section class="box">
        <h2>${TEXT.warehouse}</h2>
        <p class="strong">${escapeHtml(warehouse?.name || TEXT.noData)}</p>
        <p>${escapeHtml(warehouse?.address || '')}</p>
      </section>
      ${getDeliveryBlockHtml(invoice, saleInvoice)}
    </div>

    <table>
      <thead>
        <tr>
          <th>${TEXT.numberPrefix}</th>
          <th>${TEXT.item}</th>
          <th>${TEXT.unit}</th>
          <th class="num">${TEXT.quantity}</th>
          <th class="num">${TEXT.price}</th>
          <th class="num">${TEXT.total}</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml(invoice.items)}
      </tbody>
    </table>

    ${getTotalsHtml(invoice, saleInvoice)}

    <section class="note">
      <h2>${TEXT.note}</h2>
      <p>${escapeHtml(getNoteText(invoice, saleInvoice))}</p>
    </section>

    <section class="signatures">
      ${signaturesHtml(invoice.signatures)}
    </section>
  </main>
</body>
</html>
`;
};

export const openInvoicePrintWindow = () => {
  const printWindow = window.open('', '_blank', 'width=1024,height=768');

  if (!printWindow) {
    throw new Error(TEXT.noPrintWindow);
  }

  const html = `<!doctype html>
<html lang="ru">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=utf-8">
  <meta charset="utf-8" />
  <title>${TEXT.invoiceLoading}</title>
</head>
<body style="font-family: Arial, sans-serif; padding: 24px;">${TEXT.invoiceLoading}...</body>
</html>`;

  printWindow.document.open('text/html', 'replace');
  printWindow.document.write(html);
  printWindow.document.close();

  return printWindow;
};

export const printInvoice = (invoice, printWindow = openInvoicePrintWindow()) => {
  printWindow.document.open('text/html', 'replace');
  printWindow.document.write(buildInvoiceHtml(invoice));
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 100);
};
