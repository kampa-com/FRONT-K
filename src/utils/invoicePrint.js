const TEXT = {
  inn: '\u0418\u041d\u041d',
  company: '\u041a\u043e\u043c\u043f\u0430\u043d\u0438\u044f',
  client: '\u041a\u043b\u0438\u0435\u043d\u0442',
  supplier: '\u041f\u043e\u0441\u0442\u0430\u0432\u0449\u0438\u043a',
  warehouse: '\u0421\u043a\u043b\u0430\u0434',
  delivery: '\u0414\u043e\u0441\u0442\u0430\u0432\u043a\u0430',
  driver: '\u0412\u043e\u0434\u0438\u0442\u0435\u043b\u044c',
  agent: '\u0410\u0433\u0435\u043d\u0442',
  agentFullName: '\u0424\u0418\u041e \u0430\u0433\u0435\u043d\u0442\u0430',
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

const PURCHASE_STATUS_LABELS = {
  draft: 'Черновик',
  confirmed: 'Подтверждена',
  assigned: 'Назначен водитель',
  in_transit: 'В пути',
  arrived: 'Прибыла на склад',
  received: 'Принята на склад',
  completed: 'Завершена',
  cancelled: 'Отменена',
};

const SIGNATURE_LABELS = {
  created_by: 'Составил',
  manager: 'Менеджер',
  agent: 'Агент',
  driver: 'Водитель',
  warehouse_worker: 'Кладовщик',
  supplier: 'Поставщик',
  customer: 'Клиент',
  receiver: 'Принял',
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

const getDisplayName = (entity) => {
  if (!entity) {
    return '';
  }

  if (typeof entity === 'string') {
    return entity;
  }

  if (typeof entity !== 'object' || Array.isArray(entity)) {
    return '';
  }

  return (
    entity.full_name ||
    entity.name ||
    entity.legal_name ||
    entity.username ||
    entity.email ||
    [entity.first_name, entity.last_name].filter(Boolean).join(' ')
  );
};

const getPackageSummary = (item) => {
  if (!item?.package_name || !item?.package_quantity) {
    return '';
  }

  const packageCount = escapeHtml(item.package_quantity);
  const packageName = escapeHtml(item.package_name);

  return `${packageCount} ${packageName}`.trim();
};

const getBaseQuantitySummary = (item) => {
  const baseQuantity = escapeHtml(item.quantity || '0');
  const baseUnit = escapeHtml(item.unit_display || item.unit || '');

  return `${baseQuantity} ${baseUnit}`.trim();
};

const getQuantityCellHtml = (item) => {
  const packageSummary = getPackageSummary(item);
  const baseQuantitySummary = getBaseQuantitySummary(item);

  if (!packageSummary) {
    return `<td class="num">${baseQuantitySummary}</td>`;
  }

  return `
    <td class="num">
      <div>${packageSummary}</div>
      <div class="muted">${baseQuantitySummary}</div>
    </td>
  `;
};

const rowsHtml = (items = []) =>
  items
    .map(
      (item, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>
            <div class="strong">${escapeHtml(item.product_name || TEXT.noData)}</div>
            <div class="muted">${escapeHtml(item.barcode || '')}</div>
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
    .filter(([label, value]) => SIGNATURE_LABELS[label] && value)
    .map(
      ([label, value]) => `
        <div class="signature">
          <div class="line"></div>
          <span>${escapeHtml(SIGNATURE_LABELS[label])}: ${escapeHtml(value)}</span>
        </div>
      `
    )
    .join('');

const isSaleInvoice = (invoice) =>
  invoice?.__documentType === 'sale' ||
  (invoice?.__documentType !== 'purchase' &&
    Boolean(
      invoice?.sale_type ||
        invoice?.customer ||
        invoice?.customer_name ||
        invoice?.retail_customer_name ||
        invoice?.customer_phone ||
        invoice?.delivery_responsible_type ||
        invoice?.delivery_status ||
        invoice?.assigned_agent ||
        invoice?.assigned_agent_name ||
        invoice?.payment_marked_at ||
        invoice?.payment_reviewed_at
    ));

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
        name: invoice?.customer_name || invoice?.retail_customer_name || TEXT.client,
        phone: invoice?.customer_phone || '',
      },
      TEXT.client
    );
  }

  return normalizeEntity(invoice?.supplier_name || invoice?.supplier?.name || TEXT.supplier);
};

const getWarehouseData = (invoice) =>
  normalizeEntity(invoice?.warehouse, invoice?.warehouse_name || TEXT.warehouse);

const getAgentFullName = (invoice) =>
  invoice?.assigned_agent_name ||
  invoice?.agent_name ||
  invoice?.agent_full_name ||
  invoice?.agent?.full_name ||
  invoice?.delivery_responsible_name ||
  invoice?.responsible_name ||
  getDisplayName(invoice?.assigned_agent) ||
  getDisplayName(invoice?.agent) ||
  getDisplayName(invoice?.delivery_responsible) ||
  getDisplayName(invoice?.manager) ||
  getDisplayName(invoice?.created_by) ||
  TEXT.noData;

const looksBrokenText = (value) =>
  typeof value === 'string' && /[РСЃ]/.test(value.slice(0, 4));

const getStatusLabel = (invoice, saleInvoice) => {
  if (invoice?.status_display && !looksBrokenText(invoice.status_display)) {
    return invoice.status_display;
  }

  const labels = saleInvoice ? SALE_STATUS_LABELS : PURCHASE_STATUS_LABELS;
  return labels[invoice?.status] || invoice?.status || TEXT.noData;
};

