import { Input as AntInput } from 'antd';
import { forwardRef } from 'react';

const Input = forwardRef((props, ref) => {
  return <AntInput ref={ref} {...props} />;
});

Input.displayName = 'Input';

export { Input };
