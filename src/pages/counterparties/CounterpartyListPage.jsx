import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, CardContent } from '@/components/ui';
import { Users, Plus, Pencil, Trash2, Search } from 'lucide-react';
import { Spin, message } from 'antd';
import {
  useDeleteCustomerMutation,
  useGetCustomersQuery,
} from '@/api/customerApi';
import {
  useDeleteSupplierMutation,
  useGetSuppliersQuery,
} from '@/api/supplierApi';
import { PRICE_TYPE_LABELS } from '@/utils/pricing';
import styles from './CounterpartyListPage.module.scss';

const toList = (data) => (Array.isArray(data) ? data : data?.results || []);

const CounterpartyListPage = ({ partyType = 'all' }) => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const showCustomers = partyType === 'all' || partyType === 'customer';
  const showSuppliers = partyType === 'all' || partyType === 'supplier';
  const basePath =
    partyType === 'customer' ? '/customers' : partyType === 'supplier' ? '/suppliers' : '/counterparties';
  const title =
    partyType === 'customer' ? 'Клиенты' : partyType === 'supplier' ? 'Поставщики' : 'Клиенты и поставщики';
  const emptyText =
    partyType === 'customer'
      ? 'Список клиентов пуст'
      : partyType === 'supplier'
      ? 'Список поставщиков пуст'
      : 'Список клиентов и поставщиков пуст';
  const { data: customersData, isLoading: isLoadingCustomers, error: customersError } = useGetCustomersQuery(undefined, {
    skip: !showCustomers,
  });
  const { data: suppliersData, isLoading: isLoadingSuppliers, error: suppliersError } = useGetSuppliersQuery(undefined, {
    skip: !showSuppliers,
  });
  const [deleteCustomer] = useDeleteCustomerMutation();
  const [deleteSupplier] = useDeleteSupplierMutation();

  const parties = [
    ...(showCustomers ? toList(customersData).map((item) => ({ ...item, partyType: 'customer' })) : []),
    ...(showSuppliers ? toList(suppliersData).map((item) => ({ ...item, partyType: 'supplier' })) : []),
  ];

  const filteredParties = parties.filter((party) => {
    const query = searchTerm.toLowerCase();
    return (
      party.name?.toLowerCase().includes(query) ||
      party.legal_name?.toLowerCase().includes(query) ||
      party.inn?.toLowerCase().includes(query)
    );
  });

  useEffect(() => {
    if (customersError || suppliersError) {
      message.error('Ошибка при загрузке клиентов и поставщиков');
    }
  }, [customersError, suppliersError]);

  const handleDelete = async (party) => {
    try {
      if (party.partyType === 'customer') {
        await deleteCustomer(party.id).unwrap();
        message.success('Клиент удален');
      } else {
        await deleteSupplier(party.id).unwrap();
        message.success('Поставщик удален');
      }
    } catch (error) {
      console.error('Delete party error:', error);
      message.error('Ошибка при удалении');
    }
  };

  const getTypeLabel = (type) => (type === 'customer' ? 'Клиент' : 'Поставщик');
  const getTypeClass = (type) => (type === 'customer' ? styles.typeClient : styles.typeSupplier);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Users className={styles.icon} />
          <h1 className={styles.title}>{title}</h1>
        </div>
        <Button onClick={() => navigate(`${basePath}/create`)}>
          <Plus size={20} />
          Добавить
        </Button>
      </div>

      <Card>
        <CardContent>
          <div className={styles.filters}>
            <div className={styles.searchWrapper}>
              <Search className={styles.searchIcon} size={18} />
              <input
                type="text"
                placeholder="Поиск по названию или ИНН..."
                className={styles.searchInput}
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>
          </div>

          {isLoadingCustomers || isLoadingSuppliers ? (
            <div style={{ textAlign: 'center', padding: '50px' }}>
              <Spin size="large" />
            </div>
          ) : filteredParties.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '50px', color: '#999' }}>
              {searchTerm ? 'Ничего не найдено' : emptyText}
            </div>
          ) : (
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Название</th>
                    <th>Тип</th>
                    <th>ИНН</th>
                    <th>Телефон</th>
                    <th>Email</th>
                    {showCustomers && <th>Агент</th>}
                    {showCustomers && <th>Тип цены</th>}
                    <th>Баланс</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredParties.map((party) => (
                    <tr key={`${party.partyType}-${party.id}`}>
                      <td className={styles.name}>{party.name}</td>
                      <td>
                        <span className={`${styles.typeBadge} ${getTypeClass(party.partyType)}`}>
                          {getTypeLabel(party.partyType)}
                        </span>
                      </td>
                      <td className={styles.inn}>{party.inn || '-'}</td>
                      <td>{party.phone || '-'}</td>
                      <td>{party.email || '-'}</td>
                      {showCustomers && <td>{party.partyType === 'customer' ? party.agent_name || '-' : '-'}</td>}
                      {showCustomers && (
                        <td>
                          {party.partyType === 'customer'
                            ? PRICE_TYPE_LABELS[party.price_type || 'standard']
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
                          {Number(party.balance || 0).toLocaleString('ru-RU')} ₽
                        </span>
                      </td>
                      <td>
                        <div className={styles.actions}>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => navigate(`${basePath}/edit/${party.id}`)}
                          >
                            <Pencil size={18} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(party)}
                          >
                            <Trash2 size={18} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default CounterpartyListPage;
