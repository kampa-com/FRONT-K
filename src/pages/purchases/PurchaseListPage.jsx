import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { Alert, Form, Input as AntInput, Modal, Pagination, Select, Spin, message } from 'antd';
import {
  ChevronDown,
  CheckCircle2,
  Eye,
  MoreHorizontal,
  Pencil,
  Plus,
  Printer,
  ShoppingBag,
  Trash2,
  Truck,
  UserRound,
} from 'lucide-react';
import { Button, Card, DropdownMenu, Input } from '@/components/ui';
import {
  useArrivePurchaseDeliveryMutation,
  useAssignPurchaseDriverMutation,
  useConfirmPurchaseMutation,
  useDeletePurchaseMutation,
  useGetPurchasesQuery,
  useLazyGetPurchaseInvoiceQuery,
  useStartPurchaseDeliveryMutation,
} from '@/api/purchaseApi';
import { useGetUsersQuery } from '@/api/userApi';
import { selectCurrentUser } from '@/store/slices/authSlice';
import { openInvoicePrintWindow, printInvoice } from '@/utils/invoicePrint';
import { getRows, getTotal } from '@/utils/apiList';
import {
  getPurchaseDeliveryDriverName,
  getPurchaseStatusClass,
  getPurchaseStatusLabel,
  getPurchaseSupplierName,
  getPurchaseWarehouseName,
} from './purchaseWorkflow';
import { canCreatePurchaseRequest, isAdminPurchaseRole } from './purchaseWorkflowPermissions';
import PurchaseItemsPreview from './PurchaseItemsPreview';
import styles from './PurchaseListPage.module.scss';

const DRIVER_ASSIGN_MODES = [
  { value: 'internal', label: 'Наш водитель' },
  { value: 'supplier', label: 'Водитель поставщика' },
];

const PurchaseListPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = useSelector(selectCurrentUser);
  const [printingInvoiceId, setPrintingInvoiceId] = useState(null);
  const [onCreditFilter, setOnCreditFilter] = useState(undefined);
  const [numberFilter, setNumberFilter] = useState('');
  const [supplierNameFilter, setSupplierNameFilter] = useState('');
  const [productNameFilter, setProductNameFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [assigningPurchase, setAssigningPurchase] = useState(null);
  const [assignMode, setAssignMode] = useState('internal');
  const [assignForm] = Form.useForm();
  const [showReceptionResetBanner, setShowReceptionResetBanner] = useState(
    Boolean(location.state?.purchaseReceptionReset)
  );

  const canAccessPurchasesList = ['super_admin', 'company_admin', 'manager'].includes(
    currentUser?.role
  );

  const params = {
    page,
    page_size: pageSize,
    ...(numberFilter.trim() ? { number: numberFilter.trim() } : {}),
    ...(supplierNameFilter.trim() ? { supplier_name: supplierNameFilter.trim() } : {}),
    ...(productNameFilter.trim() ? { product_name: productNameFilter.trim() } : {}),
    ...(dateFilter ? { date: dateFilter } : {}),
    ...(onCreditFilter !== undefined ? { on_credit: onCreditFilter } : {}),
  };

  const { data, isLoading, error } = useGetPurchasesQuery(params, {
    skip: !canAccessPurchasesList,
  });
  const { data: usersData, isLoading: isLoadingUsers } = useGetUsersQuery(
    {
      role: 'driver',
      page_size: 200,
    },
    { skip: !canAccessPurchasesList }
  );
  const [deletePurchase] = useDeletePurchaseMutation();
  const [confirmPurchase, { isLoading: isConfirming }] = useConfirmPurchaseMutation();
  const [assignPurchaseDriver, { isLoading: isAssigning }] = useAssignPurchaseDriverMutation();
  const [startPurchaseDelivery, { isLoading: isStartingDelivery }] =
    useStartPurchaseDeliveryMutation();
  const [arrivePurchaseDelivery, { isLoading: isArrivingDelivery }] =
    useArrivePurchaseDeliveryMutation();
  const [getPurchaseInvoice, { isFetching: isInvoiceLoading }] = useLazyGetPurchaseInvoiceQuery();

  const purchases = getRows(data);
  const totalPurchases = getTotal(data);
  const drivers = getRows(usersData).filter(
    (user) => user.role === 'driver' && user.is_active !== false
  );
  const isAdmin = isAdminPurchaseRole(currentUser?.role);
  const canCreateRequest = canCreatePurchaseRequest(currentUser?.role);

  const handleDelete = (purchase) => {
    Modal.confirm({
      title: `Удалить закупку ${purchase.number || `#${purchase.id}`}?`,
      content:
        purchase.status === 'received'
          ? 'Закупка уже принята. Перед удалением сервер откатит её остатки на складе.'
          : 'Это действие нельзя отменить.',
      okText: 'Удалить',
      okButtonProps: { danger: true },
      cancelText: 'Отмена',
      onOk: async () => {
        try {
          await deletePurchase(purchase.id).unwrap();
          message.success('Закупка удалена');
        } catch (deleteError) {
          console.error('Delete purchase error:', deleteError);
          const apiMessage =
            deleteError?.data?.detail ||
            (deleteError?.data &&
              Object.values(deleteError.data)
                .flat()
                .find(Boolean));
          message.error(apiMessage || 'Ошибка при удалении закупки');
        }
      },
    });
  };

  const handlePrintInvoice = async (id) => {
    setPrintingInvoiceId(id);
    let printWindow;

    try {
      printWindow = openInvoicePrintWindow();
      const invoice = await getPurchaseInvoice(id).unwrap();
      printInvoice({ ...invoice, __documentType: 'purchase' }, printWindow);
    } catch (printError) {
      printWindow?.close();
      console.error('Print purchase invoice error:', printError);
      message.error('Не удалось сформировать накладную');
    } finally {
      setPrintingInvoiceId(null);
    }
  };

  const handleConfirm = async (id) => {
    try {
      await confirmPurchase(id).unwrap();
      message.success('Закупка подтверждена');
    } catch (confirmError) {
      console.error('Confirm purchase error:', confirmError);
      message.error('Ошибка при подтверждении закупки');
    }
  };

  const openAssignModal = (purchase) => {
    const supplierMode =
      !purchase.assigned_driver && Boolean(purchase.supplier_driver_name);
    setAssignMode(supplierMode ? 'supplier' : 'internal');
    setAssigningPurchase(purchase);
    assignForm.setFieldsValue({
      driver_id: purchase.assigned_driver || undefined,
      supplier_driver_name: purchase.supplier_driver_name || '',
      supplier_driver_phone: purchase.supplier_driver_phone || '',
      note: purchase.driver_note || '',
    });
  };

  const handleAssignDriver = async (values) => {
    const body =
      assignMode === 'supplier'
        ? {
            supplier_driver_name: values.supplier_driver_name,
            supplier_driver_phone: values.supplier_driver_phone || '',
            note: values.note || '',
          }
        : {
            driver_id: values.driver_id,
            note: values.note || '',
          };

    try {
      await assignPurchaseDriver({
        id: assigningPurchase.id,
        ...body,
      }).unwrap();
      message.success('Водитель назначен');
      setAssigningPurchase(null);
      assignForm.resetFields();
    } catch (assignError) {
      console.error('Assign purchase driver error:', assignError);
      if (assignError?.data) {
        Object.entries(assignError.data).forEach(([field, errors]) => {
          message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
        });
      } else {
        message.error('Ошибка при назначении водителя');
      }
    }
  };

  const handleStartDelivery = async (purchase) => {
    try {
      await startPurchaseDelivery({
        id: purchase.id,
        note: purchase.driver_note || '',
      }).unwrap();
      message.success('Доставка начата');
    } catch (startError) {
      console.error('Start purchase delivery error:', startError);
      message.error(startError?.data?.detail || 'Не удалось начать доставку');
    }
  };

  const handleArrive = async (purchase) => {
    try {
      await arrivePurchaseDelivery({
        id: purchase.id,
        note: purchase.driver_note || '',
      }).unwrap();
      message.success('Прибытие на склад отмечено');
    } catch (arriveError) {
      console.error('Arrive purchase delivery error:', arriveError);
      message.error(arriveError?.data?.detail || 'Не удалось отметить прибытие');
    }
  };

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке закупок');
    }
  }, [error]);

  if (!canAccessPurchasesList) {
    return (
      <div className={styles.container}>
        <Card>
          <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
            Общий список закупок недоступен для вашей роли.
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <ShoppingBag className={styles.icon} />
          <h1 className={styles.title}>Закупки</h1>
        </div>
        <div className={styles.headerActions}>
          <Button variant="outline" onClick={() => navigate('/purchases/deliveries')}>
            <Truck size={16} />
            Доставки закупок
          </Button>
          {canCreateRequest && (
            <Button onClick={() => navigate('/purchases/create')}>
              <Plus size={20} />
              {isAdmin ? 'Создать закупку' : 'Запрос на закупку'}
            </Button>
          )}
        </div>
      </div>

      {showReceptionResetBanner && (
        <Alert
          type="warning"
          showIcon
          closable
          onClose={() => setShowReceptionResetBanner(false)}
          message="Закупка изменена. Требуется повторная приёмка на склад."
          description={
            location.state?.purchaseNumber
              ? `Закупка ${location.state.purchaseNumber} переведена в статус ожидания приёмки.`
              : undefined
          }
        />
      )}

      <Card>
        <div className={styles.filterBar}>
          <AntInput
            placeholder="Номер"
            value={numberFilter}
            onChange={(event) => {
              setPage(1);
              setNumberFilter(event.target.value);
            }}
          />
          <AntInput
            placeholder="Поставщик"
            value={supplierNameFilter}
            onChange={(event) => {
              setPage(1);
              setSupplierNameFilter(event.target.value);
            }}
          />
          <AntInput
            placeholder="Товар"
            value={productNameFilter}
            onChange={(event) => {
              setPage(1);
              setProductNameFilter(event.target.value);
            }}
          />
          <AntInput
            type="date"
            value={dateFilter}
            onChange={(event) => {
              setPage(1);
              setDateFilter(event.target.value);
            }}
          />
          <label>Фильтр:</label>
          <Select
            placeholder="Закупка в долг"
            value={onCreditFilter}
            onChange={(value) => {
              setPage(1);
              setOnCreditFilter(value);
            }}
            allowClear
            options={[
              { value: true, label: 'В долг' },
              { value: false, label: 'Оплачено' },
            ]}
          />
        </div>

        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '50px' }}>
            <Spin size="large" />
          </div>
        ) : purchases.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '50px', color: '#999' }}>
            Список закупок пуст
          </div>
        ) : (
          <div>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Номер</th>
                    <th>Дата</th>
                    <th>Поставщик</th>
                    <th>Склад</th>
                    <th>Водитель</th>
                    <th>Сумма</th>
                    <th>Статус</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {purchases.map((purchase) => (
                    <tr key={purchase.id}>
                      <td className={styles.number}>{purchase.number}</td>
                      <td>{new Date(purchase.date).toLocaleDateString('ru-RU')}</td>
                      <td>{getPurchaseSupplierName(purchase)}</td>
                      <td>{getPurchaseWarehouseName(purchase)}</td>
                      <td>{getPurchaseDeliveryDriverName(purchase)}</td>
                      <td className={styles.total}>
                        {Number(purchase.total_amount || 0).toLocaleString('ru-RU')} KGS
                      </td>
                      <td>
                        <span
                          className={`${styles.statusBadge} ${getPurchaseStatusClass(
                            styles,
                            purchase.status
                          )}`}
                        >
                          {purchase.status_display || getPurchaseStatusLabel(purchase.status)}
                        </span>
                      </td>
                      <td>
                        <div className={styles.rowActions}>
                          <div className={styles.actionMenuWrapper}>
                            <DropdownMenu
                              trigger={['click']}
                              menu={{
                                items: [
                                  {
                                    key:
                                      isAdmin && !['completed', 'cancelled'].includes(purchase.status)
                                        ? 'edit'
                                        : 'view',
                                    icon:
                                      isAdmin && !['completed', 'cancelled'].includes(purchase.status) ? (
                                        <Pencil size={16} />
                                      ) : (
                                        <Eye size={16} />
                                      ),
                                    label:
                                      isAdmin && !['completed', 'cancelled'].includes(purchase.status)
                                        ? 'Редактировать'
                                        : 'Просмотреть',
                                    onClick: () => navigate(`/purchases/edit/${purchase.id}`),
                                  },
                                  {
                                    key: 'items',
                                    icon: <Eye size={16} />,
                                    label: 'Товары',
                                    onClick: () => setSelectedPurchase(purchase),
                                  },
                                  {
                                    key: 'invoice',
                                    icon: <Printer size={16} />,
                                    label: 'Накладная',
                                    disabled: isInvoiceLoading && printingInvoiceId === purchase.id,
                                    onClick: () => handlePrintInvoice(purchase.id),
                                  },
                                  ...(isAdmin && purchase.status === 'draft'
                                    ? [
                                        {
                                          key: 'confirm',
                                          icon: <CheckCircle2 size={16} />,
                                          label: 'Подтвердить',
                                          disabled: isConfirming,
                                          onClick: () => handleConfirm(purchase.id),
                                        },
                                      ]
                                    : []),
                                  ...(isAdmin && ['confirmed', 'assigned'].includes(purchase.status)
                                    ? [
                                        {
                                          key: 'assign-driver',
                                          icon: <UserRound size={16} />,
                                          label:
                                            purchase.status === 'assigned'
                                              ? 'Сменить водителя'
                                              : 'Назначить водителя',
                                          onClick: () => openAssignModal(purchase),
                                        },
                                      ]
                                    : []),
                                  ...(isAdmin && purchase.status === 'assigned'
                                    ? [
                                        {
                                          key: 'start-delivery',
                                          icon: <Truck size={16} />,
                                          label: 'Начать доставку',
                                          disabled: isStartingDelivery,
                                          onClick: () => handleStartDelivery(purchase),
                                        },
                                      ]
                                    : []),
                                  ...(isAdmin && purchase.status === 'in_transit'
                                    ? [
                                        {
                                          key: 'arrive',
                                          icon: <Truck size={16} />,
                                          label: 'Отметить прибытие',
                                          disabled: isArrivingDelivery,
                                          onClick: () => handleArrive(purchase),
                                        },
                                      ]
                                    : []),
                                  ...(isAdmin && purchase.status === 'arrived'
                                    ? [
                                        {
                                          key: 'receiving',
                                          icon: <CheckCircle2 size={16} />,
                                          label: 'К приемке',
                                          onClick: () => navigate('/purchases/receiving'),
                                        },
                                      ]
                                    : []),
                                  ...(isAdmin && !['completed', 'cancelled'].includes(purchase.status)
                                    ? [
                                        {
                                          key: 'delete',
                                          icon: <Trash2 size={16} />,
                                          label: 'Удалить',
                                          danger: true,
                                          onClick: () => handleDelete(purchase),
                                        },
                                      ]
                                    : []),
                                ],
                              }}
                            >
                              <Button variant="outline" size="sm" className={styles.actionMenuButton}>
                                <MoreHorizontal size={16} />
                                Действия
                                <ChevronDown size={16} />
                              </Button>
                            </DropdownMenu>
                          </div>
                          {isAdmin && !['completed', 'cancelled'].includes(purchase.status) ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => navigate(`/purchases/edit/${purchase.id}`)}
                            >
                              <Pencil size={16} />
                              Редактировать
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Просмотреть закупку"
                              onClick={() => navigate(`/purchases/edit/${purchase.id}`)}
                            >
                              <Eye size={18} />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            loading={isInvoiceLoading && printingInvoiceId === purchase.id}
                            onClick={() => handlePrintInvoice(purchase.id)}
                          >
                            <Printer size={18} />
                          </Button>
                          {isAdmin && purchase.status === 'draft' && (
                            <Button
                              variant="outline"
                              size="sm"
                              loading={isConfirming}
                              onClick={() => handleConfirm(purchase.id)}
                            >
                              <CheckCircle2 size={16} />
                              Подтвердить
                            </Button>
                          )}
                          {isAdmin && ['confirmed', 'assigned'].includes(purchase.status) && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openAssignModal(purchase)}
                            >
                              <UserRound size={16} />
                              {purchase.status === 'assigned'
                                ? 'Сменить водителя'
                                : 'Назначить водителя'}
                            </Button>
                          )}
                          {isAdmin && purchase.status === 'assigned' && (
                            <Button
                              variant="outline"
                              size="sm"
                              loading={isStartingDelivery}
                              onClick={() => handleStartDelivery(purchase)}
                            >
                              <Truck size={16} />
                              Начать доставку
                            </Button>
                          )}
                          {isAdmin && purchase.status === 'in_transit' && (
                            <Button
                              variant="outline"
                              size="sm"
                              loading={isArrivingDelivery}
                              onClick={() => handleArrive(purchase)}
                            >
                              <Truck size={16} />
                              Отметить прибытие
                            </Button>
                          )}
                          {isAdmin && purchase.status === 'arrived' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => navigate('/purchases/receiving')}
                            >
                              <CheckCircle2 size={16} />
                              К приемке
                            </Button>
                          )}
                          {isAdmin && !['completed', 'cancelled'].includes(purchase.status) && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(purchase)}
                            >
                              <Trash2 size={18} />
                            </Button>
                          )}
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
                total={totalPurchases}
                showSizeChanger
                onChange={(nextPage, nextPageSize) => {
                  setPage(nextPage);
                  setPageSize(nextPageSize);
                }}
              />
            </div>
          </div>
        )}
      </Card>

      <Modal
        title={`Назначить водителя ${assigningPurchase?.number || ''}`}
        open={Boolean(assigningPurchase)}
        onCancel={() => setAssigningPurchase(null)}
        footer={null}
        destroyOnClose
      >
        <Form form={assignForm} layout="vertical" onFinish={handleAssignDriver}>
          <Form.Item label="Режим доставки">
            <Select
              value={assignMode}
              onChange={setAssignMode}
              options={DRIVER_ASSIGN_MODES}
              disabled={isAssigning}
            />
          </Form.Item>

          {assignMode === 'internal' ? (
            <Form.Item
              name="driver_id"
              label="Наш водитель"
              rules={[{ required: true, message: 'Выберите водителя' }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                loading={isLoadingUsers}
                disabled={isAssigning}
                options={drivers.map((driver) => ({
                  value: driver.id,
                  label:
                    driver.full_name ||
                    `${driver.first_name || ''} ${driver.last_name || ''}`.trim() ||
                    driver.email,
                }))}
              />
            </Form.Item>
          ) : (
            <>
              <Form.Item
                name="supplier_driver_name"
                label="Водитель поставщика"
                rules={[{ required: true, message: 'Введите имя водителя поставщика' }]}
              >
                <Input disabled={isAssigning} placeholder="Имя водителя" />
              </Form.Item>
              <Form.Item name="supplier_driver_phone" label="Телефон водителя">
                <Input disabled={isAssigning} placeholder="+996700000001" />
              </Form.Item>
            </>
          )}

          <Form.Item name="note" label="Комментарий">
            <Input.TextArea
              rows={3}
              disabled={isAssigning}
              placeholder="Например: забрать товар утром"
            />
          </Form.Item>
          <Button htmlType="submit" loading={isAssigning}>
            Назначить
          </Button>
        </Form>
      </Modal>

      <PurchaseItemsPreview
        purchase={selectedPurchase}
        open={Boolean(selectedPurchase)}
        onClose={() => setSelectedPurchase(null)}
      />
    </div>
  );
};

export default PurchaseListPage;
