// Центральный файл для экспорта всех API модулей

// Базовый API слайс
export { apiSlice } from './apiSlice';

// Аутентификация
export * from './authApi';

// Пользователи
export * from './userApi';

// Компании
export * from './companyApi';

// Товары и категории
export * from './productApi';
 
// Склады и остатки
export * from './warehouseApi';

// Контрагенты
export * from './customerApi';
export * from './supplierApi';

// Продажи
export * from './saleApi';
export * from './saleReturnApi';

// Закупки
export * from './purchaseApi';

// Финансы (платежи и кассы)
export * from './financeApi';

// Отчеты
export * from './reportApi';

// Клиенты сервиса и ошибки (SuperAdmin)
export * from './tenantApi';
export * from './systemErrorApi';

