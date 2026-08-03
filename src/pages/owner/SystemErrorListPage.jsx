import { useState } from 'react';
import { Drawer, Empty, Form, Modal, Select, Spin, Table, Tag, Tooltip, message } from 'antd';
import { AlertTriangle, CheckCircle, Eye, RefreshCw } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import {
  useGetSystemErrorsQuery,
  useGetSystemErrorStatsQuery,
  useResolveSystemErrorMutation,
} from '@/api/systemErrorApi';
import { getRows } from '@/utils/apiList';
import styles from './SystemErrorListPage.module.scss';

const formatDate = (value) =>
  value ? new Date(value).toLocaleString('ru-RU') : '—';

const levelTagMap = {
  warning: { color: 'gold', label: 'WARNING' },
  error: { color: 'red', label: 'ERROR' },
  critical: { color: 'purple', label: 'CRITICAL' },
};

const SystemErrorListPage = () => {
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState(undefined);
  const [statusFilter, setStatusFilter] = useState(undefined);
  const [selectedError, setSelectedError] = useState(null);
  const [resolvingError, setResolvingError] = useState(null);
  const [form] = Form.useForm();

  const queryParams = {};
  if (search) queryParams.search = search;
  if (levelFilter) queryParams.level = levelFilter;
  if (statusFilter !== undefined) queryParams.is_resolved = statusFilter;

  const { data: statsData, refetch: refetchStats } = useGetSystemErrorStatsQuery();
  const { data: errorsData, isLoading, isError, refetch: refetchErrors } =
    useGetSystemErrorsQuery(queryParams);

  const [resolveError, { isLoading: isResolving }] = useResolveSystemErrorMutation();

  const errorsList = getRows(errorsData);

  const handleRefresh = () => {
    refetchStats();
    refetchErrors();
  };

  const handleResolveSubmit = async (values) => {
    if (!resolvingError) return;
    try {
      await resolveError({
        id: resolvingError.id,
        resolution_note: values.resolution_note,
      }).unwrap();
      message.success(`Ошибка #${resolvingError.id} помечена как решённая`);
      setResolvingError(null);
      if (selectedError?.id === resolvingError.id) {
        setSelectedError(null);
      }
      form.resetFields();
    } catch (err) {
      message.error(err?.data?.detail || 'Не удалось сохранить статус разрешения');
    }
  };

  const columns = [
    {
      title: 'Уровень',
      dataIndex: 'level',
      key: 'level',
      width: 110,
      render: (level) => {
        const meta = levelTagMap[level] || { color: 'default', label: level };
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Компания',
      dataIndex: 'company_name',
      key: 'company_name',
      render: (name, item) => (
        <div>
          <div style={{ fontWeight: 600 }}>{name || '—'}</div>
          {item.user_email && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{item.user_email}</div>}
        </div>
      ),
    },
    {
      title: 'Эндпоинт',
      key: 'endpoint',
      render: (_, item) => (
        <div>
          <span className={styles.methodBadge}>{item.method}</span>
          <span style={{ fontFamily: 'monospace', fontSize: 13 }}>{item.endpoint}</span>
        </div>
      ),
    },
    {
      title: 'Сообщение ошибки',
      dataIndex: 'message',
      key: 'message',
      ellipsis: true,
      render: (msg) => (
        <Tooltip title={msg}>
          <span style={{ color: 'var(--danger)', fontFamily: 'monospace', fontSize: 13 }}>{msg}</span>
        </Tooltip>
      ),
    },
    {
      title: 'Дата',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 160,
      render: formatDate,
    },
    {
      title: 'Статус',
      dataIndex: 'is_resolved',
      key: 'is_resolved',
      width: 120,
      render: (isResolved) =>
        isResolved ? (
          <Tag color="green">Решено</Tag>
        ) : (
          <Tag color="volcano">Активно</Tag>
        ),
    },
    {
      title: '',
      key: 'actions',
      width: 140,
      render: (_, item) => (
        <div style={{ display: 'flex', gap: 8 }}>
          <Button
            variant="secondary"
            size="sm"
            icon={<Eye size={14} />}
            onClick={() => setSelectedError(item)}
          >
            Детали
          </Button>
          {!item.is_resolved && (
            <Button
              variant="outline"
              size="sm"
              icon={<CheckCircle size={14} />}
              onClick={() => {
                setResolvingError(item);
                form.resetFields();
              }}
            >
              Решено
            </Button>
          )}
        </div>
      ),
    },
  ];

  if (isError) {
    return (
      <Card>
        <Empty description="Не удалось загрузить журнал системных ошибок" />
      </Card>
    );
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.titleSection}>
          <AlertTriangle size={24} className={styles.icon} />
          <h1 className={styles.title}>Мониторинг ошибок системы</h1>
        </div>

        <Button
          variant="secondary"
          icon={<RefreshCw size={16} />}
          onClick={handleRefresh}
        >
          Обновить
        </Button>
      </header>

      <div className={styles.stats}>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Всего ошибок</span>
          <strong className={styles.statValue}>{statsData?.total_errors ?? '—'}</strong>
        </Card>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Неразрешённых</span>
          <strong className={`${styles.statValue} ${styles.warningValue}`}>
            {statsData?.unresolved_errors ?? '—'}
          </strong>
        </Card>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Критическких (Unresolved)</span>
          <strong className={`${styles.statValue} ${styles.criticalValue}`}>
            {statsData?.critical_unresolved ?? '—'}
          </strong>
        </Card>
      </div>

      <Card>
        <div className={styles.filters}>
          <Input
            placeholder="Поиск по URL, сообщению ошибки или email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={styles.search}
          />
          <Select
            placeholder="Уровень ошибки"
            allowClear
            value={levelFilter}
            onChange={(val) => setLevelFilter(val)}
            className={styles.filterSelect}
            options={[
              { label: 'Warning', value: 'warning' },
              { label: 'Error', value: 'error' },
              { label: 'Critical', value: 'critical' },
            ]}
          />
          <Select
            placeholder="Статус ошибки"
            allowClear
            value={statusFilter}
            onChange={(val) => setStatusFilter(val)}
            className={styles.filterSelect}
            options={[
              { label: 'Только активные (Unresolved)', value: false },
              { label: 'Только решённые (Resolved)', value: true },
            ]}
          />
        </div>

        {isLoading ? (
          <div className={styles.loader}>
            <Spin />
          </div>
        ) : (
          <Table
            rowKey="id"
            columns={columns}
            dataSource={errorsList}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: <Empty description="Ошибок с такими параметрами не найдено" /> }}
          />
        )}
      </Card>

      {/* Drawer подробной информации об ошибке */}
      <Drawer
        title={`Детали ошибки #${selectedError?.id || ''}`}
        width={640}
        open={!!selectedError}
        onClose={() => setSelectedError(null)}
      >
        {selectedError && (
          <div>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Уровень & Статус</span>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Tag color={levelTagMap[selectedError.level]?.color}>
                  {levelTagMap[selectedError.level]?.label || selectedError.level}
                </Tag>
                {selectedError.is_resolved ? (
                  <Tag color="green">Решено</Tag>
                ) : (
                  <Tag color="volcano">Не решено</Tag>
                )}
              </div>
            </div>

            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Компания</span>
              <div className={styles.detailValue}>
                {selectedError.company_name || '—'} (ID: {selectedError.company})
              </div>
            </div>

            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Пользователь</span>
              <div className={styles.detailValue}>
                {selectedError.user_full_name || '—'} ({selectedError.user_email || '—'})
              </div>
            </div>

            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Запрос</span>
              <div className={styles.detailValue}>
                <span className={styles.methodBadge}>{selectedError.method}</span>
                <span style={{ fontFamily: 'monospace' }}>{selectedError.endpoint}</span>
              </div>
            </div>

            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Время ошибки</span>
              <div className={styles.detailValue}>{formatDate(selectedError.created_at)}</div>
            </div>

            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>IP и User-Agent</span>
              <div className={styles.detailValue} style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                IP: {selectedError.ip_address || '—'}
                <br />
                User-Agent: {selectedError.user_agent || '—'}
              </div>
            </div>

            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Текст ошибки (Message)</span>
              <div style={{ color: 'var(--danger)', fontWeight: 600, fontFamily: 'monospace' }}>
                {selectedError.message}
              </div>
            </div>

            {selectedError.request_payload && (
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Request Payload</span>
                <div className={styles.codeBlock}>{selectedError.request_payload}</div>
              </div>
            )}

            {selectedError.traceback && (
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Traceback</span>
                <div className={styles.codeBlock}>{selectedError.traceback}</div>
              </div>
            )}

            {selectedError.is_resolved ? (
              <div
                className={styles.detailRow}
                style={{
                  background: 'var(--success-bg)',
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--success-border)',
                }}
              >
                <span className={styles.detailLabel} style={{ color: 'var(--success)' }}>
                  Информация о решении
                </span>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  <strong>Решено пользователем:</strong> {selectedError.resolved_by_email || '—'}
                  <br />
                  <strong>Дата решения:</strong> {formatDate(selectedError.resolved_at)}
                  <br />
                  <strong>Заметка:</strong> {selectedError.resolution_note || 'Без заметки'}
                </div>
              </div>
            ) : (
              <div style={{ marginTop: 24 }}>
                <Button
                  variant="primary"
                  icon={<CheckCircle size={16} />}
                  onClick={() => {
                    setResolvingError(selectedError);
                    form.resetFields();
                  }}
                >
                  Пометить как решено
                </Button>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Modal подтверждения/ввода решения ошибки */}
      <Modal
        title={`Решение ошибки #${resolvingError?.id || ''}`}
        open={!!resolvingError}
        onCancel={() => setResolvingError(null)}
        onOk={() => form.submit()}
        okText="Сохранить"
        cancelText="Отмена"
        confirmLoading={isResolving}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={handleResolveSubmit}>
          <Form.Item
            name="resolution_note"
            label="Заметка к решению"
            rules={[{ required: true, message: 'Укажите, что было сделано для исправления' }]}
          >
            <Input.TextArea
              rows={3}
              placeholder="Например: Исправлена обработка обязательных полей во фронтенд-форме."
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default SystemErrorListPage;
