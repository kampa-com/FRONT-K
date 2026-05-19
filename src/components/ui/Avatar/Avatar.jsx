import { Avatar as AntAvatar } from 'antd';
import styles from './Avatar.module.scss';

const Avatar = ({ src, fallback, className = '', ...props }) => {
  return (
    <AntAvatar
      className={`${styles.avatar} ${className}`}
      src={src}
      {...props}
    >
      {fallback}
    </AntAvatar>
  );
};

export { Avatar };