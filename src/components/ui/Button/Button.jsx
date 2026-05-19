import { Button as AntButton } from 'antd';
import { forwardRef } from 'react';

const Button = forwardRef(({ variant = 'primary', size = 'default', danger = false, ...props }, ref) => {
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

  return (
    <AntButton
      ref={ref}
      type={antdType[variant]}
      size={antdSize[size]}
      danger={isDanger}
      {...props}
    />
  );
});

Button.displayName = 'Button';

export { Button };
