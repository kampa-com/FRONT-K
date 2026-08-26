import { Input as AntInput } from 'antd';
import { forwardRef, useId } from 'react';
import styles from './Input.module.scss';

const joinClassNames = (...values) => values.filter(Boolean).join(' ');

const getLabelText = ({ label, placeholder }) => label || placeholder || '';

const renderField = (Control, props, ref, generatedId) => {
  const { label, placeholder, className, rootClassName, id, ...restProps } = props;
  const labelText = getLabelText({ label, placeholder });
  const hasLabel = Boolean(labelText);
  // Свой id нужен, когда поле используется вне antd Form (там id приходит сверху).
  // Без связки label↔input скринридер не озвучивает подпись.
  const controlId = id || generatedId;

  return (
    <div className={joinClassNames(styles.field, rootClassName)}>
      {hasLabel && (
        <label className={styles.label} htmlFor={controlId}>
          {labelText}
        </label>
      )}
      <Control
        ref={ref}
        id={controlId}
        className={joinClassNames(styles.input, className)}
        placeholder={hasLabel ? undefined : placeholder}
        {...restProps}
      />
    </div>
  );
};

const BaseInput = forwardRef((props, ref) => {
  const generatedId = useId();
  return renderField(AntInput, props, ref, generatedId);
});
BaseInput.displayName = 'Input';

const PasswordInput = forwardRef((props, ref) => {
  const generatedId = useId();
  return renderField(AntInput.Password, props, ref, generatedId);
});
PasswordInput.displayName = 'Input.Password';

const TextAreaInput = forwardRef((props, ref) => {
  // Без generatedId у textarea не было id, и label оставался несвязанным:
  // скринридер не озвучивал подпись, а клик по ней не фокусировал поле.
  const generatedId = useId();
  return renderField(AntInput.TextArea, props, ref, generatedId);
});
TextAreaInput.displayName = 'Input.TextArea';

const SearchInput = forwardRef((props, ref) => {
  const generatedId = useId();
  return renderField(AntInput.Search, props, ref, generatedId);
});
SearchInput.displayName = 'Input.Search';

BaseInput.Password = PasswordInput;
BaseInput.TextArea = TextAreaInput;
BaseInput.Search = SearchInput;

export { BaseInput as Input };
