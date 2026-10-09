import { apiSlice } from './apiSlice';

export const productApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // ===== Категории =====

    // Получить список категорий
    getCategories: builder.query({
      query: (params) => ({
        url: '/categories/',
        params,
      }),
      providesTags: ['Category'],
    }),

    // Получить категорию по ID
    getCategoryById: builder.query({
      query: (id) => `/categories/${id}/`,
      providesTags: (result, error, id) => [{ type: 'Category', id }],
    }),

    // Создать категорию
    createCategory: builder.mutation({
      query: (data) => ({
        url: '/categories/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Category'],
    }),

    // Обновить категорию. PATCH, а не PUT: шлём только изменённые поля.
    // Инвалидируем и список ('Category'), иначе он остался бы со старым названием.
    updateCategory: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/categories/${id}/`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => ['Category', { type: 'Category', id }],
    }),

    // Удалить категорию
    deleteCategory: builder.mutation({
      query: (id) => ({
        url: `/categories/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Category'],
    }),

    // ===== Товары =====

    // Получить список товаров
    getProducts: builder.query({
      query: (params) => ({
        url: '/products/',
        params,
      }),
      providesTags: ['Product'],
    }),

    // Получить товар по ID
    getProductById: builder.query({
      query: (id) => `/products/${id}/`,
      providesTags: (result, error, id) => [{ type: 'Product', id }],
    }),

    // Найти товар по штрих-коду (товара или упаковки). Можно передать строку
    // или объект { barcode, warehouse } для остатка по конкретному складу.
    getProductByBarcode: builder.query({
      query: (arg) => {
        const { barcode, warehouse } =
          typeof arg === 'object' && arg !== null ? arg : { barcode: arg };
        return {
          url: '/products/by-barcode/',
          params: warehouse ? { barcode, warehouse } : { barcode },
        };
      },
      providesTags: ['Product'],
    }),

    // Приёмка по штрих-коду. Если товара нет в каталоге — он будет заведён:
    // название подтягивается из внешних баз (EAN-Search / ean13.info / barcode-list.ru),
    // от оператора нужны только количество и цены нового товара.
    // { barcode, warehouse, quantity, name?, purchase_price?, selling_price?, category?, unit?, note? }
    receiveByBarcode: builder.mutation({
      query: (data) => ({
        url: '/products/barcode-receive/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Product', 'Stock'],
    }),

    // Свободный внутренний штрихкод (EAN-13) для товара без своего кода. Пока товар с этим кодом
    // не сохранён, повторный вызов вернёт тот же код. Мутация, а не запрос: результат не кэшируется.
    generateProductBarcode: builder.mutation({
      query: () => ({ url: '/products/generate-barcode/', method: 'POST' }),
    }),

    // Создать товар
    createProduct: builder.mutation({
      query: (data) => ({
        url: '/products/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Product'],
    }),

    // Импорт каталога из Excel (.xlsx). dry_run: true — только отчёт, без записи.
    // { file, warehouse?, dry_run?, update_existing?, include_placeholders? }
    // Файл уходит multipart-ом: fetchBaseQuery сам снимает Content-Type с FormData.
    importProducts: builder.mutation({
      query: ({ file, warehouse, dry_run, update_existing, include_placeholders }) => {
        const body = new FormData();
        body.append('file', file);
        if (warehouse) body.append('warehouse', String(warehouse));
        if (dry_run) body.append('dry_run', 'true');
        if (update_existing) body.append('update_existing', 'true');
        if (include_placeholders) body.append('include_placeholders', 'true');

        return { url: '/products/import/', method: 'POST', body };
      },
      invalidatesTags: (result) => (result?.dry_run ? [] : ['Product', 'Stock', 'Category']),
    }),

    // Выгрузка каталога и шаблона в Excel. Мутации, а не запросы: файл (Blob)
    // не должен оседать в кэше стора, а скачивание — отдельное действие пользователя.
    exportProducts: builder.mutation({
      query: () => ({
        url: '/products/export/',
        method: 'GET',
        responseHandler: (response) => response.blob(),
        cache: 'no-cache',
      }),
    }),

    downloadProductsTemplate: builder.mutation({
      query: () => ({
        url: '/products/import-template/',
        method: 'GET',
        responseHandler: (response) => response.blob(),
        cache: 'no-cache',
      }),
    }),

    // Обновить товар
    updateProduct: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/products/${id}/`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Product', id }],
    }),

    // Частично обновить товар
    partialUpdateProduct: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/products/${id}/`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Product', id }],
    }),

    // Удалить товар
    deleteProduct: builder.mutation({
      query: (id) => ({
        url: `/products/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Product'],
    }),

    // Массовое обновление цен
    bulkUpdatePrices: builder.mutation({
      query: (data) => ({
        url: '/products/bulk_update_prices/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Product'],
    }),

    // Получить товары с низким остатком
    getLowStockProducts: builder.query({
      query: (params) => ({
        url: '/products/low_stock/',
        params,
      }),
      providesTags: ['Product'],
    }),
  }),
});

export const {
  // Категории
  useGetCategoriesQuery,
  useGetCategoryByIdQuery,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,

  // Товары
  useGetProductsQuery,
  useGetProductByIdQuery,
  useLazyGetProductByIdQuery,
  useLazyGetProductByBarcodeQuery,
  useReceiveByBarcodeMutation,
  useCreateProductMutation,
  useGenerateProductBarcodeMutation,
  useImportProductsMutation,
  useExportProductsMutation,
  useDownloadProductsTemplateMutation,
  useUpdateProductMutation,
  usePartialUpdateProductMutation,
  useDeleteProductMutation,
  useBulkUpdatePricesMutation,
  useGetLowStockProductsQuery,
} = productApi;
