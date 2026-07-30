export const CASES = [
  { name: 'getTenants', arg: { page: 1, search: 'ооо' }, path: '/tenants/', query: { page: '1', search: 'ооо' } },
  { name: 'getTenantsSummary', arg: undefined, path: '/tenants/summary/' },
  {
    name: 'createTenant',
    arg: { name: 'ОсОО Клиент', owner_email: 'owner@kampa.kg', owner_first_name: 'Азамат' },
    method: 'POST',
    path: '/tenants/',
    body: { name: 'ОсОО Клиент', owner_email: 'owner@kampa.kg', owner_first_name: 'Азамат' },
  },
  { name: 'blockTenant', arg: 2, method: 'POST', path: '/tenants/2/block/' },
  { name: 'unblockTenant', arg: 2, method: 'POST', path: '/tenants/2/unblock/' },
];
