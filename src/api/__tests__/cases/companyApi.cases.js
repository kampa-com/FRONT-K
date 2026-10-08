import { makeFile } from '@/test/apiHarness';

export const CASES = [
  { name: 'getCompanies', arg: { page: 1, search: 'кампа' }, path: '/companies/', query: { page: '1', search: 'кампа' } },
  { name: 'getCompanyById', arg: 3, path: '/companies/3/' },
  {
    name: 'createCompany',
    arg: { name: 'ООО Кампа' },
    method: 'POST',
    path: '/companies/',
    body: { name: 'ООО Кампа' },
  },
  {
    name: 'updateCompany',
    arg: { id: 3, name: 'ООО Кампа+' },
    method: 'PUT',
    path: '/companies/3/',
    body: { name: 'ООО Кампа+' },
  },
  {
    name: 'partialUpdateCompany',
    arg: { id: 3, phone: '+996700000000' },
    method: 'PATCH',
    path: '/companies/3/',
    body: { phone: '+996700000000' },
  },
  { name: 'deleteCompany', arg: 3, method: 'DELETE', path: '/companies/3/' },
  {
    name: 'addCompanyMember',
    arg: { companyId: 3, user_id: 9, role: 'manager' },
    method: 'POST',
    path: '/companies/3/add_member/',
    body: { user_id: 9, role: 'manager' },
  },
  {
    name: 'removeCompanyMember',
    arg: { companyId: 3, memberId: 9 },
    method: 'POST',
    path: '/companies/3/remove_member/',
    body: { member_id: 9 },
  },
  {
    name: 'updateMemberRole',
    arg: { companyId: 3, memberId: 9, role: 'accountant' },
    method: 'POST',
    path: '/companies/3/update_member_role/',
    body: { member_id: 9, role: 'accountant' },
  },
  { name: 'getCompanyMembers', arg: 3, path: '/companies/3/members/' },
  // QR-код банка: файл уходит multipart-ом, удаление — PATCH с null.
  {
    name: 'uploadCompanyMbankQr',
    arg: { id: 3, file: makeFile('png', 'qr.png') },
    method: 'PATCH',
    path: '/companies/3/',
    body: { mbank_qr_image: '[file:qr.png]' },
  },
  {
    name: 'deleteCompanyMbankQr',
    arg: 3,
    method: 'PATCH',
    path: '/companies/3/',
    body: { mbank_qr_image: null },
  },
];
