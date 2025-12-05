import type React from 'react';
import styles from './RetroButton.module.css';

interface RetroButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: 'default' | 'primary';
}

export const RetroButton: React.FC<RetroButtonProps> = ({
  children,
  variant = 'default',
  className,
  ...props
}) => {
  return (
    <button
      className={`${styles.retroButton} ${styles[variant]} ${className || ''}`}
      {...props}
    >
      {children}
    </button>
  );
};
