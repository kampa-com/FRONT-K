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
      <h1 style={{ marginBottom: '16px', fontSize: '72px', fontWeight: 'bold', color: '#1f2937' }}>
        404
      </h1>
      <p style={{ marginBottom: '32px', fontSize: '20px', color: '#6b7280' }}>
        Извините, страница не найдена.
      </p>
      <Button onClick={() => navigate('/')}>На главную</Button>
    </div>
  );
};

export default NotFoundPage;
