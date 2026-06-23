import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Form, Modal, Popconfirm, Select, Spin, message } from 'antd';
import { Button, Input, Card } from '@/components/ui';
import {
  ShoppingCart,
  ArrowLeft,
  Plus,
  Trash2,
  WalletCards,
  CheckCircle2,
  Ban,
  PackageCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { useGetCustomersSelectQuery, useLazyGetCustomerByIdQuery } from '@/api/customerApi';
import {
  useCreateSaleExpenseMutation,
  useDeleteSaleExpenseMutation,
  useGetCashboxesQuery,
  useGetSaleExpensesBySaleQuery,
} from '@/api/financeApi';
import { useGetProductsQuery, useLazyGetProductByIdQuery } from '@/api/productApi';
import {
  useApproveSalePaymentMutation,
  useCancelSaleMutation,
  useConfirmSaleMutation,
  useGetSaleByIdQuery,
  useRejectSalePaymentMutation,
  useSetSaleStatusMutation,
  useUnloadSaleMutation,
  useUpdateSaleDeliveryStatusMutation,
  useUpdateSaleMutation,
} from '@/api/saleApi';
import { useGetUsersQuery } from '@/api/userApi';
import { useGetWarehousesQuery } from '@/api/warehouseApi';
import {
  getActiveProductPackages,
  getPackageUnitPrice,
  getPackageUnitsCount,
  getSaleItemBaseQuantity,
  PACKAGE_SALE_MODE,
  UNIT_SALE_MODE,
} from '@/utils/productPackages';
import { getProductStock, isLowStock } from '@/utils/productStock';
import { PRICE_TYPE_LABELS, PRICE_TYPE_OPTIONS, getProductPrice } from '@/utils/pricing';
import { selectCurrentUser } from '@/store/slices/authSlice';
import {
  canEditSale,
  getAvailableSaleActions,
  getDeliveryStatusLabel,
  getSaleStatusLabel,
  isAdminSaleRole,
  FINAL_SALE_STATUSES,
  SALE_SET_STATUS_OPTIONS,
  showApiErrors as showSaleApiErrors,
} from './saleWorkflow';
import styles from './SaleCreatePage.module.scss';
import MarkSalePaidModal from './MarkSalePaidModal';

const createTempItemId = () => `tmp-sale-item-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const newSaleItem = () => ({
  id: createTempItemId(),
  product: undefined,
  mode: UNIT_SALE_MODE,
  quantity: '1.00',
  package: undefined,
  package_quantity: '1.00',
  packageUnitsCount: '',
  price: '0.00',
  manualPrice: false,
});

const toMoney = (value) => Number(value || 0).toFixed(2);
const toList = (data) => (Array.isArray(data) ? data : data?.results || []);
const mergeSelectOptions = (current, next) => {
  const map = new Map(current.map((item) => [String(item.value), item]));
  next.forEach((item) => {
    map.set(String(item.value), item);
  });
  return Array.from(map.values());
};
const getEntityId = (value) => value?.id || value || undefined;
const isPersistedEntityId = (value) =>
  value !== undefined &&
  value !== null &&
  value !== '' &&
  ((typeof value === 'number' && Number.isInteger(value)) || /^\d+$/.test(String(value)));
const getItemProductId = (item) => getEntityId(item.product);
const today = () => new Date().toISOString().split('T')[0];
const formatAmount = (value) => `${Number(value || 0).toLocaleString('ru-RU')} KGS`;
const getProductById = (products, productId) =>
  products.find((current) => String(current.id) === String(productId));
const getProductName = (product) =>
  product?.name || product?.product_name || product?.title || `Товар #${product?.id}`;
const buildProductOption = (product) => ({
  value: String(product.id),
  label: getProductName(product),
  searchText: `${getProductName(product)} ${product.sku || ''} ${product.barcode || ''}`.toLowerCase(),
});
const filterProductOption = (input, option) =>
  option?.searchText?.includes(input.trim().toLowerCase());

const syncItemPricing = (item, product, priceType) => {
  if (!product || item.manualPrice) {
    return item;
  }

  if (item.mode === PACKAGE_SALE_MODE && item.package) {
    return {
      ...item,
      packageUnitsCount: String(getPackageUnitsCount(product, item) || item.packageUnitsCount || ''),
      price: toMoney(getPackageUnitPrice(product, item, priceType)),
    };
  }

  return { ...item, price: toMoney(getProductPrice(product, priceType)) };
};

const expenseCategoryOptions = [
  { value: 'delivery', label: 'Доставка' },
  { value: 'packaging', label: 'Упаковка' },
  { value: 'commission', label: 'Комиссия' },
  { value: 'salary', label: 'Зарплата' },
  { value: 'other', label: 'Другое' },
];

const paymentMethodOptions = [
  { value: 'cash', label: 'Наличные' },
  { value: 'bank_transfer', label: 'Банковский перевод' },
  { value: 'card', label: 'Карта' },
  { value: 'other', label: 'Другое' },
];

const SHOW_STATUS_MANAGEMENT = false;

const SaleEditPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { id } = useParams();
  const currentUser = useSelector(selectCurrentUser);
  const isAgent = currentUser?.role === 'agent';
  const agentPriceType = currentUser?.agent_price_type || 'standard';
  const agentPriceTypeLabel =
    currentUser?.agent_price_type_display || PRICE_TYPE_LABELS[agentPriceType] || agentPriceType;
  const isWarehouseRole = ['warehouse_worker', 'warehouse_keeper'].includes(currentUser?.role);
  const backPath = location.state?.from || (isWarehouseRole ? '/sales/warehouse-queue' : '/sales');
  const [formData, setFormData] = useState({
    date: '',
    sale_type: 'wholesale',
    customer: undefined,
    retail_customer_name: '',
    retail_customer_phone: '',
    warehouse: undefined,
    payment_type: 'cash',
    on_credit: false,
    price_type: agentPriceType,
    delivery_responsible_type: 'agent',
    assigned_agent: undefined,
    note: '',
  });
  const [items, setItems] = useState([newSaleItem()]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [debouncedCustomerSearch, setDebouncedCustomerSearch] = useState('');
  const [customerPage, setCustomerPage] = useState(1);
  const [customerOptions, setCustomerOptions] = useState([]);
  const [selectedCustomerDetails, setSelectedCustomerDetails] = useState(null);
  const missingProductRequests = useRef(new Set());
  const [productSearch, setProductSearch] = useState('');
  const [debouncedProductSearch, setDebouncedProductSearch] = useState('');
  const [productOptions, setProductOptions] = useState([]);

  const {
    data: saleData,
    isLoading: isLoadingSale,
    refetch: refetchSale,
  } = useGetSaleByIdQuery(id);
  const { data: expensesData, isLoading: isLoadingExpenses } = useGetSaleExpensesBySaleQuery(id);
  const { data: cashboxesData, isLoading: isLoadingCashboxes } = useGetCashboxesQuery({ page_size: 200 });
  const { data: customersData, isLoading: isLoadingCustomers } = useGetCustomersSelectQuery({
    page: customerPage,
    page_size: 20,
    ...(debouncedCustomerSearch ? { search: debouncedCustomerSearch } : {}),
  });
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery();
  const { data: productsData, isLoading: isLoadingProducts } = useGetProductsQuery({
    page_size: 100,
    ...(debouncedProductSearch ? { search: debouncedProductSearch } : {}),
    ...(formData.warehouse ? { warehouse: formData.warehouse } : {}),
  });
  const [fetchProductById] = useLazyGetProductByIdQuery();
  const [fetchCustomerById] = useLazyGetCustomerByIdQuery();
  const { data: usersData, isLoading: isLoadingUsers } = useGetUsersQuery({ page_size: 100 });
  const [updateSale, { isLoading: isUpdating }] = useUpdateSaleMutation();
  const [setSaleStatus, { isLoading: isSettingStatus }] = useSetSaleStatusMutation();
  const [confirmSale, { isLoading: isConfirmingSale }] = useConfirmSaleMutation();
  const [cancelSale, { isLoading: isCancellingSale }] = useCancelSaleMutation();
  const [unloadSale, { isLoading: isUnloadingSale }] = useUnloadSaleMutation();
  const [updateSaleDeliveryStatus, { isLoading: isUpdatingDelivery }] =
    useUpdateSaleDeliveryStatusMutation();
  const [approveSalePayment, { isLoading: isApprovingPayment }] =
    useApproveSalePaymentMutation();
  const [rejectSalePayment, { isLoading: isRejectingPayment }] =
    useRejectSalePaymentMutation();
  const [createSaleExpense, { isLoading: isCreatingExpense }] = useCreateSaleExpenseMutation();
  const [deleteSaleExpense, { isLoading: isDeletingExpense }] = useDeleteSaleExpenseMutation();
  const [expenseForm] = Form.useForm();
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [deliveryAction, setDeliveryAction] = useState(null);
  const [deliveryNote, setDeliveryNote] = useState('');
  const [rejectPaymentOpen, setRejectPaymentOpen] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [paymentSale, setPaymentSale] = useState(null);
  const [hydratedProducts, setHydratedProducts] = useState([]);

  const customers = customerOptions;
  const warehouses = toList(warehousesData);
  const products = useMemo(() => {
    const productMap = new Map(
      productOptions.map((product) => [String(product.id), product])
    );

    hydratedProducts.forEach((product) => {
      productMap.set(String(product.id), product);
    });

    toList(saleData?.items).forEach((item) => {
      const productId = getItemProductId(item);

      if (!productId || productMap.has(String(productId))) {
        return;
      }

      productMap.set(String(productId), {
        ...(typeof item.product === 'object' ? item.product : {}),
        id: productId,
        name:
          item.product_name ||
          item.product?.name ||
          item.product_title ||
          `Товар #${productId}`,
        sku: item.sku || item.product?.sku,
        barcode: item.barcode || item.product?.barcode,
      });
    });

    return Array.from(productMap.values());
  }, [productOptions, saleData, hydratedProducts]);
  const users = toList(usersData);
  const agents = users.filter((user) => user.role === 'agent' && user.is_active !== false);
  const expenses = toList(expensesData);
  const cashboxes = toList(cashboxesData);
  const isRetailSale = formData.sale_type === 'retail';
  const isAdmin = isAdminSaleRole(currentUser?.role);
  const saleActions = saleData ? getAvailableSaleActions(saleData, currentUser) : {};
  const canEditCurrentSale = saleData ? canEditSale(saleData, currentUser) : false;
  const isSubmitting = isUpdating;
  const hasMoreCustomers = Boolean(customersData?.next);

  useEffect(() => {
    if (!isAgent || !currentUser?.id) {
      return;
    }

    setFormData((prev) => ({
      ...prev,
      sale_type: 'wholesale',
      delivery_responsible_type: 'agent',
      assigned_agent: currentUser.id,
      retail_customer_name: '',
      retail_customer_phone: '',
      price_type: agentPriceType,
    }));
  }, [agentPriceType, currentUser?.id, isAgent]);

  useEffect(() => {
    const timerId = setTimeout(() => {
      setDebouncedCustomerSearch(customerSearch.trim());
    }, 300);

    return () => clearTimeout(timerId);
  }, [customerSearch]);

  useEffect(() => {
    const timerId = setTimeout(() => {
      setDebouncedProductSearch(productSearch.trim());
    }, 300);

    return () => clearTimeout(timerId);
  }, [productSearch]);

  useEffect(() => {
    setCustomerPage(1);
    setCustomerOptions([]);
  }, [debouncedCustomerSearch]);

  useEffect(() => {
    const nextOptions = toList(customersData).map((customer) => ({
      value: customer.value ?? customer.id,
      label: customer.label || customer.name || `#${customer.id}`,
      name: customer.name || customer.label || `#${customer.id}`,
      phone: customer.phone || '',
      email: customer.email || '',
      is_active: customer.is_active,
      price_type: customer.price_type,
      agent: customer.agent,
    }));

    setCustomerOptions((prev) =>
      customerPage === 1 ? mergeSelectOptions([], nextOptions) : mergeSelectOptions(prev, nextOptions)
    );
  }, [customerPage, customersData]);

  useEffect(() => {
    setProductOptions((prev) => {
      const productMap = new Map(prev.map((product) => [String(product.id), product]));
      toList(productsData).forEach((product) => productMap.set(String(product.id), product));
      return Array.from(productMap.values());
    });
  }, [productsData]);

  useEffect(() => {
    missingProductRequests.current.clear();
    setHydratedProducts([]);
    setProductOptions([]);
    setCustomerOptions([]);
    setSelectedCustomerDetails(null);
  }, [id]);

  useEffect(() => {
    if (!saleData) {
      return;
    }

    setFormData({
      date: saleData.date || '',
      sale_type: saleData.sale_type || 'wholesale',
      customer: getEntityId(saleData.customer),
      retail_customer_name: saleData.retail_customer_name || '',
      retail_customer_phone: saleData.retail_customer_phone || saleData.customer_phone || '',
      warehouse: getEntityId(saleData.warehouse),
      payment_type: saleData.payment_type || 'cash',
      on_credit: saleData.sale_type === 'retail' ? false : Boolean(saleData.on_credit),
      price_type: saleData.price_type || agentPriceType,
      delivery_responsible_type:
        saleData.sale_type === 'retail'
          ? 'pickup'
          : saleData.delivery_responsible_type || 'agent',
      assigned_agent: saleData.sale_type === 'retail' ? undefined : getEntityId(saleData.assigned_agent),
      note: saleData.note || '',
    });

    const mappedItems = toList(saleData.items).map((item, index) => ({
      id: item.id || `${saleData.id}-${index}`,
      product: String(getItemProductId(item) ?? ''),
      mode: item.package_id ? PACKAGE_SALE_MODE : UNIT_SALE_MODE,
      quantity: item.package_id ? '1.00' : String(item.quantity ?? '1.00'),
      package: item.package_id || undefined,
      package_quantity: String(item.package_quantity ?? '1.00'),
      packageUnitsCount: String(item.package_units_count ?? ''),
      price: toMoney(item.price ?? item.selling_price ?? 0),
      manualPrice: false,
    }));

    setItems(mappedItems.length > 0 ? mappedItems : [newSaleItem()]);
  }, [agentPriceType, saleData]);

  useEffect(() => {
    const customerId = getEntityId(saleData?.customer);

    if (!customerId) {
      setSelectedCustomerDetails(null);
      return;
    }

    fetchCustomerById(customerId)
      .unwrap()
      .then((customer) => {
        setSelectedCustomerDetails(customer);
        setCustomerOptions((prev) =>
          mergeSelectOptions(prev, [
            {
              value: customer.id,
              label: customer.name || customer.legal_name || `#${customer.id}`,
              name: customer.name || customer.legal_name || `#${customer.id}`,
              phone: customer.phone || '',
              email: customer.email || '',
              is_active: customer.is_active,
              price_type: customer.price_type,
              agent: customer.agent,
            },
          ])
        );
      })
      .catch(() => {
        setSelectedCustomerDetails(null);
      });
  }, [fetchCustomerById, saleData]);

  useEffect(() => {
    toList(saleData?.items).forEach((item) => {
      const productId = getItemProductId(item);

      if (!productId) {
        return;
      }

      const product = getProductById(products, productId);
      const needsHydration =
        !product ||
        !Array.isArray(product.packages) ||
        (product.selling_price == null &&
          product.vip_price == null &&
          product.regional_price == null);

      if (!needsHydration || missingProductRequests.current.has(String(productId))) {
        return;
      }

      missingProductRequests.current.add(String(productId));
      fetchProductById(productId)
        .unwrap()
        .then((fullProduct) => {
          setHydratedProducts((prev) => {
            const nextMap = new Map(prev.map((current) => [String(current.id), current]));
            nextMap.set(String(fullProduct.id), fullProduct);
            return Array.from(nextMap.values());
          });
        })
        .catch(() => {});
    });
  }, [fetchProductById, products, saleData]);

  const calculateItemTotal = (item) => {
    const product = getProductById(products, item.product);
    return getSaleItemBaseQuantity(product, item) * Number(item.price || 0);
  };
  const calculateTotal = () => items.reduce((sum, item) => sum + calculateItemTotal(item), 0);
  const expensesTotal =
    saleData?.expenses_total ?? expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const netAmount =
    saleData?.net_amount ?? Number(saleData?.total_amount || 0) - Number(expensesTotal || 0);

  const showApiErrors = (error, fallback = 'Ошибка при обновлении продажи') =>
    showSaleApiErrors(error, message, fallback);

  const handleChange = (field, value) => {
    if (field === 'sale_type') {
      if (isAgent) {
        setFormData((prev) => ({
          ...prev,
          sale_type: 'wholesale',
          delivery_responsible_type: 'agent',
          assigned_agent: currentUser?.id || prev.assigned_agent,
          retail_customer_name: '',
          retail_customer_phone: '',
        }));
        return;
      }

      setFormData((prev) => {
        if (value === 'retail') {
          return {
            ...prev,
            sale_type: value,
            customer: undefined,
            retail_customer_name: prev.retail_customer_name || '',
            retail_customer_phone: prev.retail_customer_phone || '',
            on_credit: false,
            delivery_responsible_type: 'pickup',
            assigned_agent: undefined,
          };
        }

        return {
          ...prev,
          sale_type: value,
          retail_customer_name: '',
          retail_customer_phone: '',
          delivery_responsible_type:
            prev.delivery_responsible_type === 'pickup' ? 'agent' : prev.delivery_responsible_type,
        };
      });
      return;
    }

    setFormData((prev) => ({ ...prev, [field]: value }));

    if (field === 'customer') {
      if (!value) {
        setSelectedCustomerDetails(null);
        setFormData((prev) => ({
          ...prev,
          customer: undefined,
          assigned_agent:
            isAgent
              ? currentUser?.id || prev.assigned_agent
              : prev.delivery_responsible_type === 'agent'
              ? undefined
              : prev.assigned_agent,
        }));
        return;
      }

      fetchCustomerById(value)
        .unwrap()
        .then((customer) => {
          setSelectedCustomerDetails(customer);
          setCustomerOptions((prev) =>
            mergeSelectOptions(prev, [
              {
                value: customer.id,
                label: customer.name || customer.legal_name || `#${customer.id}`,
                name: customer.name || customer.legal_name || `#${customer.id}`,
                phone: customer.phone || '',
                email: customer.email || '',
                is_active: customer.is_active,
                price_type: customer.price_type,
                agent: customer.agent,
              },
            ])
          );
          setFormData((prev) => ({
            ...prev,
            customer: value,
            assigned_agent:
              isAgent
                ? currentUser?.id || prev.assigned_agent
                : prev.delivery_responsible_type === 'agent'
                ? customer?.agent || prev.assigned_agent
                : prev.assigned_agent,
          }));
        })
        .catch(() => {
          setSelectedCustomerDetails(null);
          setFormData((prev) => ({
            ...prev,
            customer: value,
          }));
        });
      return;
    }

    if (field === 'delivery_responsible_type') {
      if (isAgent) {
        setFormData((prev) => ({
          ...prev,
          delivery_responsible_type: 'agent',
          assigned_agent: currentUser?.id || prev.assigned_agent,
        }));
        return;
      }

      if (isRetailSale) {
        setFormData((prev) => ({
          ...prev,
          delivery_responsible_type: 'pickup',
          assigned_agent: undefined,
        }));
        return;
      }

      setFormData((prev) => ({
        ...prev,
        delivery_responsible_type: value,
        assigned_agent:
          value === 'agent'
            ? prev.assigned_agent || selectedCustomerDetails?.agent
            : undefined,
      }));
    }

    if (field === 'price_type') {
      setItems((prev) =>
        prev.map((item) => {
          if (!item.product) {
            return item;
          }

          const product = getProductById(products, item.product);
          return syncItemPricing(item, product, value);
        })
      );
    }
  };

  const handleItemChange = (itemId, field, value) => {
    setItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, [field]: value } : item))
    );
  };

  const addItem = () => {
    setItems((prev) => [...prev, newSaleItem()]);
  };

  const removeItem = (itemId) => {
    setItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const buildPayload = () => ({
    date: formData.date,
    sale_type: formData.sale_type,
    ...(formData.customer ? { customer: formData.customer } : {}),
    ...(isRetailSale
      ? {
          retail_customer_name: formData.retail_customer_name.trim(),
          retail_customer_phone: formData.retail_customer_phone.trim(),
        }
      : {}),
    warehouse: formData.warehouse,
    ...(!isAgent ? { price_type: formData.price_type } : {}),
    delivery_responsible_type: isRetailSale ? 'pickup' : formData.delivery_responsible_type,
    ...(!isAgent && !isRetailSale && formData.delivery_responsible_type === 'agent' && formData.assigned_agent
      ? { assigned_agent: formData.assigned_agent }
      : {}),
    payment_type: formData.payment_type,
    on_credit: isRetailSale ? false : formData.on_credit,
    note: formData.note || '',
    items: items.map((item) => ({
      ...(isPersistedEntityId(item.id) ? { id: Number(item.id) } : {}),
      product: item.product,
      ...(item.mode === PACKAGE_SALE_MODE && item.package
        ? {
            package: item.package,
            package_quantity: toMoney(item.package_quantity),
          }
        : {
            quantity: toMoney(item.quantity),
          }),
      price: toMoney(item.price),
    })),
  });

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!canEditCurrentSale) {
      message.warning('Редактирование доступно только для черновиков');
      return;
    }

    if (!formData.date || !formData.warehouse) {
      message.error('Заполните дату и склад');
      return;
    }

    if (!isRetailSale && !formData.customer) {
      message.error('Выберите клиента для оптовой продажи');
      return;
    }

    if (isRetailSale && !formData.retail_customer_name.trim()) {
      message.error('Укажите имя розничного покупателя');
      return;
    }

    if (!isAgent && !isRetailSale && formData.delivery_responsible_type === 'agent' && !formData.assigned_agent) {
      message.error('Выберите агента или клиента с назначенным агентом');
      return;
    }

    const hasInvalidItem = items.some((item) => {
      const product = getProductById(products, item.product);
      const quantity =
        item.mode === PACKAGE_SALE_MODE
          ? Number(item.package_quantity || 0)
          : Number(item.quantity || 0);

      if (!item.product || quantity <= 0 || Number(item.price) < 0) {
        return true;
      }

      if (item.mode === PACKAGE_SALE_MODE) {
        return !item.package || getPackageUnitsCount(product, item) <= 0;
      }

      return false;
    });

    if (hasInvalidItem) {
      message.error('В каждой позиции выберите товар, количество и цену');
      return;
    }

    try {
      await updateSale({ id, ...buildPayload() }).unwrap();
      message.success('Продажа обновлена');
      navigate(backPath);
    } catch (error) {
      console.error('Update sale error:', error);
      showApiErrors(error);
    }
  };

  const openExpenseModal = () => {
    expenseForm.setFieldsValue({
      date: today(),
      category: 'delivery',
      method: 'cash',
      cashbox: undefined,
      amount: '',
      note: '',
    });
    setIsExpenseModalOpen(true);
  };

  const handleCreateExpense = async (values) => {
    try {
      await createSaleExpense({
        sale: Number(id),
        cashbox: values.cashbox,
        date: values.date,
        category: values.category,
        method: values.method,
        amount: Number(values.amount || 0).toFixed(2),
        note: values.note || '',
      }).unwrap();
      message.success('Расход добавлен');
      setIsExpenseModalOpen(false);
      expenseForm.resetFields();
    } catch (error) {
      console.error('Create sale expense error:', error);
      showApiErrors(error, 'Ошибка при добавлении расхода');
    }
  };

  const handleDeleteExpense = async (expense) => {
    try {
      await deleteSaleExpense({ id: expense.id, sale: Number(id) }).unwrap();
      message.success('Расход удален');
    } catch (error) {
      console.error('Delete sale expense error:', error);
      showApiErrors(error, 'Ошибка при удалении расхода');
    }
  };

  const refreshAfterAction = async (successMessage) => {
    await refetchSale();
    if (successMessage) {
      message.success(successMessage);
    }
  };

  const handleConfirmSale = async () => {
    try {
      await confirmSale(id).unwrap();
      await refreshAfterAction('Продажа подтверждена');
    } catch (error) {
      console.error('Confirm sale error:', error);
      showApiErrors(error, 'Не удалось подтвердить продажу');
    }
  };

  const handleCancelSale = async () => {
    Modal.confirm({
      title: `Отменить продажу ${saleData?.number || ''}?`,
      content:
        'Продажа будет полностью отменена: товары вернутся на склад, а связанные платежи и расходы будут пересчитаны.',
      okText: 'Отменить продажу',
      okType: 'danger',
      cancelText: 'Назад',
      onOk: async () => {
        try {
          await cancelSale(id).unwrap();
          await refreshAfterAction('Продажа отменена');
        } catch (error) {
          console.error('Cancel sale error:', error);
          showApiErrors(error, 'Не удалось отменить продажу');
          throw error;
        }
      },
    });
  };

  const handleUnloadSale = async () => {
    try {
      await unloadSale({ id }).unwrap();
      await refreshAfterAction('Продажа отгружена со склада');
    } catch (error) {
      console.error('Unload sale error:', error);
      showApiErrors(error, 'Не удалось отгрузить продажу');
    }
  };

  const handleMarkPaid = () => setPaymentSale(saleData);

  const handleApprovePayment = async () => {
    try {
      await approveSalePayment(id).unwrap();
      await refreshAfterAction('Оплата подтверждена');
    } catch (error) {
      console.error('Approve sale payment error:', error);
      showApiErrors(error, 'Не удалось подтвердить оплату');
    }
  };

  const handleDeliveryUpdate = async () => {
    if (!deliveryAction?.status) {
      return;
    }

    try {
      await updateSaleDeliveryStatus({
        id,
        delivery_status: deliveryAction.status,
        note: deliveryNote,
      }).unwrap();
      setDeliveryAction(null);
      setDeliveryNote('');
      await refreshAfterAction(
        deliveryAction.status === 'delivered'
          ? 'Доставка отмечена как выполненная'
          : 'Доставка отмечена как невыполненная'
      );
    } catch (error) {
      console.error('Update delivery status error:', error);
      showApiErrors(error, 'Не удалось обновить статус доставки');
    }
  };

  const handleRejectPayment = async () => {
    try {
      await rejectSalePayment({ id, note: rejectNote }).unwrap();
      setRejectPaymentOpen(false);
      setRejectNote('');
      await refreshAfterAction('Оплата отклонена');
    } catch (error) {
      console.error('Reject sale payment error:', error);
      showApiErrors(error, 'Не удалось отклонить оплату');
    }
  };

  const isFinalSaleStatus = FINAL_SALE_STATUSES.includes(saleData?.status);
  const saleStatusOptions = isFinalSaleStatus
    ? [
        {
          value: saleData?.status,
          label: getSaleStatusLabel(saleData?.status, saleData?.status_display, saleData?.submitted_to_admin_at),
        },
      ]
    : SALE_SET_STATUS_OPTIONS;

  const deliveryStatusOptions = [
    {
      value: saleData?.delivery_status,
      label: getDeliveryStatusLabel(saleData?.delivery_status, saleData?.delivery_status_display),
    },
    ...(saleActions.markDelivered ? [{ value: 'delivered', label: 'Доставлено' }] : []),
    ...(saleActions.markNotDelivered ? [{ value: 'not_delivered', label: 'Не доставлено' }] : []),
  ].filter(
    (option, index, array) =>
      option.value && array.findIndex((item) => item.value === option.value) === index
  );

  const isStatusActionLoading =
    isSettingStatus ||
    isConfirmingSale ||
    isCancellingSale ||
    isUnloadingSale ||
    isUpdatingDelivery ||
    isApprovingPayment ||
    isRejectingPayment;

  const handleAdminSaleStatusChange = async (nextStatus) => {
    if (!nextStatus || nextStatus === saleData?.status) {
      return;
    }

    try {
      await setSaleStatus({ id, status: nextStatus }).unwrap();
      await refreshAfterAction('Статус продажи изменен');
    } catch (error) {
      console.error('Set sale status error:', error);
      showApiErrors(error, 'Не удалось изменить статус продажи');
    }
  };

  const handleAdminDeliveryStatusChange = (nextStatus) => {
    if (!nextStatus || nextStatus === saleData?.delivery_status) {
      return;
    }

    setDeliveryAction({ status: nextStatus });
    setDeliveryNote(saleData?.delivery_note || '');
  };

  if (isLoadingSale) {
    return (
      <div className={styles.container}>
        <div style={{ textAlign: 'center', padding: '100px' }}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Button variant="ghost" onClick={() => navigate(backPath)}>
          <ArrowLeft size={20} />
          Назад
        </Button>
      </div>

      <Card
        title={
          <div className={styles.titleSection}>
            <ShoppingCart className={styles.icon} />
            <h2 className={styles.title}>Редактирование продажи {saleData?.number || ''}</h2>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className={styles.form}>
          {!canEditCurrentSale && (
            <div className={styles.paymentHint}>
              Продажа в статусе {saleData?.status_display || saleData?.status}. После подтверждения
              редактирование на фронте заблокировано.
            </div>
          )}

          {isAdmin && SHOW_STATUS_MANAGEMENT && (
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h3 className={styles.sectionTitle}>Управление статусом</h3>
              </div>
              <div className={styles.totalSection}>
                <span>
                  Статус продажи:{' '}
                  <strong>{getSaleStatusLabel(saleData?.status, saleData?.status_display, saleData?.submitted_to_admin_at)}</strong>
                </span>
                <span>
                  Доставка:{' '}
                  <strong>
                    {getDeliveryStatusLabel(
                      saleData?.delivery_status,
                      saleData?.delivery_status_display
                    )}
                  </strong>
                </span>
              </div>
              <div className={styles.grid}>
                <Select
                  value={saleData?.status}
                  onChange={handleAdminSaleStatusChange}
                  disabled={isFinalSaleStatus || isStatusActionLoading}
                  options={saleStatusOptions}
                  placeholder="Статус продажи"
                />
                <Select
                  value={saleData?.delivery_status}
                  onChange={handleAdminDeliveryStatusChange}
                  disabled={isStatusActionLoading || deliveryStatusOptions.length <= 1}
                  options={deliveryStatusOptions}
                  placeholder="Статус доставки"
                />
              </div>
              <div className={styles.actions}>
                {saleActions.edit && (
                  <Button htmlType="submit" loading={isSubmitting} disabled={!canEditCurrentSale}>
                    Сохранить изменения
                  </Button>
                )}
                {saleActions.confirm && (
                  <Button
                    htmlType="button"
                    variant="outline"
                    loading={isConfirmingSale}
                    onClick={handleConfirmSale}
                  >
                    <CheckCircle2 size={16} />
                    Подтвердить
                  </Button>
                )}
                {saleActions.unload && (
                  <Button
                    htmlType="button"
                    variant="outline"
                    loading={isUnloadingSale}
                    onClick={handleUnloadSale}
                  >
                    <PackageCheck size={16} />
                    Отгрузить
                  </Button>
                )}
                {saleActions.markDelivered && (
                  <Button
                    htmlType="button"
                    variant="outline"
                    loading={isUpdatingDelivery}
                    onClick={() => {
                      setDeliveryAction({ status: 'delivered' });
                      setDeliveryNote(saleData?.delivery_note || '');
                    }}
                  >
                    <Truck size={16} />
                    Доставлено
                  </Button>
                )}
                {saleActions.markNotDelivered && (
                  <Button
                    htmlType="button"
                    variant="outline"
                    danger
                    loading={isUpdatingDelivery}
                    onClick={() => {
                      setDeliveryAction({ status: 'not_delivered' });
                      setDeliveryNote(saleData?.delivery_note || '');
                    }}
                  >
                    <XCircle size={16} />
                    Не доставлено
                  </Button>
                )}
                {saleActions.markPaid && (
                  <Button
                    htmlType="button"
                    variant="outline"
                    onClick={handleMarkPaid}
                  >
                    <WalletCards size={16} />
                    Оплата
                  </Button>
                )}
                {saleActions.approvePayment && (
                  <Button
                    htmlType="button"
                    variant="outline"
                    loading={isApprovingPayment}
                    onClick={handleApprovePayment}
                  >
                    <CheckCircle2 size={16} />
                    Подтвердить оплату
                  </Button>
                )}
                {saleActions.rejectPayment && (
                  <Button
                    htmlType="button"
                    variant="outline"
                    danger
                    onClick={() => {
                      setRejectPaymentOpen(true);
                      setRejectNote('');
                    }}
                  >
                    <XCircle size={16} />
                    Отклонить оплату
                  </Button>
                )}
                {saleActions.cancel && (
                  <Button
                    htmlType="button"
                    variant="outline"
                    danger
                    loading={isCancellingSale}
                    onClick={handleCancelSale}
                  >
                    <Ban size={16} />
                    Отменить продажу
                  </Button>
                )}
              </div>
            </div>
          )}

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Основная информация</h3>
            <div className={styles.grid}>
              <Input
                type="date"
                value={formData.date}
                onChange={(event) => handleChange('date', event.target.value)}
                disabled={!canEditCurrentSale || isSubmitting}
              />

              {!isAgent && (
                <Select
                placeholder="Тип продажи"
                value={formData.sale_type}
                onChange={(value) => handleChange('sale_type', value)}
                disabled={!canEditCurrentSale || isSubmitting}
                options={[
                  { value: 'wholesale', label: 'Оптовая' },
                  { value: 'retail', label: 'Розничная' },
                ]}
              />
              )}

              <Select
                placeholder="Клиент (необязательно)"
                value={formData.customer}
                onChange={(value) => handleChange('customer', value)}
                allowClear
                loading={isLoadingCustomers}
                disabled={!canEditCurrentSale || isSubmitting || isRetailSale}
                showSearch
                filterOption={false}
                onSearch={setCustomerSearch}
                onPopupScroll={(event) => {
                  if (!hasMoreCustomers || isLoadingCustomers) {
                    return;
                  }

                  const target = event.target;
                  const reachedBottom =
                    target.scrollTop + target.clientHeight >= target.scrollHeight - 16;

                  if (reachedBottom) {
                    setCustomerPage((prev) => prev + 1);
                  }
                }}
                options={customerOptions}
              />

              {isRetailSale && (
                <>
                  <Input
                    placeholder="Имя покупателя"
                    value={formData.retail_customer_name}
                    onChange={(event) => handleChange('retail_customer_name', event.target.value)}
                    disabled={!canEditCurrentSale || isSubmitting}
                  />
                  <Input
                    placeholder="Телефон покупателя"
                    value={formData.retail_customer_phone}
                    onChange={(event) => handleChange('retail_customer_phone', event.target.value)}
                    disabled={!canEditCurrentSale || isSubmitting}
                  />
                </>
              )}

              {isAgent ? (
                <div className={styles.debtPreview}>
                  {'\u0422\u0438\u043f \u0446\u0435\u043d\u044b: '}<strong>{agentPriceTypeLabel}</strong>
                </div>
              ) : (
                <Select
                  placeholder={'\u0422\u0438\u043f \u0446\u0435\u043d\u044b'}
                  value={formData.price_type}
                  onChange={(value) => handleChange('price_type', value)}
                  disabled={!canEditCurrentSale || isSubmitting}
                  options={PRICE_TYPE_OPTIONS}
                />
              )}

              <Select
                placeholder="Склад"
                value={formData.warehouse}
                onChange={(value) => handleChange('warehouse', value)}
                loading={isLoadingWarehouses}
                disabled={!canEditCurrentSale || isSubmitting}
                options={warehouses.map((warehouse) => ({
                  value: warehouse.id,
                  label: warehouse.name,
                }))}
              />

              {!isAgent && (
                <Select
                placeholder="Ответственный за доставку"
                value={formData.delivery_responsible_type}
                onChange={(value) => handleChange('delivery_responsible_type', value)}
                disabled={!canEditCurrentSale || isSubmitting || isRetailSale}
                options={[
                  { value: 'agent', label: 'Агент' },
                  { value: 'pickup', label: 'Самовывоз' },
                ]}
              />
              )}

              {!isRetailSale && formData.delivery_responsible_type === 'agent' && !isAgent && (
                <Select
                  placeholder="Агент"
                  value={formData.assigned_agent}
                  onChange={(value) => handleChange('assigned_agent', value)}
                  loading={isLoadingUsers}
                  disabled={!canEditCurrentSale || isSubmitting}
                  options={agents.map((agent) => ({
                    value: agent.id,
                    label:
                      agent.full_name ||
                      `${agent.first_name || ''} ${agent.last_name || ''}`.trim() ||
                      agent.email,
                  }))}
                />
              )}

              <Select
                placeholder="Тип оплаты"
                value={formData.payment_type}
                onChange={(value) => handleChange('payment_type', value)}
                disabled={!canEditCurrentSale || isSubmitting}
                options={[
                  { value: 'cash', label: 'Наличные' },
                  { value: 'bank_transfer', label: 'Банковский перевод' },
                  { value: 'card', label: 'Карта' },
                  { value: 'other', label: 'Другое' },
                ]}
              />

              <Select
                placeholder="Продажа в долг"
                value={formData.on_credit}
                onChange={(value) => handleChange('on_credit', value)}
                disabled={!canEditCurrentSale || isSubmitting}
                options={[
                  { value: false, label: 'Нет' },
                  { value: true, label: 'Да' },
                ]}
              />
            </div>
          </div>

          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>Товары</h3>
              <Button
                htmlType="button"
                variant="outline"
                size="sm"
                onClick={addItem}
                disabled={!canEditCurrentSale || isSubmitting}
              >
                <Plus size={16} />
                Добавить товар
              </Button>
            </div>

            <div className={styles.itemsTable}>
              <table>
                <thead>
                  <tr>
                    <th>Товар</th>
                    <th style={{ width: '220px' }}>Режим продажи</th>
                    <th style={{ width: '170px' }}>Количество</th>
                    <th style={{ width: '140px' }}>Цена</th>
                    <th style={{ width: '140px' }}>Сумма</th>
                    <th style={{ width: '50px' }} />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => {
                    const product = getProductById(products, item.product);
                    const packages = getActiveProductPackages(product);
                    const baseQuantity = getSaleItemBaseQuantity(product, item);
                    const unitLabel = product?.unit_display || product?.unit || 'ед.';
                    const productStock = getProductStock(product);

                    return (
                      <tr key={item.id}>
                        <td>
                          <div className={styles.itemRowHeader}>
                            <span className={styles.itemRowIndex}>Товар #{index + 1}</span>
                          </div>
                          <Select
                            placeholder="Выберите товар"
                            value={item.product}
                            onChange={(value) => {
                              const nextProduct = getProductById(products, value);
                              const nextPackages = getActiveProductPackages(nextProduct);
                              const defaultPackage = nextPackages[0];
                              const nextItem = syncItemPricing(
                                {
                                  ...item,
                                  product: value,
                                  mode: defaultPackage ? PACKAGE_SALE_MODE : UNIT_SALE_MODE,
                                  quantity: '1.00',
                                  package: defaultPackage?.id,
                                  package_quantity: '1.00',
                                  packageUnitsCount: defaultPackage?.units_count || '',
                                  manualPrice: false,
                                },
                                nextProduct,
                                formData.price_type
                              );
                              setItems((prev) =>
                                prev.map((current) =>
                                  current.id === item.id ? nextItem : current
                                )
                              );
                            }}
                            loading={isLoadingProducts}
                            disabled={!canEditCurrentSale || isSubmitting}
                            style={{ width: '100%' }}
                            showSearch
                            onSearch={setProductSearch}
                            optionFilterProp="label"
                            filterOption={filterProductOption}
                            options={products.map(buildProductOption)}
                          />
                          {product && (
                            <div
                              className={`${styles.stockQuantity} ${isLowStock(productStock) ? styles.lowStockMeta : ''}`}
                            >
                              На складе:{' '}
                              {productStock === null
                                ? '—'
                                : `${productStock.toLocaleString('ru-RU')} ${unitLabel}`}
                            </div>
                          )}
                        </td>
                        <td>
                          <div className={styles.itemCellStack}>
                            <Select
                              value={item.mode}
                              onChange={(value) => {
                                if (value === PACKAGE_SALE_MODE && packages.length === 0) {
                                  message.warning('У этого товара пока нет активных упаковок');
                                  return;
                                }

                                const nextItem = syncItemPricing(
                                  {
                                    ...item,
                                    mode: value,
                                    package:
                                      value === PACKAGE_SALE_MODE
                                        ? item.package || packages[0]?.id
                                        : undefined,
                                    package_quantity:
                                      value === PACKAGE_SALE_MODE ? item.package_quantity || '1.00' : '1.00',
                                    packageUnitsCount:
                                      value === PACKAGE_SALE_MODE
                                        ? item.packageUnitsCount || packages[0]?.units_count || ''
                                        : '',
                                    manualPrice: false,
                                  },
                                  product,
                                  formData.price_type
                                );
                                setItems((prev) =>
                                  prev.map((current) =>
                                    current.id === item.id ? nextItem : current
                                  )
                                );
                              }}
                              disabled={!canEditCurrentSale || isSubmitting || !product}
                              options={[
                                {
                                  value: PACKAGE_SALE_MODE,
                                  label: 'Упаковкой',
                                  disabled: packages.length === 0,
                                },
                                { value: UNIT_SALE_MODE, label: 'Поштучно' },
                              ]}
                            />

                            {item.mode === PACKAGE_SALE_MODE && (
                              <Select
                                placeholder="Выберите упаковку"
                                value={item.package}
                                onChange={(value) => {
                                  const nextItem = syncItemPricing(
                                    {
                                      ...item,
                                      package: value,
                                      packageUnitsCount:
                                        packages.find((pkg) => String(pkg.id) === String(value))?.units_count || '',
                                      manualPrice: false,
                                    },
                                    product,
                                    formData.price_type
                                  );
                                  setItems((prev) =>
                                    prev.map((current) =>
                                      current.id === item.id ? nextItem : current
                                    )
                                  );
                                }}
                                disabled={!canEditCurrentSale || isSubmitting || !product}
                                options={packages.map((pkg) => ({
                                  value: pkg.id,
                                  label: `${pkg.name} (${pkg.units_count} ${unitLabel})`,
                                }))}
                              />
                            )}
                          </div>
                        </td>
                        <td>
                          <div className={styles.itemCellStack}>
                            <Input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={item.mode === PACKAGE_SALE_MODE ? item.package_quantity : item.quantity}
                              onChange={(event) => {
                                const field =
                                  item.mode === PACKAGE_SALE_MODE ? 'package_quantity' : 'quantity';
                                handleItemChange(item.id, field, event.target.value);
                              }}
                              disabled={!canEditCurrentSale || isSubmitting}
                            />
                            <div className={styles.itemQuantityHint}>
                              Со склада спишется: {baseQuantity.toLocaleString('ru-RU')} {unitLabel}
                            </div>
                          </div>
                        </td>
                        <td>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.price}
                            onChange={(event) => {
                              handleItemChange(item.id, 'price', event.target.value);
                              handleItemChange(item.id, 'manualPrice', true);
                            }}
                            disabled={!canEditCurrentSale || isSubmitting || isAgent}
                          />
                        </td>
                        <td className={styles.itemTotal}>
                          {calculateItemTotal(item).toLocaleString('ru-RU')} KGS
                        </td>
                        <td>
                          {items.length > 1 && (
                            <Button
                              htmlType="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeItem(item.id)}
                              disabled={!canEditCurrentSale || isSubmitting}
                            >
                              <Trash2 size={18} />
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className={styles.addMoreButton}>
              <Button
                htmlType="button"
                variant="outline"
                onClick={addItem}
                disabled={!canEditCurrentSale || isSubmitting}
              >
                <Plus size={16} />
                Добавить товар еще
              </Button>
            </div>

            <div className={styles.totalSection}>
              <span className={styles.totalLabel}>Итого:</span>
              <span className={styles.totalValue}>{calculateTotal().toLocaleString('ru-RU')} KGS</span>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Примечание</h3>
            <textarea
              placeholder="Дополнительная информация"
              value={formData.note}
              onChange={(event) => handleChange('note', event.target.value)}
              className={styles.textarea}
              rows={3}
              disabled={!canEditCurrentSale || isSubmitting}
            />
          </div>

          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <div className={styles.titleSection}>
                <WalletCards className={styles.icon} />
                <h3 className={styles.sectionTitle}>Прочие расходы</h3>
              </div>
              <Button htmlType="button" variant="outline" size="sm" onClick={openExpenseModal}>
                <Plus size={16} />
                Добавить расход
              </Button>
            </div>

            <div className={styles.totalSection}>
              <span>Продажа: <strong>{formatAmount(saleData?.total_amount ?? calculateTotal())}</strong></span>
              <span>Расходы: <strong>{formatAmount(expensesTotal)}</strong></span>
              <span>Чистая сумма: <strong>{formatAmount(netAmount)}</strong></span>
            </div>

            <div className={styles.itemsTable}>
              {isLoadingExpenses ? (
                <div style={{ textAlign: 'center', padding: '32px' }}>
                  <Spin />
                </div>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Дата</th>
                      <th>Категория</th>
                      <th>Касса</th>
                      <th>Метод</th>
                      <th>Сумма</th>
                      <th>Примечание</th>
                      <th style={{ width: '50px' }} />
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.length === 0 ? (
                      <tr>
                        <td colSpan="7" style={{ textAlign: 'center', color: '#6b7280' }}>
                          Расходов по продаже пока нет
                        </td>
                      </tr>
                    ) : (
                      expenses.map((expense) => (
                        <tr key={expense.id}>
                          <td>{new Date(expense.date).toLocaleDateString('ru-RU')}</td>
                          <td>{expense.category_display || expenseCategoryOptions.find((item) => item.value === expense.category)?.label || expense.category}</td>
                          <td>{expense.cashbox_name || '-'}</td>
                          <td>{paymentMethodOptions.find((item) => item.value === expense.method)?.label || expense.method || '-'}</td>
                          <td className={styles.itemTotal}>{formatAmount(expense.amount)}</td>
                          <td>{expense.note || '-'}</td>
                          <td>
                            <Popconfirm
                              title="Удалить расход?"
                              okText="Удалить"
                              cancelText="Отмена"
                              onConfirm={() => handleDeleteExpense(expense)}
                            >
                              <Button htmlType="button" variant="ghost" size="icon" danger loading={isDeletingExpense}>
                                <Trash2 size={18} />
                              </Button>
                            </Popconfirm>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className={styles.actions}>
            <Button htmlType="submit" loading={isSubmitting} disabled={!canEditCurrentSale}>
              Сохранить изменения
            </Button>
            <Button htmlType="button" variant="outline" onClick={() => navigate(backPath)} disabled={isSubmitting}>
              Отмена
            </Button>
          </div>
        </form>
      </Card>

      <Modal
        title="Добавить расход по продаже"
        open={isExpenseModalOpen}
        onCancel={() => setIsExpenseModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={expenseForm} layout="vertical" onFinish={handleCreateExpense}>
          <Form.Item name="date" label="Дата" rules={[{ required: true, message: 'Выберите дату' }]}>
            <Input type="date" disabled={isCreatingExpense} />
          </Form.Item>
          <Form.Item name="category" label="Категория" rules={[{ required: true, message: 'Выберите категорию' }]}>
            <Select options={expenseCategoryOptions} disabled={isCreatingExpense} />
          </Form.Item>
          <Form.Item name="cashbox" label="Касса" rules={[{ required: true, message: 'Выберите кассу' }]}>
            <Select
              loading={isLoadingCashboxes}
              disabled={isCreatingExpense}
              options={cashboxes.map((cashbox) => ({ value: cashbox.id, label: cashbox.name }))}
            />
          </Form.Item>
          <Form.Item name="method" label="Способ оплаты" rules={[{ required: true, message: 'Выберите способ оплаты' }]}>
            <Select options={paymentMethodOptions} disabled={isCreatingExpense} />
          </Form.Item>
          <Form.Item name="amount" label="Сумма" rules={[{ required: true, message: 'Введите сумму' }]}>
            <Input type="number" min="0.01" step="0.01" disabled={isCreatingExpense} />
          </Form.Item>
          <Form.Item name="note" label="Примечание">
            <Input placeholder="Например: доставка клиенту" disabled={isCreatingExpense} />
          </Form.Item>
          <Button htmlType="submit" loading={isCreatingExpense}>
            Добавить расход
          </Button>
        </Form>
      </Modal>
      <Modal
        title={
          deliveryAction?.status === 'not_delivered'
            ? 'Отметить как не доставлено'
            : 'Отметить доставку'
        }
        open={Boolean(deliveryAction)}
        onCancel={() => {
          setDeliveryAction(null);
          setDeliveryNote('');
        }}
        onOk={handleDeliveryUpdate}
        confirmLoading={isUpdatingDelivery}
        okText={deliveryAction?.status === 'not_delivered' ? 'Сохранить' : 'Подтвердить'}
        cancelText="Отмена"
      >
        <Input.TextArea
          rows={4}
          value={deliveryNote}
          onChange={(event) => setDeliveryNote(event.target.value)}
          placeholder="Комментарий по доставке"
        />
      </Modal>

      <Modal
        title="Отклонить оплату"
        open={rejectPaymentOpen}
        onCancel={() => {
          setRejectPaymentOpen(false);
          setRejectNote('');
        }}
        onOk={handleRejectPayment}
        confirmLoading={isRejectingPayment}
        okText="Отклонить"
        cancelText="Отмена"
      >
        <Input.TextArea
          rows={3}
          value={rejectNote}
          onChange={(event) => setRejectNote(event.target.value)}
          placeholder="Причина отклонения"
        />
      </Modal>
      <MarkSalePaidModal
        sale={paymentSale}
        onClose={() => setPaymentSale(null)}
        onSuccess={() => refreshAfterAction()}
      />
    </div>
  );
};

export default SaleEditPage;
