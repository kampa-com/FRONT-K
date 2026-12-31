import { useNavigate } from 'react-router-dom';
import { Button, Card } from 'antd';
import { ArrowLeft } from 'lucide-react';
import UserCreateForm from '@pages/users/UserCreateForm';
import styles from '@pages/users/UserForm.module.scss';

const UserCreatePage = () => {
  const navigate = useNavigate();
  const goToList = () => navigate('/users');

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Button type="text" icon={<ArrowLeft />} onClick={() => navigate(-1)} />
        <h1 className={styles.title}>Добавить пользователя</h1>
      </div>

      <Card title={<h2 className={styles.formTitle}>Основная информация</h2>}>
        <UserCreateForm onSuccess={goToList} onCancel={goToList} />
      </Card>
    </div>
  );
};

export default UserCreatePage;
