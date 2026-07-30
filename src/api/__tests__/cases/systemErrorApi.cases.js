export const CASES = [
  { name: 'getSystemErrorStats', arg: undefined, path: '/system-errors/stats/' },
  {
    name: 'getSystemErrors',
    arg: { page: 1, is_resolved: false },
    path: '/system-errors/',
    query: { page: '1', is_resolved: 'false' },
  },
  {
    name: 'resolveSystemError',
    arg: { id: 5, resolution_note: 'починили на бэке' },
    method: 'POST',
    path: '/system-errors/5/resolve/',
    body: { resolution_note: 'починили на бэке' },
  },
];
