import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { DatePicker, Input, Modal, Pagination, Select, Spin, Table, message } from 'antd';
import dayjs from 'dayjs';
import { FileText, Minus, Pencil, Plus, Search, Trash2, Users, WalletCards } from 'lucide-react';
import { Button, Card, CardContent } from '@/components/ui';
import {
  useAddCustomerManualDebtMutation,
  useDeleteCustomerMutation,
  useGetCustomerDebtHistoryQuery,
  useGetCustomerSalesQuery,
  useGetCustomersQuery,
  useSettleCustomerManualDebtMutation,
} from '@/api/customerApi';
import { useCreatePaymentMutation, useGetCashboxesQuery } from '@/api/financeApi';
import {
  useAddSupplierManualDebtMutation,
  useDeleteSupplierMutation,
  useGetSupplierDebtHistoryQuery,
  useGetSupplierPurchasesQuery,
  useGetSuppliersQuery,
  useSettleSupplierManualDebtMutation,
} from '@/api/supplierApi';
import { selectCurrentUser } from '@/store/slices/authSlice';
import { getRows } from '@/utils/apiList';
import styles from './CounterpartyListPage.module.scss';

const ADMIN_ROLES = ['super_admin', 'company_admin', 'manager'];

const SOURCE_TYPE_LABELS = {
  sale: 'РџСЂРѕРґР°Р¶Р°',
  purchase: 'Р—Р°РєСѓРїРєР°',
  payment: 'РџР»Р°С‚РµР¶',
  manual: 'Р СѓС‡РЅРѕР№ РґРѕР»Рі',
};

const DIRECTION_LABELS = {
  increase: 'РЈРІРµР»РёС‡РµРЅРёРµ',
  decrease: 'РџРѕРіР°С€РµРЅРёРµ',
};

const PRICE_TYPE_LABELS = {
  standard: 'РЎС‚Р°РЅРґР°СЂС‚РЅР°СЏ С†РµРЅР°',
  regional: 'Р РµРіРёРѕРЅР°Р»СЊРЅР°СЏ С†РµРЅР°',
  vip: 'VIP С†РµРЅР°',
};

const PAYMENT_METHOD_OPTIONS = [
  { value: 'cash', label: 'РќР°Р»РёС‡РЅС‹Рµ' },
  { value: 'bank_transfer', label: 'Р‘Р°РЅРєРѕРІСЃРєРёР№ РїРµСЂРµРІРѕРґ' },
  { value: 'card', label: 'РљР°СЂС‚Р°' },
  { value: 'other', label: 'Р”СЂСѓРіРѕРµ' },
];

const formatMoney = (value) => `${Number(value || 0).toLocaleString('ru-RU')} KGS`;
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('ru-RU') : '-');
const getHistoryRows = (data) => (Array.isArray(data) ? data : data?.results || data?.items || []);
const today = () => dayjs().format('YYYY-MM-DD');
const getPartyInn = (party) => party?.inn || party?.tin || party?.iin || party?.tax_id || '-';
const getPartyPhone = (party) =>
  party?.phone || party?.phone_number || party?.phoneNumber || party?.contact_phone || '-';
const MANUAL_DEBT_ACTIONS = {
  add: 'add',
  settle: 'settle',
};

