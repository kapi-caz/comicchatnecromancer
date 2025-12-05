'use client';

import { useState, useRef, useEffect } from 'react';
import type React from 'react';
import styles from './RetroWindow.module.css';

interface RetroWindowProps {
  title: string;
  children: React.ReactNode;
  onClose?: () => void;
  onMinimize?: () => void;
  initialX?: number;
  initialY?: number;
  width?: number;
  height?: number;
  active?: boolean;
}

export const RetroWindow: React.FC<RetroWindowProps> = ({
  title,
  children,
  onClose,
  onMinimize,
  initialX = 100,
  initialY = 100,
  width = 400,
  height = 300,
  active = true,
}) => {
  const [position, setPosition] = useState({ x: initialX, y: initialY });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const windowRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; // Only left click
    
    const rect = windowRef.current?.getBoundingClientRect();
    if (rect) {
      setDragOffset({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
      setIsDragging(true);
    }
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        setPosition({
          x: e.clientX - dragOffset.x,
          y: e.clientY - dragOffset.y,
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset]);

  return (
    <div
      ref={windowRef}
      className={`${styles.retroWindow} ${isDragging ? styles.dragging : ''}`}
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        width: `${width}px`,
        height: `${height}px`,
      }}
    >
      <div
        className={`${styles.titleBar} ${!active ? styles.inactive : ''}`}
        onMouseDown={handleMouseDown}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            handleMouseDown(e as unknown as React.MouseEvent);
          }
        }}
      >
        <span className={styles.titleText}>{title}</span>
        <div className={styles.titleButtons}>
          {onMinimize && (
            <button
              type="button"
              className={styles.titleButton}
              onClick={onMinimize}
              aria-label="Minimize"
            >
              _
            </button>
          )}
          {onClose && (
            <button
              type="button"
              className={styles.titleButton}
              onClick={onClose}
              aria-label="Close"
            >
              ×
            </button>
          )}
        </div>
      </div>
      <div className={styles.content}>{children}</div>
    </div>
  );
};
