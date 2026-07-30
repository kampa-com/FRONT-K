import { Input as AntInput } from 'antd';
import { forwardRef } from 'react';
import styles from './Input.module.scss';

const joinClassNames = (...values) => values.filter(Boolean).join(' ');

const getLabelText = ({ label, placeholder }) => label || placeholder || '';

const renderField = (Control, props, ref) => {
  const { label, placeholder, className, rootClassName, ...restProps } = props;
  const labelText = getLabelText({ label, placeholder });
  const hasLabel = Boolean(labelText);

  return (
    <div className={joinClassNames(styles.field, rootClassName)}>
      {hasLabel && <label className={styles.label}>{labelText}</label>}
      <Control
        ref={ref}
        className={joinClassNames(styles.input, className)}
        placeholder={hasLabel ? undefined : placeholder}
        {...restProps}
      />
    </div>
  );
};

const BaseInput = forwardRef((props, ref) => renderField(AntInput, props, ref));
BaseInput.displayName = 'Input';

const PasswordInput = forwardRef((props, ref) => renderField(AntInput.Password, props, ref));
PasswordInput.displayName = 'Input.Password';

const TextAreaInput = forwardRef((props, ref) =>
  renderField(AntInput.TextArea, props, ref)
);
TextAreaInput.displayName = 'Input.TextArea';

const SearchInput = forwardRef((props, ref) => renderField(AntInput.Search, props, ref));
SearchInput.displayName = 'Input.Search';

BaseInput.Password = PasswordInput;
BaseInput.TextArea = TextAreaInput;
BaseInput.Search = SearchInput;

export { BaseInput as Input };
