import { useState } from 'react';
import { Alert, Modal, Select, Switch, Upload, message } from 'antd';
import { Download, FileSpreadsheet } from 'lucide-react';
import { Button } from '@/components/ui';
import {
  useDownloadProductsTemplateMutation,
  useImportProductsMutation,
} from '@/api/productApi';
import { downloadBlob } from '@/utils/downloadBlob';
import styles from './ProductImportModal.module.scss';

const MAX_FILE_BYTES = 5 * 1024 * 1024;

// Ошибки импорта приходят и плоско ({ file: [...] }), и в обёртке { errors: { ... } }.
const getImportErrorMessages = (error) => {
  const data = error?.data?.errors && typeof error.data.errors === 'object' ? error.data.errors : error?.data;
  const messages = [];

  if (data && typeof data === 'object') {
    Object.values(data).forEach((value) => {
      const text = Array.isArray(value) ? value[0] : value;
      if (typeof text === 'string' && text.trim()) messages.push(text.trim());
    });
  }

  return messages.length ? messages.slice(0, 3) : ['Не удалось загрузить файл. Попробуйте ещё раз.'];
};

const ReportBlock = ({ report }) => (
  <div className={styles.report} role="status">
    <Alert
      type={report.errors.length ? 'warning' : 'success'}
      showIcon
      message={report.dry_run ? 'Проверка: ничего не записано' : 'Товары загружены'}
      description={
        <ul className={styles.stats}>
          <li>Новых товаров: <strong>{report.created}</strong></li>
          {report.products_with_stock > 0 && (
            <li>
              С остатком: <strong>{report.products_with_stock}</strong> товаров, итого{' '}
              <strong>{Number(report.stock_total).toLocaleString('ru-RU')}</strong> шт.
            </li>
          )}
          {report.negative_stock > 0 && (
            <li>
              Из них в минусе: <strong>{report.negative_stock}</strong> — продано больше, чем
              оприходовано; пополните склад закупкой.
            </li>
          )}
          {report.updated > 0 && <li>Обновлено цен: <strong>{report.updated}</strong></li>}
          {report.skipped_existing > 0 && (
            <li>Уже были в каталоге (по штрихкоду): <strong>{report.skipped_existing}</strong></li>
          )}
          {report.skipped_placeholders > 0 && (
            <li>Пропущено пустых заготовок «Новый продукт»: <strong>{report.skipped_placeholders}</strong></li>
          )}
          {report.categories_created.length > 0 && (
            <li>Новые категории: {report.categories_created.join(', ')}</li>
          )}
        </ul>
      }
    />
    {report.renamed_duplicates.length > 0 && (
      <Alert
        type="info"
        showIcon
        message={`Повторяющиеся названия (${report.renamed_duplicates.length}) — добавлен хвост штрихкода`}
        description={report.renamed_duplicates
          .slice(0, 10)
          .map((item) => `«${item.old}» → «${item.new}»`)
          .join('; ')}
      />
    )}
    {report.zero_price.length > 0 && (
      <Alert
        type="warning"
        showIcon
        message={`Цена продажи 0 у ${report.zero_price.length} товаров`}
        description={report.zero_price.slice(0, 10).map((item) => item.name).join('; ')}
      />
    )}
    {report.errors.length > 0 && (
      <Alert
        type="error"
        showIcon
        message={`Строки с ошибками (${report.errors.length}) не загружены`}
        description={report.errors
          .slice(0, 10)
          .map((item) => `строка ${item.line}: ${item.reason}`)
          .join('; ')}
      />
    )}
  </div>
);

const ProductImportModal = ({ open, onClose, warehouses = [] }) => {
  const [file, setFile] = useState(null);
  const [warehouse, setWarehouse] = useState(null);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [report, setReport] = useState(null);
  const [importProducts, { isLoading }] = useImportProductsMutation();
  const [downloadTemplate, { isLoading: isTemplateLoading }] = useDownloadProductsTemplateMutation();

  const needsWarehouse = warehouses.length > 1;
  const canSubmit = Boolean(file) && (!needsWarehouse || Boolean(warehouse)) && !isLoading;

  const reset = () => {
    setFile(null);
    setReport(null);
    setUpdateExisting(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleBeforeUpload = (candidate) => {
    if (!candidate.name.toLowerCase().endsWith('.xlsx')) {
      message.error('Нужен файл Excel в формате .xlsx');
      return Upload.LIST_IGNORE;
    }
    if (candidate.size > MAX_FILE_BYTES) {
      message.error('Файл больше 5 МБ');
      return Upload.LIST_IGNORE;
    }

    setFile(candidate);
    setReport(null);
    return false; // не загружаем сразу — отправка по кнопке
  };

  const submit = async (dryRun) => {
    try {
      const result = await importProducts({
        file,
        warehouse: warehouse || undefined,
        dry_run: dryRun,
        update_existing: updateExisting,
      }).unwrap();

      setReport(result);
      if (!dryRun) {
        message.success(`Загружено товаров: ${result.created}`);
      }
    } catch (error) {
      getImportErrorMessages(error).forEach((text) => message.error(text));
    }
  };

  const handleTemplate = async () => {
    try {
      const blob = await downloadTemplate().unwrap();
      downloadBlob(blob, 'products_template.xlsx');
    } catch {
      message.error('Не удалось скачать шаблон');
    }
  };

  return (
    <Modal
      title="Импорт товаров из Excel"
      open={open}
      onCancel={handleClose}
      footer={null}
      destroyOnHidden
      width={640}
    >
      <p className={styles.hint}>
        Подходит выгрузка товаров и остатков склада из UMAG и файл из «Экспорта». Колонки: Название
        товара, Штрихкод, Артикул, Закупочная и Продажная цена, Кол-во, Ед. изм, Категория.
      </p>

      <Button variant="outline" onClick={handleTemplate} disabled={isTemplateLoading}>
        <Download size={16} />
        Скачать шаблон
      </Button>

      <Upload.Dragger
        accept=".xlsx"
        maxCount={1}
        beforeUpload={handleBeforeUpload}
        onRemove={reset}
        className={styles.dragger}
      >
        <FileSpreadsheet size={32} aria-hidden="true" />
        <p>Перетащите файл .xlsx сюда или нажмите для выбора</p>
      </Upload.Dragger>

      {needsWarehouse && (
        <div className={styles.field}>
          <label htmlFor="import-warehouse">Склад для новых товаров</label>
          <Select
            id="import-warehouse"
            placeholder="Выберите склад"
            value={warehouse}
            onChange={setWarehouse}
            options={warehouses.map((item) => ({ value: item.id, label: item.name }))}
          />
        </div>
      )}

      <div className={styles.switchRow}>
        <Switch checked={updateExisting} onChange={setUpdateExisting} id="import-update" />
        <label htmlFor="import-update">Обновить цены у товаров с таким же штрихкодом</label>
      </div>

      {report && <ReportBlock report={report} />}

      <div className={styles.actions}>
        <Button variant="outline" onClick={() => submit(true)} disabled={!canSubmit}>
          Проверить
        </Button>
        <Button onClick={() => submit(false)} disabled={!canSubmit}>
          Загрузить
        </Button>
      </div>
    </Modal>
  );
};

export default ProductImportModal;
