export const CASES = [
  { name: 'getSaleReturns', arg: { page: 1 }, path: '/sale-returns/', query: { page: '1' } },
  { name: 'getSaleReturnById', arg: 31, path: '/sale-returns/31/' },
  {
    name: 'createSaleReturn',
    arg: { sale: 21, items: [{ product: 11, quantity: 1 }] },
    method: 'POST',
    path: '/sale-returns/',
    body: { sale: 21, items: [{ product: 11, quantity: 1 }] },
  },
  {
    name: 'updateSaleReturn',
    arg: { id: 31, note: 'брак' },
    method: 'PATCH',
    path: '/sale-returns/31/',
    body: { note: 'брак' },
  },
  { name: 'confirmSaleReturn', arg: 31, method: 'POST', path: '/sale-returns/31/confirm/' },
  { name: 'cancelSaleReturn', arg: 31, method: 'POST', path: '/sale-returns/31/cancel/' },
];
