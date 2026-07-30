const users = [
  {
    id: 1,
    name: 'Иван Иванов',
    email: 'ivanov@example.com',
    role: 'super_admin',
    company: 'ООО "Рога и Копыта"',
    phone: '+7 (999) 123-45-67',
    status: 'active',
  },
  {
    id: 2,
    name: 'Петр Петров',
    email: 'petrov@example.com',
    role: 'company_admin',
    company: 'ООО "Рога и Копыта"',
    phone: '+7 (999) 234-56-78',
    status: 'active',
  },
  {
    id: 3,
    name: 'Сидор Сидоров',
    email: 'sidorov@example.com',
    role: 'manager',
    company: 'ООО "Рога и Копыта"',
    phone: '+7 (999) 345-67-89',
    status: 'inactive',
  },
];

let nextUserId = 4;

const mockApi = {
  get: (path) => {
    if (path === '/users') {
      return { data: users };
    }
    if (path.startsWith('/users/')) {
      const id = parseInt(path.split('/')[2], 10);
      const user = users.find((u) => u.id === id);
      return user ? { data: user } : { error: { status: 404, data: 'User not found' } };
    }
    return { error: { status: 404, data: 'Not found' } };
  },
  post: (path, body) => {
    if (path === '/users') {
      const newUser = { ...body, id: nextUserId++ };
      users.push(newUser);
      return { data: newUser };
    }
    return { error: { status: 404, data: 'Not found' } };
  },
  put: (path, body) => {
    if (path.startsWith('/users/')) {
      const id = parseInt(path.split('/')[2], 10);
      const userIndex = users.findIndex((u) => u.id === id);
      if (userIndex !== -1) {
        users[userIndex] = { ...users[userIndex], ...body };
        return { data: users[userIndex] };
      }
      return { error: { status: 404, data: 'User not found' } };
    }
    return { error: { status: 404, data: 'Not found' } };
  },
  delete: (path) => {
    if (path.startsWith('/users/')) {
      const id = parseInt(path.split('/')[2], 10);
      const userIndex = users.findIndex((u) => u.id === id);
      if (userIndex !== -1) {
        users.splice(userIndex, 1);
        return { data: {} };
      }
      return { error: { status: 404, data: 'User not found' } };
    }
    return { error: { status: 404, data: 'Not found' } };
  },
};

export const customBaseQuery = async ({ url, method, body }) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      switch (method) {
        case 'GET':
          resolve(mockApi.get(url));
          break;
        case 'POST':
          resolve(mockApi.post(url, body));
          break;
        case 'PUT':
          resolve(mockApi.put(url, body));
          break;
        case 'DELETE':
          resolve(mockApi.delete(url));
          break;
        default:
          resolve({ error: { status: 405, data: 'Method not allowed' } });
      }
    }, 500);
  });
};
