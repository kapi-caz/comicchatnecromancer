'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import type React from 'react';
import styles from './RetroScrollbar.module.css';

interface RetroScrollbarProps {
  children: React.ReactNode;
  className?: string;
}

export const RetroScrollbar: React.FC<RetroScrollbarProps> = ({
  children,
  className,
}) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  
  const [thumbHeight, setThumbHeight] = useState(0);
  const [thumbTop, setThumbTop] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStartY, setDragStartY] = useState(0);
  const [dragStartScrollTop, setDragStartScrollTop] = useState(0);

  const updateScrollbar = useCallback(() => {
    const content = contentRef.current;
    const track = trackRef.current;
    
    if (!content || !track) return;

    const scrollHeight = content.scrollHeight;
    const clientHeight = content.clientHeight;
    const scrollTop = content.scrollTop;
    const trackHeight = track.clientHeight;

    // Calculate thumb height proportional to visible content
    const thumbHeightCalc = Math.max(
      (clientHeight / scrollHeight) * trackHeight,
      20 // Minimum thumb height
    );
    
    // Calculate thumb position
    const thumbTopCalc = (scrollTop / scrollHeight) * trackHeight;

    setThumbHeight(thumbHeightCalc);
    setThumbTop(thumbTopCalc);
  }, []);

  useEffect(() => {
    updateScrollbar();
    
    const content = contentRef.current;
    if (content) {
      content.addEventListener('scroll', updateScrollbar);
      window.addEventListener('resize', updateScrollbar);
      
      // Use ResizeObserver for content changes
      const resizeObserver = new ResizeObserver(updateScrollbar);
      resizeObserver.observe(content);
      
      return () => {
        content.removeEventListener('scroll', updateScrollbar);
        window.removeEventListener('resize', updateScrollbar);
        resizeObserver.disconnect();
      };
    }
  }, [updateScrollbar]);

  const handleArrowClick = (direction: 'up' | 'down') => {
    const content = contentRef.current;
    if (!content) return;

    const scrollAmount = 40;
    content.scrollTop += direction === 'down' ? scrollAmount : -scrollAmount;
  };

  const handleThumbMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStartY(e.clientY);
    setDragStartScrollTop(contentRef.current?.scrollTop || 0);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging || !contentRef.current || !trackRef.current) return;

      const deltaY = e.clientY - dragStartY;
      const track = trackRef.current;
      const content = contentRef.current;
      
      const scrollRatio = content.scrollHeight / track.clientHeight;
      content.scrollTop = dragStartScrollTop + deltaY * scrollRatio;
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
  }, [isDragging, dragStartY, dragStartScrollTop]);

  const handleTrackClick = (e: React.MouseEvent) => {
    if (e.target !== trackRef.current) return;
    
    const track = trackRef.current;
    const content = contentRef.current;
    if (!track || !content) return;

    const rect = track.getBoundingClientRect();
    const clickY = e.clientY - rect.top;
    const trackHeight = track.clientHeight;
    
    const scrollRatio = clickY / trackHeight;
    content.scrollTop = scrollRatio * content.scrollHeight;
  };

  return (
    <div className={`${styles.scrollContainer} ${className || ''}`}>
      <div ref={contentRef} className={styles.scrollContent}>
        {children}
      </div>
      
      <div className={styles.customScrollbar}>
        <button
          type="button"
          className={styles.scrollArrow}
          onClick={() => handleArrowClick('up')}
          aria-label="Scroll up"
        >
          ▲
        </button>
        
        <div
          ref={trackRef}
          className={styles.scrollTrack}
          onClick={handleTrackClick}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              handleTrackClick(e as unknown as React.MouseEvent);
            }
          }}
          aria-label="Scrollbar track"
        >
          <div
            ref={thumbRef}
            className={styles.scrollThumb}
            style={{
              height: `${thumbHeight}px`,
              top: `${thumbTop}px`,
            }}
            onMouseDown={handleThumbMouseDown}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                handleThumbMouseDown(e as unknown as React.MouseEvent);
              }
            }}
            aria-label="Scrollbar thumb"
          />
        </div>
        
        <button
          type="button"
          className={styles.scrollArrow}
          onClick={() => handleArrowClick('down')}
          aria-label="Scroll down"
        >
          ▼
        </button>
      </div>
    </div>
  );
};
