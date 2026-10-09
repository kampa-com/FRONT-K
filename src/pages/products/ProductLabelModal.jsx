import { useEffect, useState } from 'react';
import { InputNumber, Modal, message } from 'antd';
import { Printer, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui';
import {
  useGenerateProductBarcodeMutation,
  usePartialUpdateProductMutation,
} from '@/api/productApi';
import { getApiErrorMessages } from '@/utils/apiError';
import { MAX_LABELS, describeLabelResult, normalizeCopies, printProductLabels } from '@/utils/labelPrint';
import styles from './ProductLabelModal.module.scss';

const formatPrice = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number.toLocaleString('ru-RU') : String(value ?? '');
};

/**
 * Печать этикеток товара. Если штрихкода у товара ещё нет, окно сначала создаёт его
 * (внутренний EAN-13), сохраняет в карточке и только потом печатает.
 */
const ProductLabelModal = ({ product, open, onClose }) => {
  const [copies, setCopies] = useState(1);
  const [isPrinting, setIsPrinting] = useState(false);
  const [generateBarcode] = useGenerateProductBarcodeMutation();
  const [updateProduct] = usePartialUpdateProductMutation();

  useEffect(() => {
    if (open) setCopies(1);
  }, [open, product?.id]);

  if (!product) return null;

  const hasBarcode = Boolean(String(product.barcode || '').trim());

  const handlePrint = async () => {
    setIsPrinting(true);

    try {
      let barcode = String(product.barcode || '').trim();

      if (!barcode) {
        const generated = await generateBarcode().unwrap();
        barcode = generated.barcode;
        await updateProduct({ id: product.id, barcode }).unwrap();
        message.success(`Штрихкод создан: ${barcode}`);
      }

      const result = await printProductLabels({
        name: product.name,
        price: product.selling_price,
        barcode,
        copies,
      });
      const info = describeLabelResult(result);
      message[info.type](info.text);

      if (result.ok) onClose();
    } catch (error) {
      console.error('Product label error:', error);
      getApiErrorMessages(error, 'Не удалось подготовить этикетку').forEach((text) =>
        message.error(text)
      );
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="Печать этикеток"
      footer={null}
      destroyOnHidden
      centered
      width={440}
    >
      <div className={styles.preview}>
        <span className={styles.name}>{product.name}</span>
        <span className={styles.code}>{hasBarcode ? product.barcode : 'штрихкода пока нет'}</span>
        <span className={styles.price}>{formatPrice(product.selling_price)} сом</span>
      </div>

      {!hasBarcode && (
        <p className={styles.hint}>
          У товара нет штрихкода. При печати он создастся автоматически и сохранится в карточке.
        </p>
      )}

      <div className={styles.field}>
        <label htmlFor="label-copies">Сколько этикеток</label>
        <InputNumber
          id="label-copies"
          size="large"
          min={1}
          max={MAX_LABELS}
          inputMode="numeric"
          value={copies}
          onChange={(value) => setCopies(normalizeCopies(value))}
        />
      </div>

      <div className={styles.actions}>
        <Button variant="outline" onClick={onClose} disabled={isPrinting}>
          Отмена
        </Button>
        <Button onClick={handlePrint} disabled={isPrinting}>
          {hasBarcode ? <Printer size={16} /> : <Wand2 size={16} />}
          {hasBarcode ? 'Напечатать' : 'Создать код и напечатать'}
        </Button>
      </div>
    </Modal>
  );
};

export default ProductLabelModal;