const CounterpartyListPage = ({ partyType = 'all' }) => {
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);

  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [historyParty, setHistoryParty] = useState(null);
  const [historyFilters, setHistoryFilters] = useState({
    source_type: undefined,
    direction: undefined,
    search: '',
    start_date: undefined,
    end_date: undefined,
  });
  const [manualDebtParty, setManualDebtParty] = useState(null);
  const [manualDebtAction, setManualDebtAction] = useState(MANUAL_DEBT_ACTIONS.add);
  const [manualDebtForm, setManualDebtForm] = useState({
    date: today(),
    amount: '',
    note: '',
  });
  const [paymentDebtParty, setPaymentDebtParty] = useState(null);
  const [paymentDebtForm, setPaymentDebtForm] = useState({
    date: today(),
    document: undefined,
    cashbox: undefined,
    method: 'cash',
    amount: '',
    note: '',
  });

  const showCustomers = partyType === 'all' || partyType === 'customer';
  const showSuppliers = partyType === 'all' || partyType === 'supplier';
  const canManageManualDebt = ADMIN_ROLES.includes(currentUser?.role);

  const basePath =
    partyType === 'customer' ? '/customers' : partyType === 'supplier' ? '/suppliers' : '/counterparties';
  const title =
    partyType === 'customer'
      ? 'РљР»РёРµРЅС‚С‹'
      : partyType === 'supplier'
        ? 'РџРѕСЃС‚Р°РІС‰РёРєРё'
        : 'РљР»РёРµРЅС‚С‹ Рё РїРѕСЃС‚Р°РІС‰РёРєРё';
  const emptyText =
    partyType === 'customer'
      ? 'РЎРїРёСЃРѕРє РєР»РёРµРЅС‚РѕРІ РїСѓСЃС‚'
      : partyType === 'supplier'
        ? 'РЎРїРёСЃРѕРє РїРѕСЃС‚Р°РІС‰РёРєРѕРІ РїСѓСЃС‚'
        : 'РЎРїРёСЃРѕРє РєР»РёРµРЅС‚РѕРІ Рё РїРѕСЃС‚Р°РІС‰РёРєРѕРІ РїСѓСЃС‚';

  const { data: customersData, isLoading: isLoadingCustomers, error: customersError } = useGetCustomersQuery(
    {
      page_size: 200,
      ...(searchTerm ? { search: searchTerm } : {}),
    },
    { skip: !showCustomers }
  );

  const { data: suppliersData, isLoading: isLoadingSuppliers, error: suppliersError } = useGetSuppliersQuery(
    {
      page_size: 200,
      ...(searchTerm ? { search: searchTerm } : {}),
    },
    { skip: !showSuppliers }
  );

  const { data: cashboxesData, isLoading: isLoadingCashboxes } = useGetCashboxesQuery(
    { page_size: 200 },
    { skip: !canManageManualDebt }
  );

  const { data: customerSalesData, isLoading: isLoadingCustomerSales } = useGetCustomerSalesQuery(
    paymentDebtParty?.id,
    {
      skip: !paymentDebtParty || paymentDebtParty.partyType !== 'customer',
    }
  );

  const { data: supplierPurchasesData, isLoading: isLoadingSupplierPurchases } = useGetSupplierPurchasesQuery(
    paymentDebtParty?.id,
    {
      skip: !paymentDebtParty || paymentDebtParty.partyType !== 'supplier',
    }
  );

  const [deleteCustomer] = useDeleteCustomerMutation();
  const [deleteSupplier] = useDeleteSupplierMutation();
  const [addCustomerManualDebt, { isLoading: isAddingManualDebt }] = useAddCustomerManualDebtMutation();
  const [settleCustomerManualDebt, { isLoading: isSettlingCustomerManualDebt }] =
    useSettleCustomerManualDebtMutation();
  const [addSupplierManualDebt, { isLoading: isAddingSupplierManualDebt }] =
    useAddSupplierManualDebtMutation();
  const [settleSupplierManualDebt, { isLoading: isSettlingSupplierManualDebt }] =
    useSettleSupplierManualDebtMutation();
  const [createPayment, { isLoading: isCreatingPayment }] = useCreatePaymentMutation();

  const historyQueryParams = useMemo(
    () => ({
      id: historyParty?.id,
      page_size: 200,
      ...(historyFilters.source_type ? { source_type: historyFilters.source_type } : {}),
      ...(historyFilters.direction ? { direction: historyFilters.direction } : {}),
      ...(historyFilters.search ? { search: historyFilters.search } : {}),
      ...(historyFilters.start_date ? { start_date: historyFilters.start_date } : {}),
      ...(historyFilters.end_date ? { end_date: historyFilters.end_date } : {}),
    }),
    [historyFilters, historyParty]
  );

  const { data: customerDebtHistory, isLoading: isLoadingCustomerDebtHistory } = useGetCustomerDebtHistoryQuery(
    historyQueryParams,
    { skip: !historyParty || historyParty.partyType !== 'customer' }
  );

  const { data: supplierDebtHistory, isLoading: isLoadingSupplierDebtHistory } = useGetSupplierDebtHistoryQuery(
    historyQueryParams,
    { skip: !historyParty || historyParty.partyType !== 'supplier' }
  );

  const historyRows = getHistoryRows(
    historyParty?.partyType === 'customer' ? customerDebtHistory : supplierDebtHistory
  );

  const parties = useMemo(
    () => [
      ...(showCustomers ? getRows(customersData).map((item) => ({ ...item, partyType: 'customer' })) : []),
      ...(showSuppliers ? getRows(suppliersData).map((item) => ({ ...item, partyType: 'supplier' })) : []),
    ],
    [customersData, showCustomers, showSuppliers, suppliersData]
  );

  const cashboxes = getRows(cashboxesData);
  const customerSales = getRows(customerSalesData);
  const supplierPurchases = getRows(supplierPurchasesData);
  const debtDocuments = paymentDebtParty?.partyType === 'customer' ? customerSales : supplierPurchases;

  const debtDocumentOptions = debtDocuments
    .filter((item) => (item.balance !== undefined ? Number(item.balance) > 0 : true))
    .map((item) => ({
      value: item.id,
      label: `${item.number || `#${item.id}`} В· РґРѕР»Рі ${formatMoney(item.balance || item.total_amount || 0)}`,
    }));

  const totalParties = parties.length;
  const paginatedParties = parties.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    if (customersError || suppliersError) {
      message.error('РћС€РёР±РєР° РїСЂРё Р·Р°РіСЂСѓР·РєРµ РєР»РёРµРЅС‚РѕРІ Рё РїРѕСЃС‚Р°РІС‰РёРєРѕРІ');
    }
  }, [customersError, suppliersError]);

  const handleDelete = async (party) => {
    try {
      if (party.partyType === 'customer') {
        await deleteCustomer(party.id).unwrap();
        message.success('РљР»РёРµРЅС‚ СѓРґР°Р»РµРЅ');
      } else {
        await deleteSupplier(party.id).unwrap();
        message.success('РџРѕСЃС‚Р°РІС‰РёРє СѓРґР°Р»РµРЅ');
      }
    } catch (error) {
      console.error('Delete party error:', error);
      message.error('РћС€РёР±РєР° РїСЂРё СѓРґР°Р»РµРЅРёРё');
    }
  };

  const handleOpenHistory = (party) => {
    setHistoryParty(party);
    setHistoryFilters({
      source_type: undefined,
      direction: undefined,
      search: '',
      start_date: undefined,
      end_date: undefined,
    });
  };

  const handleCloseManualDebt = () => {
    setManualDebtParty(null);
    setManualDebtAction(MANUAL_DEBT_ACTIONS.add);
    setManualDebtAction(MANUAL_DEBT_ACTIONS.add);
    setManualDebtAction(MANUAL_DEBT_ACTIONS.add);
    setManualDebtForm({
      date: today(),
      amount: '',
      note: '',
    });
  };

  const handleClosePaymentDebt = () => {
    setPaymentDebtParty(null);
    setPaymentDebtForm({
      date: today(),
      document: undefined,
      cashbox: undefined,
      method: 'cash',
      amount: '',
      note: '',
    });
  };

  const handleManualDebtSubmit = async () => {
    if (!manualDebtParty) {
      return;
    }

    const amount = Number(manualDebtForm.amount);

    if (!manualDebtForm.date || amount <= 0) {
      message.error('Укажите дату и сумму больше нуля');
      return;
    }

    try {
      const payload = {
        id: manualDebtParty.id,
        date: manualDebtForm.date,
        amount: amount.toFixed(2),
        note: manualDebtForm.note,
      };

      if (manualDebtParty.partyType === 'customer') {
        if (manualDebtAction === MANUAL_DEBT_ACTIONS.settle) {
          await settleCustomerManualDebt(payload).unwrap();
        } else {
          await addCustomerManualDebt(payload).unwrap();
        }
      } else if (manualDebtAction === MANUAL_DEBT_ACTIONS.settle) {
        await settleSupplierManualDebt(payload).unwrap();
      } else {
        await addSupplierManualDebt(payload).unwrap();
      }

      message.success(
        manualDebtAction === MANUAL_DEBT_ACTIONS.settle
          ? 'Ручное списание долга выполнено'
          : 'Ручной долг добавлен'
      );
      handleCloseManualDebt();
    } catch (error) {
      console.error('Manual debt operation error:', error);
      message.error(
        error?.data?.detail ||
          (manualDebtAction === MANUAL_DEBT_ACTIONS.settle
            ? 'Не удалось списать долг вручную'
            : 'Не удалось добавить ручной долг')
      );
    }
  };

  const handlePaymentDebtSubmit = async () => {
    if (!paymentDebtParty) {
      return;
    }

    if (
      !paymentDebtForm.date ||
      !paymentDebtForm.document ||
      !paymentDebtForm.cashbox ||
      Number(paymentDebtForm.amount) <= 0
    ) {
      message.error('Р—Р°РїРѕР»РЅРёС‚Рµ РґРѕРєСѓРјРµРЅС‚, РєР°СЃСЃСѓ, РґР°С‚Сѓ Рё СЃСѓРјРјСѓ Р±РѕР»СЊС€Рµ РЅСѓР»СЏ');
      return;
    }

    try {
      await createPayment({
        date: paymentDebtForm.date,
        cashbox: paymentDebtForm.cashbox,
        direction: paymentDebtParty.partyType === 'customer' ? 'in' : 'out',
        method: paymentDebtForm.method,
        amount: Number(paymentDebtForm.amount).toFixed(2),
        note: paymentDebtForm.note || '',
        ...(paymentDebtParty.partyType === 'customer'
          ? { sale: paymentDebtForm.document }
          : { purchase: paymentDebtForm.document }),
      }).unwrap();
      message.success('РџР»Р°С‚РµР¶ СЃРѕР·РґР°РЅ, РґРѕР»Рі РѕР±РЅРѕРІР»РµРЅ');
      handleClosePaymentDebt();
    } catch (error) {
      console.error('Create debt payment error:', error);
      if (error?.data) {
        Object.entries(error.data).forEach(([field, errors]) => {
          message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
        });
      } else {
        message.error('РќРµ СѓРґР°Р»РѕСЃСЊ РїСЂРѕРІРµСЃС‚Рё РїР»Р°С‚РµР¶');
      }
    }
  };

  const handleAddDebt = (party) => {
    setManualDebtParty(party);
    setManualDebtAction(MANUAL_DEBT_ACTIONS.add);
  };

  const handleSettleDebt = (party) => {
    setManualDebtParty(party);
    setManualDebtAction(MANUAL_DEBT_ACTIONS.settle);
  };

  const handlePaymentDebt = (party) => {
    setPaymentDebtParty(party);
  };

  const isManualDebtSubmitting =
    isAddingManualDebt ||
    isSettlingCustomerManualDebt ||
    isAddingSupplierManualDebt ||
    isSettlingSupplierManualDebt;

  const manualDebtModalTitle = manualDebtParty
    ? `${
        manualDebtAction === MANUAL_DEBT_ACTIONS.settle
          ? '\u0421\u043f\u0438\u0441\u0430\u0442\u044c \u0434\u043e\u043b\u0433 \u0432\u0440\u0443\u0447\u043d\u0443\u044e'
          : '\u0414\u043e\u0431\u0430\u0432\u0438\u0442\u044c \u0440\u0443\u0447\u043d\u043e\u0439 \u0434\u043e\u043b\u0433'
      }: ${manualDebtParty.name}`
    : manualDebtAction === MANUAL_DEBT_ACTIONS.settle
      ? '\u0421\u043f\u0438\u0441\u0430\u0442\u044c \u0434\u043e\u043b\u0433 \u0432\u0440\u0443\u0447\u043d\u0443\u044e'
      : '\u0414\u043e\u0431\u0430\u0432\u0438\u0442\u044c \u0440\u0443\u0447\u043d\u043e\u0439 \u0434\u043e\u043b\u0433';

  const getTypeLabel = (type) => (type === 'customer' ? 'РљР»РёРµРЅС‚' : 'РџРѕСЃС‚Р°РІС‰РёРє');
  const getTypeClass = (type) => (type === 'customer' ? styles.typeClient : styles.typeSupplier);
  const getEditPath = (party) =>
    partyType === 'all' ? `/counterparties/edit/${party.partyType}/${party.id}` : `${basePath}/edit/${party.id}`;

  const historyColumns = [
    {
      title: 'Р”Р°С‚Р°',
      dataIndex: 'date',
      key: 'date',
      render: (value) => formatDate(value),
    },
    {
      title: 'РСЃС‚РѕС‡РЅРёРє',
      key: 'source_type',
      render: (_, record) =>
        record.source_type_display || SOURCE_TYPE_LABELS[record.source_type] || record.source_type || '-',
    },
    {
      title: 'РќР°РїСЂР°РІР»РµРЅРёРµ',
      key: 'direction',
      render: (_, record) =>
        record.direction_display || DIRECTION_LABELS[record.direction] || record.direction || '-',
    },
    {
      title: 'РЎСѓРјРјР°',
      dataIndex: 'amount',
      key: 'amount',
      render: (value) => formatMoney(value),
    },
    {
      title: 'РљРѕРјРјРµРЅС‚Р°СЂРёР№',
      key: 'note',
      render: (_, record) => record.note || '-',
    },
    {
      title: 'РЎРѕР·РґР°Р»',
      key: 'created_by',
      render: (_, record) =>
        record.created_by_name || record.created_by_email || record.created_by || '-',
    },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Users className={styles.icon} />
          <h1 className={styles.title}>{title}</h1>
        </div>
        <Button onClick={() => navigate(`${basePath}/create`)}>
          <Plus size={20} />
          Р”РѕР±Р°РІРёС‚СЊ
        </Button>
      </div>

      <Card>
        <CardContent>
          <div className={styles.filters}>
            <div className={styles.searchWrapper}>
              <Search className={styles.searchIcon} size={18} />
              <input
                type="text"
                placeholder="РџРѕРёСЃРє РїРѕ РЅР°Р·РІР°РЅРёСЋ РёР»Рё РРќРќ..."
                className={styles.searchInput}
                value={searchTerm}
                onChange={(event) => {
                  setPage(1);
                  setSearchTerm(event.target.value);
                }}
              />
            </div>
          </div>

          {isLoadingCustomers || isLoadingSuppliers ? (
            <div style={{ textAlign: 'center', padding: '50px' }}>
              <Spin size="large" />
            </div>
          ) : paginatedParties.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '50px', color: '#999' }}>
              {searchTerm ? 'РќРёС‡РµРіРѕ РЅРµ РЅР°Р№РґРµРЅРѕ' : emptyText}
            </div>
          ) : (
            <>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>РќР°Р·РІР°РЅРёРµ</th>
                      <th>РўРёРї</th>
                      <th>РРќРќ</th>
                      <th>РўРµР»РµС„РѕРЅ</th>
                      <th>Email</th>
                      {showCustomers && <th>РђРіРµРЅС‚</th>}
                      {showCustomers && <th>РўРёРї С†РµРЅС‹</th>}
                      <th>Р‘Р°Р»Р°РЅСЃ</th>
                      <th>Р”РµР№СЃС‚РІРёСЏ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedParties.map((party) => (
                      <tr key={`${party.partyType}-${party.id}`}>
                        <td className={styles.name}>{party.name}</td>
                        <td>
                          <span className={`${styles.typeBadge} ${getTypeClass(party.partyType)}`}>
                            {getTypeLabel(party.partyType)}
                          </span>
                        </td>
                        <td className={styles.inn}>{getPartyInn(party)}</td>
                        <td>{getPartyPhone(party)}</td>
                        <td>{party.email || '-'}</td>
                        {showCustomers && (
                          <td>{party.partyType === 'customer' ? party.agent_name || '-' : '-'}</td>
                        )}
                        {showCustomers && (
                          <td>
                            {party.partyType === 'customer'
                              ? PRICE_TYPE_LABELS[party.price_type || 'standard'] || '-'
                              : '-'}
                          </td>
                        )}
                        <td>
                          <span
                            className={`${styles.balance} ${
                              Number(party.balance) > 0
                                ? styles.positive
                                : Number(party.balance) < 0
                                  ? styles.negative
                                  : ''
                            }`}
                          >
                            {formatMoney(party.balance || 0)}
                          </span>
                        </td>
                        <td>
                          <div className={styles.actions}>
                            {canManageManualDebt && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleAddDebt(party)}
                                  title="\u0414\u043e\u0431\u0430\u0432\u0438\u0442\u044c \u0440\u0443\u0447\u043d\u043e\u0439 \u0434\u043e\u043b\u0433"
                                >
                                  <Plus size={14} />
                                  Р”РѕР±Р°РІРёС‚СЊ РґРѕР»Рі
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={Number(party.balance || 0) <= 0}
                                  onClick={() => handleSettleDebt(party)}
                                  title="\u0421\u043f\u0438\u0441\u0430\u0442\u044c \u0434\u043e\u043b\u0433 \u0432\u0440\u0443\u0447\u043d\u0443\u044e"
                                >
                                  <Minus size={14} />
                                  \u0421\u043f\u0438\u0441\u0430\u0442\u044c \u0434\u043e\u043b\u0433
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={Number(party.balance || 0) <= 0}
                                  onClick={() => handlePaymentDebt(party)}
                                  title="\u041f\u043e\u0433\u0430\u0441\u0438\u0442\u044c \u0434\u043e\u043b\u0433 \u0447\u0435\u0440\u0435\u0437 \u043f\u043b\u0430\u0442\u0435\u0436"
                                >
                                  <WalletCards size={14} />
                                  \u041f\u043b\u0430\u0442\u0435\u0436
                                </Button>
                              </>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleOpenHistory(party)}
                              title="РСЃС‚РѕСЂРёСЏ РґРѕР»РіР°"
                            >
                              <FileText size={18} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => navigate(getEditPath(party))}
                            >
                              <Pencil size={18} />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => handleDelete(party)}>
                              <Trash2 size={18} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
                <Pagination
                  current={page}
                  pageSize={pageSize}
                  total={totalParties}
                  showSizeChanger
                  onChange={(nextPage, nextPageSize) => {
                    setPage(nextPage);
                    setPageSize(nextPageSize);
                  }}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Modal
        title={historyParty ? `РСЃС‚РѕСЂРёСЏ РґРѕР»РіР°: ${historyParty.name}` : 'РСЃС‚РѕСЂРёСЏ РґРѕР»РіР°'}
        open={Boolean(historyParty)}
        onCancel={() => setHistoryParty(null)}
        footer={null}
        width={980}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
            gap: '12px',
            marginBottom: '16px',
          }}
        >
          <Input
            placeholder="РџРѕРёСЃРє"
            value={historyFilters.search}
            onChange={(event) =>
              setHistoryFilters((prev) => ({ ...prev, search: event.target.value }))
            }
          />
          <Select
            placeholder="РСЃС‚РѕС‡РЅРёРє"
            allowClear
            value={historyFilters.source_type}
            onChange={(value) => setHistoryFilters((prev) => ({ ...prev, source_type: value }))}
            options={Object.entries(SOURCE_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
          />
          <Select
            placeholder="РќР°РїСЂР°РІР»РµРЅРёРµ"
            allowClear
            value={historyFilters.direction}
            onChange={(value) => setHistoryFilters((prev) => ({ ...prev, direction: value }))}
            options={Object.entries(DIRECTION_LABELS).map(([value, label]) => ({ value, label }))}
          />
          <DatePicker
            placeholder="Р”Р°С‚Р° РѕС‚"
            format="DD.MM.YYYY"
            value={historyFilters.start_date ? dayjs(historyFilters.start_date) : null}
            onChange={(value) =>
              setHistoryFilters((prev) => ({
                ...prev,
                start_date: value ? value.format('YYYY-MM-DD') : undefined,
              }))
            }
          />
          <DatePicker
            placeholder="Р”Р°С‚Р° РґРѕ"
            format="DD.MM.YYYY"
            value={historyFilters.end_date ? dayjs(historyFilters.end_date) : null}
            onChange={(value) =>
              setHistoryFilters((prev) => ({
                ...prev,
                end_date: value ? value.format('YYYY-MM-DD') : undefined,
              }))
            }
          />
        </div>
        <Table
          columns={historyColumns}
          dataSource={historyRows}
          rowKey={(record) => `${record.id || record.source_id}-${record.date}-${record.amount}`}
          loading={isLoadingCustomerDebtHistory || isLoadingSupplierDebtHistory}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 900 }}
        />
      </Modal>

      <Modal
        title={manualDebtModalTitle}
        open={Boolean(manualDebtParty)}
        onCancel={handleCloseManualDebt}
        onOk={handleManualDebtSubmit}
        confirmLoading={isManualDebtSubmitting}
        okText={manualDebtAction === MANUAL_DEBT_ACTIONS.settle ? '\u0421\u043f\u0438\u0441\u0430\u0442\u044c' : '\u0414\u043e\u0431\u0430\u0432\u0438\u0442\u044c'}
        cancelText="РћС‚РјРµРЅР°"
      >
        <div style={{ display: 'grid', gap: '12px' }}>
          <Input
            type="date"
            value={manualDebtForm.date}
            onChange={(event) =>
              setManualDebtForm((prev) => ({ ...prev, date: event.target.value }))
            }
          />
          <Input
            type="number"
            min="0.01"
            step="0.01"
            placeholder="РЎСѓРјРјР°"
            value={manualDebtForm.amount}
            onChange={(event) =>
              setManualDebtForm((prev) => ({ ...prev, amount: event.target.value }))
            }
          />
          <Input.TextArea
            rows={3}
            placeholder="РљРѕРјРјРµРЅС‚Р°СЂРёР№"
            value={manualDebtForm.note}
            onChange={(event) =>
              setManualDebtForm((prev) => ({ ...prev, note: event.target.value }))
            }
          />
        </div>
      </Modal>

      <Modal
        title={
          paymentDebtParty
            ? `РЎРЅСЏС‚СЊ РґРѕР»Рі: ${paymentDebtParty.name}`
            : 'РЎРЅСЏС‚СЊ РґРѕР»Рі'
        }
        open={Boolean(paymentDebtParty)}
        onCancel={handleClosePaymentDebt}
        onOk={handlePaymentDebtSubmit}
        confirmLoading={isCreatingPayment}
        okText="РџСЂРѕРІРµСЃС‚Рё РїР»Р°С‚РµР¶"
        cancelText="РћС‚РјРµРЅР°"
      >
        <div style={{ display: 'grid', gap: '12px' }}>
          <Input
            type="date"
            value={paymentDebtForm.date}
            onChange={(event) =>
              setPaymentDebtForm((prev) => ({ ...prev, date: event.target.value }))
            }
          />
          <Select
            placeholder={paymentDebtParty?.partyType === 'customer' ? 'РџСЂРѕРґР°Р¶Р°' : 'Р—Р°РєСѓРїРєР°'}
            value={paymentDebtForm.document}
            loading={isLoadingCustomerSales || isLoadingSupplierPurchases}
            onChange={(value) => setPaymentDebtForm((prev) => ({ ...prev, document: value }))}
            options={debtDocumentOptions}
            showSearch
            optionFilterProp="label"
          />
          <Select
            placeholder="РљР°СЃСЃР°"
            value={paymentDebtForm.cashbox}
            loading={isLoadingCashboxes}
            onChange={(value) => setPaymentDebtForm((prev) => ({ ...prev, cashbox: value }))}
            options={cashboxes.map((cashbox) => ({
              value: cashbox.id,
              label: cashbox.name,
            }))}
          />
          <Select
            placeholder="РњРµС‚РѕРґ РѕРїР»Р°С‚С‹"
            value={paymentDebtForm.method}
            onChange={(value) => setPaymentDebtForm((prev) => ({ ...prev, method: value }))}
            options={PAYMENT_METHOD_OPTIONS}
          />
          <Input
            type="number"
            min="0.01"
            step="0.01"
            placeholder="РЎСѓРјРјР°"
            value={paymentDebtForm.amount}
            onChange={(event) =>
              setPaymentDebtForm((prev) => ({ ...prev, amount: event.target.value }))
            }
          />
          <Input.TextArea
            rows={3}
            placeholder="РљРѕРјРјРµРЅС‚Р°СЂРёР№"
            value={paymentDebtForm.note}
            onChange={(event) =>
              setPaymentDebtForm((prev) => ({ ...prev, note: event.target.value }))
            }
          />
        </div>
      </Modal>
    </div>
  );
};

export default CounterpartyListPage;

