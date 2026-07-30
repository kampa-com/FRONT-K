import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ProtectedRoute from '../ProtectedRoute';
import { renderWithProviders } from '@/test/renderWithProviders';

const Secret = () => <div>секретный раздел</div>;
const OTHER_ROUTES = [
  { path: '/login', element: <div>страница входа</div> },
  { path: '/', element: <div>главная</div> },
];

const renderGuard = (props, role) =>
  renderWithProviders(<ProtectedRoute {...props}><Secret /></ProtectedRoute>, {
    role,
    route: '/secret',
    routes: OTHER_ROUTES,
  });

describe('ProtectedRoute — права доступа', () => {
  it('неавторизованного уводит на /login', () => {
    renderGuard({}, null);
    expect(screen.getByText('страница входа')).toBeInTheDocument();
  });

  it('пускает авторизованного, если ограничений нет', () => {
    renderGuard({}, 'cashier');
    expect(screen.getByText('секретный раздел')).toBeInTheDocument();
  });

  it('белый список: пускает только разрешённые роли', () => {
    renderGuard({ allowedRoles: ['super_admin'] }, 'super_admin');
    expect(screen.getByText('секретный раздел')).toBeInTheDocument();
  });

  it('белый список: чужую роль отправляет на главную', () => {
    renderGuard({ allowedRoles: ['super_admin'] }, 'manager');
    expect(screen.getByText('главная')).toBeInTheDocument();
  });

  it('чёрный список: закрывает раздел кассиру', () => {
    renderGuard({ deniedRoles: ['cashier'] }, 'cashier');
    expect(screen.getByText('главная')).toBeInTheDocument();
  });

  it('чёрный список: остальные роли проходят', () => {
    renderGuard({ deniedRoles: ['cashier'] }, 'accountant');
    expect(screen.getByText('секретный раздел')).toBeInTheDocument();
  });

  it('чёрный список сильнее белого при пересечении', () => {
    renderGuard({ allowedRoles: ['cashier'], deniedRoles: ['cashier'] }, 'cashier');
    expect(screen.getByText('главная')).toBeInTheDocument();
  });
});
