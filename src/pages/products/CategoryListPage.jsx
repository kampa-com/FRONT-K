import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Empty, Popconfirm, Select, Spin, message } from 'antd';
import { ArrowLeft, FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, Card, CardContent, Input } from '@/components/ui';
import {
  useCreateCategoryMutation,
  useDeleteCategoryMutation,
  useGetCategoriesQuery,
  useUpdateCategoryMutation,
} from '@/api/productApi';
import { getRows } from '@/utils/apiList';
import styles from './CategoryListPage.module.scss';

const EMPTY_FORM = { name: '', parent: null };

const CategoryListPage = () => {
  const navigate = useNavigate();

  const [showForm, setShowForm] = useState(false);
  // id категории, которую правим; null — создаём новую
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const { data, isLoading, isError } = useGetCategoriesQuery({ page_size: 200 });
  const [createCategory, { isLoading: isCreating }] = useCreateCategoryMutation();
  const [updateCategory, { isLoading: isUpdating }] = useUpdateCategoryMutation();
  const [deleteCategory] = useDeleteCategoryMutation();

  const categories = getRows(data);
  const isSaving = isCreating || isUpdating;

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const startCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const startEdit = (category) => {
    setEditingId(category.id);
    setForm({ name: category.name, parent: category.parent ?? null });
    setShowForm(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const name = form.name.trim();
    if (!name) {
      message.warning('Введите название категории');
      return;
    }

    try {
      if (editingId) {
        await updateCategory({ id: editingId, name, parent: form.parent }).unwrap();
        message.success('Категория обновлена');
      } else {
        await createCategory({ name, parent: form.parent }).unwrap();
        message.success(`Категория «${name}» добавлена`);
      }
      closeForm();
    } catch (error) {
      const detail =
        error?.data?.name?.[0] || error?.data?.detail || 'Не удалось сохранить категорию';
      message.error(detail);
    }
  };

  const handleDelete = async (category) => {
    try {
      await deleteCategory(category.id).unwrap();
      message.success(`Категория «${category.name}» удалена`);
    } catch (error) {
      message.error(error?.data?.detail || 'Не удалось удалить категорию');
    }
  };

  // Родителем не может быть сама категория — иначе получится ссылка на себя.
  const parentOptions = categories
    .filter((category) => category.id !== editingId && !category.parent)
    .map((category) => ({ value: category.id, label: category.name }));

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Button variant="ghost" onClick={() => navigate('/products')}>
          <ArrowLeft size={20} />
          Назад к товарам
        </Button>
      </div>

      <div className={styles.titleSection}>
        <FolderTree className={styles.icon} />
        <h1 className={styles.title}>Категории товаров</h1>
      </div>

      <Card>
        <CardContent>
          <div className={styles.addSection}>
            {!showForm ? (
              <Button onClick={startCreate}>
                <Plus size={20} />
                Добавить категорию
              </Button>
            ) : (
              <form onSubmit={handleSubmit} className={styles.addForm}>
                <Input
                  placeholder="Название категории"
                  value={form.name}
                  onChange={(event) => setForm((f) => ({ ...f, name: event.target.value }))}
                  autoFocus
                />
                <Select
                  className={styles.parentSelect}
                  placeholder="Родительская категория (необязательно)"
                  value={form.parent}
                  onChange={(value) => setForm((f) => ({ ...f, parent: value ?? null }))}
                  options={parentOptions}
                  allowClear
                />
                <div className={styles.addFormActions}>
                  <Button type="submit" loading={isSaving}>
                    {editingId ? 'Сохранить' : 'Добавить'}
                  </Button>
                  <Button type="button" variant="outline" onClick={closeForm} disabled={isSaving}>
                    Отмена
                  </Button>
                </div>
              </form>
            )}
          </div>

          {isLoading ? (
            <div className={styles.stateBox}>
              <Spin />
            </div>
          ) : isError ? (
            <div className={styles.stateBox}>
              <Empty description="Не удалось загрузить категории" />
            </div>
          ) : categories.length === 0 ? (
            <div className={styles.stateBox}>
              <Empty description="Категорий пока нет — добавьте первую" />
            </div>
          ) : (
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Название</th>
                    <th>Родительская категория</th>
                    <th>Товаров</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((category) => (
                    <tr key={category.id}>
                      <td>
                        <span className={category.parent ? styles.subcategory : ''}>
                          {category.name}
                        </span>
                      </td>
                      <td>{category.parent_name || '—'}</td>
                      <td>{category.products_count ?? 0}</td>
                      <td>
                        <div className={styles.actions}>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => startEdit(category)}
                            aria-label={`Изменить: ${category.name}`}
                          >
                            <Pencil size={18} />
                          </Button>
                          <Popconfirm
                            title="Удалить категорию?"
                            description="Товары останутся, но потеряют категорию."
                            okText="Удалить"
                            cancelText="Отмена"
                            onConfirm={() => handleDelete(category)}
                          >
                            <Button
                              variant="ghost"
                              size="icon"
                              danger
                              aria-label={`Удалить: ${category.name}`}
                            >
                              <Trash2 size={18} />
                            </Button>
                          </Popconfirm>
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

export default CategoryListPage;
