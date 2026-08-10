import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Space, Table, Tag, message } from 'antd';
import { Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { useDeleteUserMutation, useGetUsersQuery } from '@/api/userApi';
import { getRows, getTotal } from '@/utils/apiList';
import { PRICE_TYPE_LABELS } from '@/utils/pricing';
import styles from '@pages/users/UserListPage.module.scss';

const ROLE_LABELS = {
  super_admin: 'Супер-администратор',
  company_admin: 'Администратор компании',
  manager: 'Менеджер',
  accountant: 'Бухгалтер',
  employee: 'Сотрудник',
  driver: 'Водитель',
  warehouse_worker: 'Кладовщик',
  warehouse_keeper: 'Кладовщик',
  agent: 'Агент',
  cashier: 'Кассир',
};

const getRoleTagColor = (role) => {
  switch (role) {
    case 'super_admin':
      return 'red';
    case 'company_admin':
      return 'blue';
    case 'manager':
      return 'green';
    case 'accountant':
      return 'purple';
    case 'driver':
      return 'cyan';
    case 'warehouse_worker':
    case 'warehouse_keeper':
      return 'gold';
    case 'agent':
      return 'orange';
    case 'cashier':
      return 'magenta';
    case 'employee':
    default:
      return 'default';
  }
};

const getUserFullName = (record) =>
  record.full_name ||
  `${record.first_name || ''} ${record.last_name || ''}`.trim() ||
  record.name ||
  '-';

const getUserPhone = (record) =>
  record.phone ||
  record.phone_number ||
  record.phoneNumber ||
  record.contact_phone ||
  record.profile?.phone ||
  record.profile?.phone_number ||
  '-';

const UserListPage = () => {
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const { data, isLoading, error } = useGetUsersQuery({
    page,
    page_size: pageSize,
    search: searchText,
  });
  const [deleteUser] = useDeleteUserMutation();

  const users = getRows(data);
  const totalUsers = getTotal(data);

  const handleDelete = async (id) => {
    if (!window.confirm('Вы уверены, что хотите удалить этого пользователя?')) {
      return;
    }

    try {
      await deleteUser(id).unwrap();
      message.success('Пользователь успешно удален');
    } catch (deleteError) {
      console.error('Delete user error:', deleteError);
      message.error('Ошибка при удалении пользователя');
    }
  };

  const columns = [
    {
      title: 'Имя',
      key: 'full_name',
      render: (_, record) => getUserFullName(record),
      sorter: (a, b) => getUserFullName(a).localeCompare(getUserFullName(b)),
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: 'Роль',
      dataIndex: 'role',
      key: 'role',
      render: (role) => <Tag color={getRoleTagColor(role)}>{ROLE_LABELS[role] || role}</Tag>,
    },
    {
      title: 'Тип цены агента',
      key: 'agent_price_type',
      render: (_, record) =>
        record.role === 'agent'
          ? record.agent_price_type_display || PRICE_TYPE_LABELS[record.agent_price_type || 'standard'] || '-'
          : '\u2014',
    },
    {
      title: 'Телефон',
      key: 'phone',
      render: (_, record) => getUserPhone(record),
    },
    {
      title: 'Статус',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (isActive) => (
        <Tag color={isActive ? 'green' : 'red'}>{isActive ? 'Активен' : 'Неактивен'}</Tag>
      ),
    },
    {
      title: 'Действия',
      key: 'actions',
      render: (_, record) => (
        <Space size="middle">
          <Button
            type="text"
            icon={<Pencil size={18} />}
            onClick={() => navigate(`/users/edit/${record.id}`)}
          />
          <Button
            type="text"
            danger
            icon={<Trash2 size={18} />}
            onClick={() => handleDelete(record.id)}
          />
        </Space>
      ),
    },
  ];

  useEffect(() => {
    if (error) {
      message.error('Ошибка загрузки пользователей');
    }
  }, [error]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Users className={styles.icon} />
          <h1 className={styles.title}>{'Пользователи'}</h1>
        </div>
        <Button type="primary" onClick={() => navigate('/users/create')}>
          <Plus size={20} />
          {'Добавить пользователя'}
        </Button>
      </div>

      <div className={styles.filters}>
        {/* Обычный Input с иконкой вместо Input.Search: antd строит Search
            на устаревшем addonAfter и пишет предупреждение в консоль. */}
        <Input
          placeholder="Поиск по имени или email"
          value={searchText}
          onChange={(event) => {
            setPage(1);
            setSearchText(event.target.value);
          }}
          className={styles.search}
          suffix={<Search size={16} />}
          allowClear
        />
      </div>

      <Table
        columns={columns}
        dataSource={users}
        rowKey="id"
        loading={isLoading}
        scroll={{ x: 1080 }}
        pagination={{
          current: page,
          pageSize,
          total: totalUsers,
          showSizeChanger: true,
          showTotal: (total) => `Всего ${total} пользователей`,
          onChange: (nextPage, nextPageSize) => {
            setPage(nextPage);
            setPageSize(nextPageSize);
          },
        }}
      />
    </div>
  );
};

export default UserListPage;
