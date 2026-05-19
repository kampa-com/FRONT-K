import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, CardContent, Input } from '@/components/ui';
import { FolderTree, ArrowLeft, Plus, Pencil, Trash2 } from 'lucide-react';
import styles from './CategoryListPage.module.scss';

const CategoryListPage = () => {
  const navigate = useNavigate();
  const [categories] = useState([
    { id: 1, name: 'Электроника', parentId: null, productsCount: 15 },
    { id: 2, name: 'Ноутбуки', parentId: 1, productsCount: 8 },
    { id: 3, name: 'Периферия', parentId: 1, productsCount: 7 },
    { id: 4, name: 'Мебель', parentId: null, productsCount: 23 },
    { id: 5, name: 'Канцелярия', parentId: null, productsCount: 45 },
  ]);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newCategory, setNewCategory] = useState('');

  const handleAddCategory = (e) => {
    e.preventDefault();
    console.log('New category:', newCategory);
    setNewCategory('');
    setShowAddForm(false);
  };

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
            {!showAddForm ? (
              <Button onClick={() => setShowAddForm(true)}>
                <Plus size={20} />
                Добавить категорию
              </Button>
            ) : (
              <form onSubmit={handleAddCategory} className={styles.addForm}>
                <Input
                  placeholder="Название категории"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  autoFocus
                  required
                />
                <div className={styles.addFormActions}>
                  <Button type="submit">Добавить</Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowAddForm(false);
                      setNewCategory('');
                    }}
                  >
                    Отмена
                  </Button>
                </div>
              </form>
            )}
          </div>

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
                {categories.map((category) => {
                  const parent = categories.find((c) => c.id === category.parentId);
                  return (
                    <tr key={category.id}>
                      <td>
                        <span className={category.parentId ? styles.subcategory : ''}>
                          {category.name}
                        </span>
                      </td>
                      <td>{parent ? parent.name : '—'}</td>
                      <td>{category.productsCount}</td>
                      <td>
                        <div className={styles.actions}>
                          <Button variant="ghost" size="icon">
                            <Pencil size={18} />
                          </Button>
                          <Button variant="ghost" size="icon">
                            <Trash2 size={18} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default CategoryListPage;
