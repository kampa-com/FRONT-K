import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui';

const NotFoundPage = () => {
  const navigate = useNavigate();

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
      }}
    >
      <h1 style={{ marginBottom: '16px', fontSize: '72px', fontWeight: 'bold', color: 'var(--text-muted)' }}>
        404
      </h1>
      <p style={{ marginBottom: '32px', fontSize: '20px', color: 'var(--text-muted)' }}>
        Извините, страница не найдена.
      </p>
      <Button onClick={() => navigate('/')}>На главную</Button>
    </div>
  );
};

export default NotFoundPage;
