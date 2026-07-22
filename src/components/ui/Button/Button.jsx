import { Button as AntButton } from 'antd';
import { forwardRef } from 'react';

// Нативные типы <button>. Если в проп type пришёл один из них, это HTML-тип
// (управляет сабмитом формы) → отдаём его antd как htmlType, а не как стиль.
const NATIVE_BUTTON_TYPES = ['submit', 'reset', 'button'];

const Button = forwardRef(
  ({ variant = 'primary', size = 'default', danger = false, type, htmlType, ...props }, ref) => {
    const antdType = {
      primary: 'primary',
      secondary: 'default',
      destructive: 'primary',
      outline: 'default',
      ghost: 'ghost',
      link: 'link',
    };

    const antdSize = {
      default: 'middle',
      sm: 'small',
      lg: 'large',
    };

    const isDanger = variant === 'destructive' || danger;
    const isNativeType = NATIVE_BUTTON_TYPES.includes(type);

    return (
      <AntButton
        ref={ref}
        type={isNativeType ? antdType[variant] : type ?? antdType[variant]}
        htmlType={htmlType ?? (isNativeType ? type : undefined)}
        size={antdSize[size]}
        danger={isDanger}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';

export { Button };
