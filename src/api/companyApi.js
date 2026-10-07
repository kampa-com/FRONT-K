import { apiSlice } from './apiSlice';

export const companyApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // Получить список компаний
    getCompanies: builder.query({
      query: (params) => ({
        url: '/companies/',
        params,
      }),
      providesTags: ['Company'],
    }),

    // Получить компанию по ID
    getCompanyById: builder.query({
      query: (id) => `/companies/${id}/`,
      providesTags: (result, error, id) => [{ type: 'Company', id }],
    }),

    // Создать компанию
    createCompany: builder.mutation({
      query: (data) => ({
        url: '/companies/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Company'],
    }),

    // Обновить компанию
    updateCompany: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/companies/${id}/`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Company', id }],
    }),

    // Частично обновить компанию
    partialUpdateCompany: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/companies/${id}/`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Company', id }],
    }),

    // Удалить компанию
    deleteCompany: builder.mutation({
      query: (id) => ({
        url: `/companies/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Company'],
    }),

    // Добавить участника в компанию
    addCompanyMember: builder.mutation({
      query: ({ companyId, ...data }) => ({
        url: `/companies/${companyId}/add_member/`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { companyId }) => [
        { type: 'Company', id: companyId },
        'CompanyMember',
      ],
    }),

    // Удалить участника из компании
    removeCompanyMember: builder.mutation({
      query: ({ companyId, memberId }) => ({
        url: `/companies/${companyId}/remove_member/`,
        method: 'POST',
        body: { member_id: memberId },
      }),
      invalidatesTags: (result, error, { companyId }) => [
        { type: 'Company', id: companyId },
        'CompanyMember',
      ],
    }),

    // Обновить роль участника
    updateMemberRole: builder.mutation({
      query: ({ companyId, memberId, role }) => ({
        url: `/companies/${companyId}/update_member_role/`,
        method: 'POST',
        body: { member_id: memberId, role },
      }),
      invalidatesTags: (result, error, { companyId }) => [
        { type: 'Company', id: companyId },
        'CompanyMember',
      ],
    }),

    // Получить участников компании
    getCompanyMembers: builder.query({
      query: (companyId) => `/companies/${companyId}/members/`,
      providesTags: ['CompanyMember'],
    }),

    // Загрузить фото платёжного QR компании.
    // Только multipart: JSON-телом файл не отправить, а fetchBaseQuery сам
    // снимает Content-Type с FormData, чтобы браузер проставил boundary.
    uploadCompanyMbankQr: builder.mutation({
      query: ({ id, file }) => {
        const body = new FormData();
        body.append('mbank_qr_image', file);

        return {
          url: `/companies/${id}/`,
          method: 'PATCH',
          body,
        };
      },
      invalidatesTags: (result, error, { id }) => [{ type: 'Company', id }, 'Company'],
    }),

    // Удалить фото QR — касса вернётся к генерации по номеру MBank
    deleteCompanyMbankQr: builder.mutation({
      query: (id) => ({
        url: `/companies/${id}/`,
        method: 'PATCH',
        body: { mbank_qr_image: null },
      }),
      invalidatesTags: (result, error, id) => [{ type: 'Company', id }, 'Company'],
    }),
  }),
});

export const {
  useGetCompaniesQuery,
  useGetCompanyByIdQuery,
  useCreateCompanyMutation,
  useUpdateCompanyMutation,
  usePartialUpdateCompanyMutation,
  useDeleteCompanyMutation,
  useAddCompanyMemberMutation,
  useRemoveCompanyMemberMutation,
  useUpdateMemberRoleMutation,
  useGetCompanyMembersQuery,
  useUploadCompanyMbankQrMutation,
  useDeleteCompanyMbankQrMutation,
} = companyApi;
