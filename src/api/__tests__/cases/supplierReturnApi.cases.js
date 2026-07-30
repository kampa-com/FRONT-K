export const CASES = [
  { name: 'getSupplierReturns', arg: { page: 1 }, path: '/supplier-returns/', query: { page: '1' } },
  { name: 'getSupplierReturnById', arg: 51, path: '/supplier-returns/51/' },
  {
    name: 'createSupplierReturn',
    arg: { purchase: 41, items: [{ product: 11, quantity: 1 }] },
    method: 'POST',
    path: '/supplier-returns/',
    body: { purchase: 41, items: [{ product: 11, quantity: 1 }] },
  },
  {
    name: 'updateSupplierReturn',
    arg: { id: 51, note: 'недовоз' },
    method: 'PATCH',
    path: '/supplier-returns/51/',
    body: { note: 'недовоз' },
  },
  { name: 'confirmSupplierReturn', arg: 51, method: 'POST', path: '/supplier-returns/51/confirm/' },
  { name: 'cancelSupplierReturn', arg: 51, method: 'POST', path: '/supplier-returns/51/cancel/' },
];
