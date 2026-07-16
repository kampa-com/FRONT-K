import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Space, Table, Tag, message } from 'antd';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useDeleteUserMutation, useGetUsersQuery } from '@/api/userApi';
import { getRows, getTotal } from '@/utils/apiList';
import { PRICE_TYPE_LABELS } from '@/utils/pricing';
import styles from '@pages/users/UserListPage.module.scss';

const ROLE_LABELS = {
  super_admin: '\u0421\u0443\u043f\u0435\u0440-\u0430\u0434\u043c\u0438\u043d\u0438\u0441\u0442\u0440\u0430\u0442\u043e\u0440',
  company_admin: '\u0410\u0434\u043c\u0438\u043d\u0438\u0441\u0442\u0440\u0430\u0442\u043e\u0440 \u043a\u043e\u043c\u043f\u0430\u043d\u0438\u0438',
  manager: '\u041c\u0435\u043d\u0435\u0434\u0436\u0435\u0440',
  accountant: '\u0411\u0443\u0445\u0433\u0430\u043b\u0442\u0435\u0440',
  employee: '\u0421\u043e\u0442\u0440\u0443\u0434\u043d\u0438\u043a',
  driver: '\u0412\u043e\u0434\u0438\u0442\u0435\u043b\u044c',
  warehouse_worker: '\u041a\u043b\u0430\u0434\u043e\u0432\u0449\u0438\u043a',
  warehouse_keeper: '\u041a\u043b\u0430\u0434\u043e\u0432\u0449\u0438\u043a',
  agent: '\u0410\u0433\u0435\u043d\u0442',
  cashier: '\u041a\u0430\u0441\u0441\u0438\u0440',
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
    if (!window.confirm('\u0412\u044b \u0443\u0432\u0435\u0440\u0435\u043d\u044b, \u0447\u0442\u043e \u0445\u043e\u0442\u0438\u0442\u0435 \u0443\u0434\u0430\u043b\u0438\u0442\u044c \u044d\u0442\u043e\u0433\u043e \u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u044f?')) {
      return;
    }

    try {
      await deleteUser(id).unwrap();
      message.success('\u041f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u044c \u0443\u0441\u043f\u0435\u0448\u043d\u043e \u0443\u0434\u0430\u043b\u0435\u043d');
    } catch (deleteError) {
      console.error('Delete user error:', deleteError);
      message.error('\u041e\u0448\u0438\u0431\u043a\u0430 \u043f\u0440\u0438 \u0443\u0434\u0430\u043b\u0435\u043d\u0438\u0438 \u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u044f');
    }
  };

  const columns = [
    {
      title: '\u0418\u043c\u044f',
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
      title: '\u0420\u043e\u043b\u044c',
      dataIndex: 'role',
      key: 'role',
      render: (role) => <Tag color={getRoleTagColor(role)}>{ROLE_LABELS[role] || role}</Tag>,
    },
    {
      title: '\u0422\u0438\u043f \u0446\u0435\u043d\u044b \u0430\u0433\u0435\u043d\u0442\u0430',
      key: 'agent_price_type',
      render: (_, record) =>
        record.role === 'agent'
          ? record.agent_price_type_display || PRICE_TYPE_LABELS[record.agent_price_type || 'standard'] || '-'
          : '\u2014',
    },
    {
      title: '\u0422\u0435\u043b\u0435\u0444\u043e\u043d',
      key: 'phone',
      render: (_, record) => getUserPhone(record),
    },
    {
      title: '\u0421\u0442\u0430\u0442\u0443\u0441',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (isActive) => (
        <Tag color={isActive ? 'green' : 'red'}>{isActive ? '\u0410\u043a\u0442\u0438\u0432\u0435\u043d' : '\u041d\u0435\u0430\u043a\u0442\u0438\u0432\u0435\u043d'}</Tag>
      ),
    },
    {
      title: '\u0414\u0435\u0439\u0441\u0442\u0432\u0438\u044f',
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

  if (error) {
    message.error('\u041e\u0448\u0438\u0431\u043a\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043a\u0438 \u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u0435\u0439');
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Users className={styles.icon} />
          <h1 className={styles.title}>{'\u041f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u0438'}</h1>
        </div>
        <Button type="primary" onClick={() => navigate('/users/create')}>
          <Plus size={20} />
          {'\u0414\u043e\u0431\u0430\u0432\u0438\u0442\u044c \u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u044f'}
        </Button>
      </div>

      <div className={styles.filters}>
        <Input.Search
          placeholder={'\u041f\u043e\u0438\u0441\u043a \u043f\u043e \u0438\u043c\u0435\u043d\u0438 \u0438\u043b\u0438 email'}
          onChange={(event) => {
            setPage(1);
            setSearchText(event.target.value);
          }}
          onSearch={(value) => {
            setPage(1);
            setSearchText(value);
          }}
          className={styles.search}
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
          showTotal: (total) => `\u0412\u0441\u0435\u0433\u043e ${total} \u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u0435\u0439`,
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
