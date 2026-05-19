import { Card as AntCard } from 'antd';

const Card = ({ title, extra, children, ...props }) => {
  return (
    <AntCard title={title} extra={extra} {...props}>
      {children}
    </AntCard>
  );
};

const CardContent = ({ children }) => {
  return <div>{children}</div>;
};

export { Card, CardContent };