import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { Select, message } from 'antd';
import { Button, Input, Card } from '@/components/ui';
import { ShoppingCart, ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useGetCustomersSelectQuery, useLazyGetCustomerByIdQuery } from '@/api/customerApi';
import { useCreatePaymentMutation, useGetCashboxesQuery } from '@/api/financeApi';
import { useGetProductsQuery } from '@/api/productApi';
import { useCreateSaleMutation, useConfirmSaleMutation } from '@/api/saleApi';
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
import { PRICE_TYPE_OPTIONS, getProductPrice } from '@/utils/pricing';
import { selectCurrentUser } from '@/store/slices/authSlice';
import { showApiErrors as showSaleApiErrors } from './saleWorkflow';
import styles from './SaleCreatePage.module.scss';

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
const getProductById = (products, productId) =>
  products.find((current) => String(current.id) === String(productId));
const getProductName = (product) =>
  product?.name || product?.product_name || product?.title || `РўРѕРІР°СЂ #${product?.id}`;
const buildProductOption = (product) => ({
  value: product.id,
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

const SaleCreatePage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);
  const isAgent = currentUser?.role === 'agent';
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    sale_type: 'wholesale',
    customer: undefined,
    retail_customer_name: '',
    retail_customer_phone: '',
    warehouse: undefined,
    paymentAmount: '0.00',
    paymentCashbox: undefined,
    paymentMethod: 'cash',
    note: '',
    on_credit: false,
    price_type: 'standard',
    delivery_responsible_type: 'agent',
    assigned_agent: undefined,
  });
  const [items, setItems] = useState([newSaleItem()]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [debouncedCustomerSearch, setDebouncedCustomerSearch] = useState('');
  const [customerPage, setCustomerPage] = useState(1);
  const [customerOptions, setCustomerOptions] = useState([]);
  const [selectedCustomerDetails, setSelectedCustomerDetails] = useState(null);
  const [productSearch, setProductSearch] = useState('');
  const [debouncedProductSearch, setDebouncedProductSearch] = useState('');
  const [productOptions, setProductOptions] = useState([]);

  const { data: customersData, isLoading: isLoadingCustomers } = useGetCustomersSelectQuery({
    page: customerPage,
    page_size: 20,
    ...(debouncedCustomerSearch ? { search: debouncedCustomerSearch } : {}),
  });
  const { data: cashboxesData, isLoading: isLoadingCashboxes } = useGetCashboxesQuery({ page_size: 200 });
  const { data: warehousesData, isLoading: isLoadingWarehouses } = useGetWarehousesQuery();
  const { data: productsData, isLoading: isLoadingProducts } = useGetProductsQuery({
    page_size: 100,
    ...(debouncedProductSearch ? { search: debouncedProductSearch } : {}),
    ...(formData.warehouse ? { warehouse: formData.warehouse } : {}),
  });
  const { data: usersData, isLoading: isLoadingUsers } = useGetUsersQuery({ page_size: 100 });
  const [getCustomerById] = useLazyGetCustomerByIdQuery();
  const [createSale, { isLoading: isCreating }] = useCreateSaleMutation();
  const [confirmSale, { isLoading: isConfirming }] = useConfirmSaleMutation();
  const [createPayment, { isLoading: isCreatingPayment }] = useCreatePaymentMutation();

  const cashboxes = toList(cashboxesData);
  const warehouses = toList(warehousesData);
  const products = productOptions;
  const selectedWarehouseName =
    warehouses.find((warehouse) => String(warehouse.id) === String(formData.warehouse))?.name ||
    '';
  const users = toList(usersData);
  const agents = users.filter((user) => user.role === 'agent' && user.is_active !== false);
  const isSubmitting = isCreating || isConfirming || isCreatingPayment;
  const isRetailSale = formData.sale_type === 'retail';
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
    }));
  }, [currentUser?.id, isAgent]);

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
    setProductOptions((prev) => {
      const map = new Map(prev.map((product) => [String(product.id), product]));
      toList(productsData).forEach((product) => map.set(String(product.id), product));
      return Array.from(map.values());
    });
  }, [productsData]);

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
    }));

    setCustomerOptions((prev) =>
      customerPage === 1 ? mergeSelectOptions([], nextOptions) : mergeSelectOptions(prev, nextOptions)
    );
  }, [customerPage, customersData]);

  useEffect(() => {
    if (isAgent) {
      return;
    }

    if (location.state?.saleType === 'retail') {
      setFormData((prev) => ({
        ...prev,
        sale_type: 'retail',
        customer: undefined,
        retail_customer_name: prev.retail_customer_name || '',
        retail_customer_phone: prev.retail_customer_phone || '',
        price_type: 'standard',
        on_credit: false,
        delivery_responsible_type: 'pickup',
        assigned_agent: undefined,
      }));
    }
  }, [isAgent, location.state]);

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

      if (value === 'retail') {
        setSelectedCustomerDetails(null);
      }

      setFormData((prev) => {
        if (value === 'retail') {
          return {
            ...prev,
            sale_type: value,
            customer: undefined,
            price_type: 'standard',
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
          price_type: 'standard',
          assigned_agent:
            prev.delivery_responsible_type === 'agent' ? undefined : prev.assigned_agent,
        }));
        return;
      }

      getCustomerById(value)
        .unwrap()
        .then((customer) => {
          const nextPriceType = customer?.price_type || 'standard';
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
              },
            ])
          );
          setFormData((prev) => ({
            ...prev,
            customer: value,
            price_type: nextPriceType,
            assigned_agent:
              isAgent
                ? currentUser?.id || prev.assigned_agent
                : prev.delivery_responsible_type === 'agent'
                ? customer?.agent || prev.assigned_agent
                : prev.assigned_agent,
          }));
          setItems((prev) =>
            prev.map((item) => {
              if (!item.product) {
                return item;
              }

              const product = getProductById(products, item.product);
              return syncItemPricing(item, product, nextPriceType);
            })
          );
        })
        .catch(() => {
          setSelectedCustomerDetails(null);
          setFormData((prev) => ({
            ...prev,
            customer: value,
            price_type: 'standard',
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

  const handleItemChange = (id, field, value) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const addItem = () => {
    setItems((prev) => [...prev, newSaleItem()]);
  };

  const handleCustomerPopupScroll = (event) => {
    const target = event.target;
    const reachedBottom =
      target.scrollTop + target.clientHeight >= target.scrollHeight - 16;

    if (reachedBottom && hasMoreCustomers && !isLoadingCustomers) {
      setCustomerPage((prev) => prev + 1);
    }
  };

  const removeItem = (id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const calculateItemTotal = (item) => {
    const product = getProductById(products, item.product);
    return getSaleItemBaseQuantity(product, item) * Number(item.price || 0);
  };
  const calculateTotal = () => items.reduce((sum, item) => sum + calculateItemTotal(item), 0);

  const showApiErrors = (error, fallback = 'РћС€РёР±РєР° РїСЂРё СЃРѕР·РґР°РЅРёРё РїСЂРѕРґР°Р¶Рё') =>
    showSaleApiErrors(error, message, fallback);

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
    price_type: formData.price_type,
    delivery_responsible_type: isRetailSale ? 'pickup' : formData.delivery_responsible_type,
    ...(!isRetailSale && formData.delivery_responsible_type === 'agent' && formData.assigned_agent
      ? { assigned_agent: formData.assigned_agent }
      : {}),
    note: formData.note || '',
    on_credit: isRetailSale ? false : formData.on_credit,
    items: items.map((item) => ({
      product: item.product,
      ...(item.mode === PACKAGE_SALE_MODE && item.package
        ? {
            package: item.package,
            package_quantity: toMoney(item.package_quantity),
          }
        : {
            quantity: toMoney(item.quantity),
          }),
      ...(item.manualPrice ? { price: toMoney(item.price) } : {}),
    })),
  });

  const createInitialPayment = (sale) => {
    const paymentAmount = Number(formData.paymentAmount || 0);

    if (paymentAmount <= 0) {
      return null;
    }

    return createPayment({
      date: formData.date,
      cashbox: formData.paymentCashbox,
      direction: 'in',
      method: formData.paymentMethod,
      amount: toMoney(paymentAmount),
      sale: sale.id,
      note: 'РћРїР»Р°С‚Р° РїСЂРё СЃРѕР·РґР°РЅРёРё РїСЂРѕРґР°Р¶Рё',
    }).unwrap();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const shouldConfirm = !isAgent && event.nativeEvent.submitter?.value === 'confirm';

    if (!formData.date || !formData.warehouse) {
      message.error('Р—Р°РїРѕР»РЅРёС‚Рµ РґР°С‚Сѓ, РєР»РёРµРЅС‚Р° Рё СЃРєР»Р°Рґ');
      return;
    }

    if (!isRetailSale && !formData.customer) {
      message.error('Р вЂ”Р В°Р С—Р С•Р В»Р Р…Р С‘РЎвЂљР Вµ Р Т‘Р В°РЎвЂљРЎС“ Р С‘ РЎРѓР С”Р В»Р В°Р Т‘');
      return;
    }

    if (isRetailSale && !formData.retail_customer_name.trim()) {
      message.error('Р Р€Р С”Р В°Р В¶Р С‘РЎвЂљР Вµ Р С‘Р СРЎРЏ РЎР‚Р С•Р В·Р Р…Р С‘РЎвЂЎР Р…Р С•Р С–Р С• Р С—Р С•Р С”РЎС“Р С—Р В°РЎвЂљР ВµР В»РЎРЏ');
      return;
    }

    if (!isRetailSale && formData.delivery_responsible_type === 'agent' && !formData.assigned_agent) {
      message.error('Р’С‹Р±РµСЂРёС‚Рµ Р°РіРµРЅС‚Р° РёР»Рё РєР»РёРµРЅС‚Р° СЃ РЅР°Р·РЅР°С‡РµРЅРЅС‹Рј Р°РіРµРЅС‚РѕРј');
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
      message.error('Р’ РєР°Р¶РґРѕРј С‚РѕРІР°СЂРµ РІС‹Р±РµСЂРёС‚Рµ С‚РѕРІР°СЂ, РєРѕР»РёС‡РµСЃС‚РІРѕ Рё С†РµРЅСѓ');
      return;
    }

    const total = calculateTotal();
    const paymentAmount = Number(formData.paymentAmount || 0);

    if (paymentAmount < 0) {
      message.error('РЎСѓРјРјР° РѕРїР»Р°С‚С‹ РЅРµ РјРѕР¶РµС‚ Р±С‹С‚СЊ РѕС‚СЂРёС†Р°С‚РµР»СЊРЅРѕР№');
      return;
    }

    if (paymentAmount > total) {
      message.error('РЎСѓРјРјР° РѕРїР»Р°С‚С‹ РЅРµ РјРѕР¶РµС‚ Р±С‹С‚СЊ Р±РѕР»СЊС€Рµ РёС‚РѕРіР° РїСЂРѕРґР°Р¶Рё');
      return;
    }

    if (paymentAmount > 0 && !formData.paymentCashbox) {
      message.error('Р’С‹Р±РµСЂРёС‚Рµ РєР°СЃСЃСѓ РґР»СЏ РѕРїР»Р°С‚С‹');
      return;
    }

    try {
      const sale = await createSale(buildPayload()).unwrap();

      if (shouldConfirm) {
        await confirmSale(sale.id).unwrap();
      }

      await createInitialPayment(sale);

      const balance = total - paymentAmount;

      if (paymentAmount > 0 && balance > 0) {
        message.success(`РџСЂРѕРґР°Р¶Р° СЃРѕР·РґР°РЅР°. РћРїР»Р°С‡РµРЅРѕ ${toMoney(paymentAmount)}, РґРѕР»Рі ${toMoney(balance)}`);
      } else if (paymentAmount >= total && total > 0) {
        message.success('РџСЂРѕРґР°Р¶Р° СЃРѕР·РґР°РЅР° Рё РїРѕР»РЅРѕСЃС‚СЊСЋ РѕРїР»Р°С‡РµРЅР°');
      } else if (isAgent) {
        message.success('Р—Р°СЏРІРєР° СЃРѕС…СЂР°РЅРµРЅР° РєР°Рє С‡РµСЂРЅРѕРІРёРє Рё РѕС‚РїСЂР°РІР»РµРЅР° Р°РґРјРёРЅСѓ');
      } else if (shouldConfirm) {
        message.success('РџСЂРѕРґР°Р¶Р° СЃРѕР·РґР°РЅР° Рё РїРѕРґС‚РІРµСЂР¶РґРµРЅР°. РћРїР»Р°С‚С‹ РЅРµС‚, СЃСѓРјРјР° СѓС€Р»Р° РІ РґРѕР»Рі');
      } else {
        message.success('РџСЂРѕРґР°Р¶Р° СЃРѕР·РґР°РЅР°. РћРїР»Р°С‚С‹ РЅРµС‚, СЃСѓРјРјР° СѓС€Р»Р° РІ РґРѕР»Рі');
      }

      navigate('/sales');
    } catch (error) {
      console.error('Create sale error:', error);
      showApiErrors(error);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Button variant="ghost" onClick={() => navigate('/sales')}>
          <ArrowLeft size={20} />
          РќР°Р·Р°Рґ
        </Button>
      </div>

      <Card
        title={
          <div className={styles.titleSection}>
            <ShoppingCart className={styles.icon} />
            <h2 className={styles.title}>РЎРѕР·РґР°РЅРёРµ РїСЂРѕРґР°Р¶Рё</h2>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>РћСЃРЅРѕРІРЅР°СЏ РёРЅС„РѕСЂРјР°С†РёСЏ</h3>
            <div className={styles.grid}>
              <Input
                name="date"
                type="date"
                value={formData.date}
                onChange={(event) => handleChange('date', event.target.value)}
                disabled={isSubmitting}
                required
              />

              {!isAgent && (
                <Select
                  placeholder="?????? ??????????????"
                  value={formData.sale_type}
                  onChange={(value) => handleChange('sale_type', value)}
                  disabled={isSubmitting}
                  options={[
                    { value: 'wholesale', label: '??????????????' },
                    { value: 'retail', label: '??????????????????' },
                  ]}
                />
              )}

              <Select
                placeholder="РљР»РёРµРЅС‚"
                value={formData.customer}
                onChange={(value) => handleChange('customer', value)}
                onSearch={setCustomerSearch}
                onPopupScroll={handleCustomerPopupScroll}
                showSearch
                filterOption={false}
                allowClear
                loading={isLoadingCustomers}
                disabled={isSubmitting || isRetailSale}
                options={customerOptions}
              />

              {isRetailSale && (
                <>
                  <Input
                    placeholder="РРјСЏ РїРѕРєСѓРїР°С‚РµР»СЏ"
                    value={formData.retail_customer_name}
                    onChange={(event) => handleChange('retail_customer_name', event.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                  <Input
                    placeholder="РўРµР»РµС„РѕРЅ РїРѕРєСѓРїР°С‚РµР»СЏ"
                    value={formData.retail_customer_phone}
                    onChange={(event) => handleChange('retail_customer_phone', event.target.value)}
                    disabled={isSubmitting}
                  />
                </>
              )}

              <Select
                placeholder="РўРёРї С†РµРЅС‹"
                value={formData.price_type}
                onChange={(value) => handleChange('price_type', value)}
                disabled={isSubmitting}
                options={PRICE_TYPE_OPTIONS}
              />

              <Select
                placeholder="??????????"
                value={formData.warehouse}
                onChange={(value) => handleChange('warehouse', value)}
                loading={isLoadingWarehouses}
                disabled={isSubmitting}
                options={warehouses.map((warehouse) => ({
                  value: warehouse.id,
                  label: warehouse.name,
                }))}
              />

              {!isAgent && (
                <Select
                  placeholder="?????????????????????????? ???? ????????????????"
                  value={formData.delivery_responsible_type}
                  onChange={(value) => handleChange('delivery_responsible_type', value)}
                  disabled={isSubmitting || isRetailSale}
                  options={[{ value: 'agent', label: '??????????' }]}
                />
              )}

              {!isRetailSale && formData.delivery_responsible_type === 'agent' && !isAgent && (
                <Select
                  placeholder="??????????"
                  value={formData.assigned_agent}
                  onChange={(value) => handleChange('assigned_agent', value)}
                  loading={isLoadingUsers}
                  disabled={isSubmitting}
                  options={agents.map((agent) => ({
                    value: agent.id,
                    label:
                      agent.full_name ||
                      `${agent.first_name || ''} ${agent.last_name || ''}`.trim() ||
                      agent.email,
                  }))}
                />
              )}
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>РћРїР»Р°С‚Р° РїСЂРё СЃРѕР·РґР°РЅРёРё</h3>
            <div className={styles.paymentHint}>
              Р•СЃР»Рё РєР»РёРµРЅС‚ РЅРµ РѕРїР»Р°С‚РёР» СЃРµР№С‡Р°СЃ, РѕСЃС‚Р°РІСЊС‚Рµ СЃСѓРјРјСѓ 0. Р”РѕР»Рі Р±СѓРґРµС‚ СЂР°РІРµРЅ РёС‚РѕРіСѓ РїСЂРѕРґР°Р¶Рё.
            </div>
            <div className={styles.grid}>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={formData.paymentAmount}
                onChange={(event) => handleChange('paymentAmount', event.target.value)}
                disabled={isSubmitting}
                placeholder="РћРїР»Р°С‡РµРЅРѕ СЃРµР№С‡Р°СЃ"
              />

              <Select
                placeholder="РљР°СЃСЃР°"
                value={formData.paymentCashbox}
                onChange={(value) => handleChange('paymentCashbox', value)}
                loading={isLoadingCashboxes}
                disabled={isSubmitting || Number(formData.paymentAmount || 0) <= 0}
                options={cashboxes.map((cashbox) => ({
                  value: cashbox.id,
                  label: cashbox.name,
                }))}
              />

              <Select
                placeholder="РњРµС‚РѕРґ РѕРїР»Р°С‚С‹"
                value={formData.paymentMethod}
                onChange={(value) => handleChange('paymentMethod', value)}
                disabled={isSubmitting || Number(formData.paymentAmount || 0) <= 0}
                options={[
                  { value: 'cash', label: 'РќР°Р»РёС‡РЅС‹Рµ' },
                  { value: 'bank_transfer', label: 'Р‘Р°РЅРєРѕРІСЃРєРёР№ РїРµСЂРµРІРѕРґ' },
                  { value: 'card', label: 'РљР°СЂС‚Р°' },
                  { value: 'other', label: 'Р”СЂСѓРіРѕРµ' },
                ]}
              />

              <div className={styles.debtPreview}>
                Р”РѕР»Рі РєР»РёРµРЅС‚Р°:{' '}
                <strong>
                  {Math.max(calculateTotal() - Number(formData.paymentAmount || 0), 0).toLocaleString('ru-RU')} KGS
                </strong>
              </div>

              <Select
                placeholder="РўРѕРІР°СЂ РІ РґРѕР»Рі"
                value={formData.on_credit}
                onChange={(value) => handleChange('on_credit', value)}
                disabled={isSubmitting}
                options={[
                  { value: false, label: 'РќРµС‚' },
                  { value: true, label: 'Р”Р°' },
                ]}
              />
            </div>
          </div>

          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>РўРѕРІР°СЂС‹</h3>
              <Button htmlType="button" variant="outline" size="sm" onClick={addItem} disabled={isSubmitting}>
                <Plus size={16} />
                Р”РѕР±Р°РІРёС‚СЊ С‚РѕРІР°СЂ
              </Button>
            </div>
            <div className={styles.paymentHint}>
              {selectedWarehouseName
                ? `Р’С‹Р±СЂР°РЅ СЃРєР»Р°Рґ: ${selectedWarehouseName}`
                : 'РЎРЅР°С‡Р°Р»Р° РІС‹Р±РµСЂРёС‚Рµ СЃРєР»Р°Рґ, С‡С‚РѕР±С‹ РІРёРґРµС‚СЊ РѕСЃС‚Р°С‚РѕРє Рё СЃРїРёСЃР°РЅРёРµ РїРѕ РЅСѓР¶РЅРѕРјСѓ СЃРєР»Р°РґСѓ.'}
            </div>

            <div className={styles.itemsTable}>
              <table>
                <thead>
                  <tr>
                    <th>РўРѕРІР°СЂ</th>
                    <th style={{ width: '220px' }}>Р РµР¶РёРј РїСЂРѕРґР°Р¶Рё</th>
                    <th style={{ width: '170px' }}>РљРѕР»РёС‡РµСЃС‚РІРѕ</th>
                    <th style={{ width: '140px' }}>Р¦РµРЅР°</th>
                    <th style={{ width: '140px' }}>РЎСѓРјРјР°</th>
                    <th style={{ width: '50px' }} />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => {
                    const product = getProductById(products, item.product);
                    const packages = getActiveProductPackages(product);
                    const baseQuantity = getSaleItemBaseQuantity(product, item);
                    const unitLabel = product?.unit_display || product?.unit || 'РµРґ.';
                    const productStock = getProductStock(product);

                    return (
                      <tr key={item.id}>
                        <td data-label="РўРѕРІР°СЂ">
                          <div className={styles.itemRowHeader}>
                            <span className={styles.itemRowIndex}>РўРѕРІР°СЂ #{index + 1}</span>
                          </div>
                          <Select
                            placeholder="Р’С‹Р±РµСЂРёС‚Рµ С‚РѕРІР°СЂ"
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
                            disabled={isSubmitting}
                            style={{ width: '100%' }}
                            showSearch
                            onSearch={setProductSearch}
                            optionFilterProp="label"
                            filterOption={filterProductOption}
                            options={products.map(buildProductOption)}
                          />
                          {product && (
                            <div className={styles.itemMetaStack}>
                              <div
                                className={`${styles.stockQuantity} ${isLowStock(productStock) ? styles.lowStockMeta : ''}`}
                              >
                                РќР° СЃРєР»Р°РґРµ
                                {selectedWarehouseName ? ` ${selectedWarehouseName}` : ''}:{' '}
                                {productStock === null
                                  ? 'вЂ”'
                                  : `${productStock.toLocaleString('ru-RU')} ${unitLabel}`}
                              </div>
                            </div>
                          )}
                        </td>
                        <td data-label="Р РµР¶РёРј">
                          <div className={styles.itemCellStack}>
                            <Select
                              value={item.mode}
                              onChange={(value) => {
                                if (value === PACKAGE_SALE_MODE && packages.length === 0) {
                                  message.warning('РЈ СЌС‚РѕРіРѕ С‚РѕРІР°СЂР° РїРѕРєР° РЅРµС‚ Р°РєС‚РёРІРЅС‹С… СѓРїР°РєРѕРІРѕРє');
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
                              disabled={isSubmitting || !product}
                              options={[
                                {
                                  value: PACKAGE_SALE_MODE,
                                  label: 'РЈРїР°РєРѕРІРєРѕР№',
                                  disabled: packages.length === 0,
                                },
                                { value: UNIT_SALE_MODE, label: 'РџРѕС€С‚СѓС‡РЅРѕ' },
                              ]}
                            />

                            {item.mode === PACKAGE_SALE_MODE && (
                              <Select
                                placeholder="Р’С‹Р±РµСЂРёС‚Рµ СѓРїР°РєРѕРІРєСѓ"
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
                                disabled={isSubmitting || !product}
                                options={packages.map((pkg) => ({
                                  value: pkg.id,
                                  label: `${pkg.name} (${pkg.units_count} ${unitLabel})`,
                                }))}
                              />
                            )}
                          </div>
                        </td>
                        <td data-label="РљРѕР»РёС‡РµСЃС‚РІРѕ">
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
                              disabled={isSubmitting}
                            />
                            <div className={styles.itemQuantityHint}>
                              РЎРѕ СЃРєР»Р°РґР°
                              {selectedWarehouseName ? ` ${selectedWarehouseName}` : ''} СЃРїРёС€РµС‚СЃСЏ:{' '}
                              {baseQuantity.toLocaleString('ru-RU')} {unitLabel}
                            </div>
                          </div>
                        </td>
                        <td data-label="Р¦РµРЅР°">
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.price}
                            onChange={(event) => {
                              handleItemChange(item.id, 'price', event.target.value);
                              handleItemChange(item.id, 'manualPrice', true);
                            }}
                            disabled={isSubmitting}
                          />
                        </td>
                        <td data-label="РЎСѓРјРјР°" className={styles.itemTotal}>
                          {calculateItemTotal(item).toLocaleString('ru-RU')} KGS
                        </td>
                        <td data-label="Р”РµР№СЃС‚РІРёРµ">
                          {items.length > 1 && (
                            <Button
                              htmlType="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeItem(item.id)}
                              disabled={isSubmitting}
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
              <Button htmlType="button" variant="outline" onClick={addItem} disabled={isSubmitting}>
                <Plus size={16} />
                Р”РѕР±Р°РІРёС‚СЊ С‚РѕРІР°СЂ РµС‰Рµ
              </Button>
            </div>

            <div className={styles.totalSection}>
              <span className={styles.totalLabel}>РС‚РѕРіРѕ:</span>
              <span className={styles.totalValue}>{calculateTotal().toLocaleString('ru-RU')} KGS</span>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>РџСЂРёРјРµС‡Р°РЅРёРµ</h3>
            <textarea
              name="note"
              placeholder="Р”РѕРїРѕР»РЅРёС‚РµР»СЊРЅР°СЏ РёРЅС„РѕСЂРјР°С†РёСЏ"
              value={formData.note}
              onChange={(event) => handleChange('note', event.target.value)}
              className={styles.textarea}
              rows={3}
              disabled={isSubmitting}
            />
          </div>

          <div className={styles.actions}>
            <Button type="primary" htmlType="submit" loading={isSubmitting}>
              {isAgent ? 'РћС‚РїСЂР°РІРёС‚СЊ Р·Р°СЏРІРєСѓ Р°РґРјРёРЅСѓ' : 'РЎРѕС…СЂР°РЅРёС‚СЊ РєР°Рє С‡РµСЂРЅРѕРІРёРє'}
            </Button>
            {!isAgent && (
              <Button type="primary" htmlType="submit" value="confirm" loading={isSubmitting}>
                РЎРѕР·РґР°С‚СЊ Рё СЃРїРёСЃР°С‚СЊ С‚РѕРІР°СЂ
              </Button>
            )}
            <Button htmlType="button" variant="outline" onClick={() => navigate('/sales')} disabled={isSubmitting}>
              РћС‚РјРµРЅР°
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default SaleCreatePage;
