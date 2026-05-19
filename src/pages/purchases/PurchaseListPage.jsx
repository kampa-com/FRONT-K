import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card } from '@/components/ui';
import { ShoppingBag, Plus, Eye, Trash2, CheckCircle2, Printer, Truck } from 'lucide-react';
import { Form, Modal, Select, Spin, message } from 'antd';
import {
  useAssignPurchaseDriverMutation,
  useConfirmPurchaseMutation,
  useDeletePurchaseMutation,
  useGetPurchasesQuery,
  useLazyGetPurchaseInvoiceQuery,
} from '@/api/purchaseApi';
import { useGetUsersQuery } from '@/api/userApi';
import { openInvoicePrintWindow, printInvoice } from '@/utils/invoicePrint';
import {
  getPurchaseStatusClass,
  getPurchaseStatusLabel,
  getPurchaseSupplierName,
  getPurchaseWarehouseName,
  toList,
} from './purchaseWorkflow';
import styles from './PurchaseListPage.module.scss';

const PurchaseListPage = () => {
  const navigate = useNavigate();
  const [printingInvoiceId, setPrintingInvoiceId] = useState(null);
  const [onCreditFilter, setOnCreditFilter] = useState(undefined);
  const [assigningPurchase, setAssigningPurchase] = useState(null);
  const [assignForm] = Form.useForm();
  const params = {};

  if (onCreditFilter !== undefined) {
    params.on_credit = onCreditFilter;
  }

  const { data, isLoading, error } = useGetPurchasesQuery(params);
  const { data: usersData, isLoading: isLoadingUsers } = useGetUsersQuery({ role: 'driver', page_size: 100 });
  const [deletePurchase] = useDeletePurchaseMutation();
  const [confirmPurchase, { isLoading: isConfirming }] = useConfirmPurchaseMutation();
  const [assignPurchaseDriver, { isLoading: isAssigning }] = useAssignPurchaseDriverMutation();
  const [getPurchaseInvoice, { isFetching: isInvoiceLoading }] = useLazyGetPurchaseInvoiceQuery();
  const purchases = toList(data);
  const drivers = toList(usersData).filter((user) => user.role === 'driver' && user.is_active !== false);

  const handleDelete = async (id) => {
    try {
      await deletePurchase(id).unwrap();
      message.success('Закупка удалена');
    } catch (err) {
      console.error('Delete purchase error:', err);
      message.error('Ошибка при удалении закупки');
    }
  };

  const handlePrintInvoice = async (id) => {
    setPrintingInvoiceId(id);
    let printWindow;

    try {
      printWindow = openInvoicePrintWindow();
      const invoice = await getPurchaseInvoice(id).unwrap();
      printInvoice(invoice, printWindow);
    } catch (err) {
      printWindow?.close();
      console.error('Print purchase invoice error:', err);
      message.error('Не удалось сформировать накладную');
    } finally {
      setPrintingInvoiceId(null);
    }
  };

  const handleConfirm = async (id) => {
    try {
      await confirmPurchase(id).unwrap();
      message.success('Закупка подтверждена и ждет приемки на склад');
    } catch (err) {
      console.error('Confirm purchase error:', err);
      message.error('Ошибка при подтверждении закупки');
    }
  };

  const openAssignModal = (purchase) => {
    setAssigningPurchase(purchase);
    assignForm.setFieldsValue({
      driver_id: purchase.assigned_driver || undefined,
      note: purchase.driver_note || '',
    });
  };

  const handleAssignDriver = async (values) => {
    try {
      await assignPurchaseDriver({
        id: assigningPurchase.id,
        driver_id: values.driver_id,
        note: values.note || '',
      }).unwrap();
      message.success('Водитель назначен');
      setAssigningPurchase(null);
      assignForm.resetFields();
    } catch (err) {
      console.error('Assign purchase driver error:', err);
      if (err?.data) {
        Object.entries(err.data).forEach(([field, errors]) => {
          message.error(`${field}: ${Array.isArray(errors) ? errors[0] : errors}`);
        });
      } else {
        message.error('Ошибка при назначении водителя');
      }
    }
  };

  useEffect(() => {
    if (error) {
      message.error('Ошибка при загрузке закупок');
    }
  }, [error]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <ShoppingBag className={styles.icon} />
          <h1 className={styles.title}>Закупки</h1>
        </div>
        <Button onClick={() => navigate('/purchases/create')}>
          <Plus size={20} />
          Создать закупку
        </Button>
      </div>

      <Card>
        <div className={styles.filterBar}>
          <label>Фильтр:</label>
          <Select
            placeholder="Товар в долг"
            value={onCreditFilter}
            onChange={setOnCreditFilter}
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
                    <td>{purchase.assigned_driver_name || '-'}</td>
                    <td className={styles.total}>
                      {Number(purchase.total_amount || 0).toLocaleString('ru-RU')} KGS
                    </td>
                    <td>
                      <span className={`${styles.statusBadge} ${getPurchaseStatusClass(styles, purchase.status)}`}>
                        {getPurchaseStatusLabel(purchase.status)}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => navigate(`/purchases/edit/${purchase.id}`)}
                        >
                          <Eye size={18} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          loading={isInvoiceLoading && printingInvoiceId === purchase.id}
                          onClick={() => handlePrintInvoice(purchase.id)}
                        >
                          <Printer size={18} />
                        </Button>
                        {purchase.status === 'draft' && (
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
                        {['confirmed', 'assigned'].includes(purchase.status) && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openAssignModal(purchase)}
                          >
                            <Truck size={16} />
                            {purchase.status === 'assigned' ? 'Сменить водителя' : 'Назначить водителя'}
                          </Button>
                        )}
                        {['draft', 'cancelled'].includes(purchase.status) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(purchase.id)}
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
          <Form.Item name="driver_id" label="Водитель" rules={[{ required: true, message: 'Выберите водителя' }]}>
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
          <Form.Item name="note" label="Комментарий водителю">
            <textarea
              rows={3}
              style={{ width: '100%', resize: 'vertical' }}
              disabled={isAssigning}
              placeholder="Например: забрать товар у поставщика утром"
            />
          </Form.Item>
          <Button htmlType="submit" loading={isAssigning}>
            Назначить
          </Button>
        </Form>
      </Modal>
    </div>
  );
};

export default PurchaseListPage;
