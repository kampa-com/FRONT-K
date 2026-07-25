import { Button as AntButton } from 'antd';
import { forwardRef } from 'react';

const Button = forwardRef(({ variant = 'primary', size = 'default', danger = false, type, htmlType, ...props }, ref) => {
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

  const isHtmlType = type === 'submit' || type === 'button' || type === 'reset';
  const resolvedHtmlType = htmlType || (isHtmlType ? type : undefined);
  const resolvedType = isHtmlType ? antdType[variant] : (type || antdType[variant]);

  return (
    <AntButton
      ref={ref}
      type={resolvedType}
      htmlType={resolvedHtmlType}
      size={antdSize[size]}
      danger={isDanger}
      {...props}
    />
  );
});

Button.displayName = 'Button';

export { Button };
