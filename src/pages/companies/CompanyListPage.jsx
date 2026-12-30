import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pagination, message, Spin } from 'antd';
import { Building2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { useDeleteCompanyMutation, useGetCompaniesQuery } from '@/api/companyApi';
import { getRows, getTotal } from '@/utils/apiList';
import styles from './CompanyListPage.module.scss';

const CompanyListPage = () => {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const { data, isLoading, error } = useGetCompaniesQuery({
    page,
    page_size: pageSize,
  });
  const [deleteCompany] = useDeleteCompanyMutation();

  const companies = getRows(data);
  const totalCompanies = getTotal(data);

  const handleDelete = async (id) => {
    if (!window.confirm('Вы уверены, что хотите удалить эту компанию?')) {
      return;
    }

    try {
      await deleteCompany(id).unwrap();
      message.success('Компания успешно удалена');
    } catch (deleteError) {
      console.error('Delete company error:', deleteError);
      message.error('Ошибка при удалении компании');
    }
  };

  useEffect(() => {
    if (error) {
      message.error('Ошибка загрузки компаний');
    }
  }, [error]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <Building2 className={styles.icon} />
          <h1 className={styles.title}>Компании</h1>
        </div>
        <Button onClick={() => navigate('/companies/create')}>
          <Plus size={20} />
          Добавить компанию
        </Button>
      </div>

      <Card>
        {isLoading ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
            <Spin size="large" />
          </div>
        ) : (
          <>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Название</th>
                    <th>ИНН</th>
                    <th>Адрес</th>
                    <th>Телефон</th>
                    <th>Участников</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {companies.length === 0 ? (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', padding: 'var(--space-state)' }}>
                        Компании не найдены
                      </td>
                    </tr>
                  ) : (
                    companies.map((company) => (
                      <tr key={company.id}>
                        <td>{company.name}</td>
                        <td>{company.inn || '-'}</td>
                        <td>{company.address || '-'}</td>
                        <td>{company.phone || '-'}</td>
                        <td>{company.members_count || 0}</td>
                        <td>
                          <div className={styles.actions}>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => navigate(`/companies/edit/${company.id}`)}
                            >
                              <Pencil size={18} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(company.id)}
                            >
                              <Trash2 size={18} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-md)' }}>
              <Pagination
                current={page}
                pageSize={pageSize}
                total={totalCompanies}
                showSizeChanger
                onChange={(nextPage, nextPageSize) => {
                  setPage(nextPage);
                  setPageSize(nextPageSize);
                }}
              />
            </div>
          </>
        )}
      </Card>
    </div>
  );
};

export default CompanyListPage;