const getTotalsHtml = (invoice, saleInvoice) => {
  if (saleInvoice) {
    return `
      <section class="totals">
        <div><span>${TEXT.paid}</span><strong>${formatMoney(invoice.paid_amount)}</strong></div>
        <div><span>${TEXT.netAmount}</span><strong>${formatMoney(invoice.net_amount ?? invoice.total_amount)}</strong></div>
        <div class="grand"><span>${TEXT.total}</span><strong>${formatMoney(invoice.total_amount)}</strong></div>
      </section>
    `;
  }

  return `
    <section class="totals">
      <div><span>${TEXT.paid}</span><strong>${formatMoney(invoice.paid_amount)}</strong></div>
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
  const companyContacts = [company?.address, company?.phone, company?.email]
    .filter(Boolean)
    .join(', ');
  const counterpartyContacts = saleInvoice
    ? ''
    : [counterparty?.address, counterparty?.phone, counterparty?.email].filter(Boolean).join(', ');
  const signatureContent = signaturesHtml(invoice.signatures);

  return `
<!doctype html>
<html lang="ru">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=utf-8">
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} ${escapeHtml(invoice.number || '')}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 8px;
      color: #000;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 12px;
      line-height: 1.2;
      background: #fff;
    }
    .page {
      max-width: 190mm;
      margin: 0 auto;
      padding: 5mm;
      background: #fff;
    }
    .top {
      display: block;
      margin-bottom: 4px;
      text-align: center;
    }
    h1 {
      margin: 0;
      font-size: 15px;
      line-height: 1.1;
      font-weight: 700;
    }
    h2 {
      margin: 0 0 2px;
      font-size: 11px;
      color: #000;
    }
    p { margin: 0; }
    .meta {
      margin-top: 2px;
      font-size: 11px;
      color: #000;
    }
    .info-table {
      width: 100%;
      margin: 0 0 4px;
      border-collapse: collapse;
      table-layout: fixed;
    }
    .info-table th,
    .info-table td {
      padding: 1.5px 3px;
      border: 1px solid #000;
      font-size: 11px;
      line-height: 1.1;
      vertical-align: middle;
    }
    .info-table th {
      width: 18%;
      background: transparent;
      text-transform: none;
      font-weight: 400;
    }
    .info-table td {
      width: 32%;
    }
    .strong { font-weight: 700; }
    .muted { color: #333; font-size: 10px; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 0;
    }
    th, td {
      padding: 2px 3px;
      border: 1px solid #000;
      vertical-align: middle;
      overflow-wrap: anywhere;
    }
    th {
      background: transparent;
      color: #000;
      text-align: center;
      font-size: 10.5px;
      text-transform: none;
    }
    thead { display: table-header-group; }
    tfoot { display: table-footer-group; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    .num { text-align: right; white-space: nowrap; }
    .totals {
      width: 42%;
      margin: 0 0 0 auto;
      border: 1px solid #000;
      border-top: 0;
      break-inside: avoid;
    }
    .totals div {
      display: flex;
      justify-content: space-between;
      padding: 2px 4px;
      border-bottom: 1px solid #000;
    }
    .totals .grand {
      font-size: 12px;
      font-weight: 700;
      border-bottom: 0;
    }
    .note {
      margin-top: 4px;
      padding: 3px;
      min-height: 18px;
      border: 1px solid #000;
      break-inside: avoid;
    }
    .signatures {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
      margin-top: 12px;
      break-inside: avoid;
    }
    .line {
      border-bottom: 1px solid #000;
      height: 14px;
      margin-bottom: 2px;
    }
    .signature span {
      color: #000;
      font-size: 11px;
    }
    @media print {
      html, body { width: 100%; }
      body {
        padding: 0;
        background: #fff;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .page { max-width: none; padding: 0; }
    }
  </style>
</head>
<body>
  <main class="page">
    <header class="top">
      <h1>${escapeHtml(title)} ${TEXT.numberPrefix} ${escapeHtml(invoice.number || invoice.id || TEXT.noData)} ${TEXT.from} ${escapeHtml(invoice.date || TEXT.noData)}</h1>
      <div class="meta">${escapeHtml(getStatusLabel(invoice, saleInvoice))}</div>
    </header>

    <table class="info-table">
      <tbody>
        <tr>
          <th>${counterpartyLabel}</th>
          <td><strong>${escapeHtml(counterparty?.legal_name || counterparty?.name || TEXT.noData)}</strong></td>
          <th>${TEXT.company}</th>
          <td><strong>${escapeHtml(company?.legal_name || company?.name || TEXT.noData)}</strong></td>
        </tr>
        <tr>
          <th>${TEXT.inn}</th>
          <td>${escapeHtml(counterparty?.inn || TEXT.noData)}</td>
          <th>${TEXT.inn}</th>
          <td>${escapeHtml(company?.inn || TEXT.noData)}</td>
        </tr>
        <tr>
          <th>Контакты</th>
          <td>${escapeHtml(counterpartyContacts || TEXT.noData)}</td>
          <th>Контакты</th>
          <td>${escapeHtml(companyContacts || TEXT.noData)}</td>
        </tr>
        <tr>
          <th>${TEXT.warehouse}</th>
          <td>${escapeHtml(warehouse?.name || TEXT.noData)}</td>
          ${
            saleInvoice
              ? `<th>${TEXT.agentFullName}</th>
          <td>${escapeHtml(getAgentFullName(invoice))}</td>`
              : `<th>${TEXT.driver}</th>
          <td>${escapeHtml(invoice?.assigned_driver_name || TEXT.noData)}</td>`
          }
        </tr>
      </tbody>
    </table>

    <table class="items-table">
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

    ${
      signatureContent
        ? `<section class="signatures">
      ${signatureContent}
    </section>`
        : ''
    }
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
