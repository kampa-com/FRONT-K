export const CASES = [
  {
    name: 'getCounterparties',
    arg: { page: 1, type: 'customer' },
    path: '/counterparties/',
    query: { page: '1', type: 'customer' },
  },
  { name: 'getCounterpartyById', arg: 12, path: '/counterparties/12/' },
  {
    name: 'createCounterparty',
    arg: { name: 'Айбек', type: 'customer' },
    method: 'POST',
    path: '/counterparties/',
    body: { name: 'Айбек', type: 'customer' },
  },
  {
    name: 'updateCounterparty',
    arg: { id: 12, name: 'Айбек А.' },
    method: 'PUT',
    path: '/counterparties/12/',
    body: { name: 'Айбек А.' },
  },
  {
    name: 'partialUpdateCounterparty',
    arg: { id: 12, phone: '+996555111222' },
    method: 'PATCH',
    path: '/counterparties/12/',
    body: { phone: '+996555111222' },
  },
  { name: 'deleteCounterparty', arg: 12, method: 'DELETE', path: '/counterparties/12/' },
  { name: 'getCounterpartyBalance', arg: 12, path: '/counterparties/12/balance/' },
  {
    name: 'getCounterpartyHistory',
    arg: { id: 12, page: 2 },
    path: '/counterparties/12/history/',
    query: { page: '2' },
  },
];
