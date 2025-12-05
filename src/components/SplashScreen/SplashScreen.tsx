'use client';

import { useState, useEffect } from 'react';
import type React from 'react';
import styles from './SplashScreen.module.css';

interface SplashScreenProps {
  onComplete?: () => void;
  duration?: number;
  loadingText?: string;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onComplete,
  duration = 3000,
  loadingText = 'Loading Comic Chat Necromancer...',
}) => {
  const [progress, setProgress] = useState(0);
  const [isVisible, setIsVisible] = useState(true);
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    const interval = 50; // Update every 50ms
    const steps = duration / interval;
    const increment = 100 / steps;
    
    let currentProgress = 0;
    
    const timer = setInterval(() => {
      currentProgress += increment;
      
      if (currentProgress >= 100) {
        currentProgress = 100;
        clearInterval(timer);
        
        // Start fade out animation
        setTimeout(() => {
          setIsFadingOut(true);
          
          // Remove from DOM after fade out
          setTimeout(() => {
            setIsVisible(false);
            onComplete?.();
          }, 500);
        }, 300);
      }
      
      setProgress(currentProgress);
    }, interval);

    return () => clearInterval(timer);
  }, [duration, onComplete]);

  if (!isVisible) return null;

  return (
    <div className={`${styles.splashOverlay} ${isFadingOut ? styles.fadeOut : ''}`}>
      <div className={styles.splashContent}>
        <div className={styles.pixelArt} />
        
        <div className={styles.logo}>
          COMIC CHAT<br />NECROMANCER
        </div>
        
        <div className={styles.subtitle}>
          Reviving the Spirit of 1996
        </div>
        
        <div className={styles.progressContainer}>
          <div 
            className={styles.progressBar}
            style={{ width: `${progress}%` }}
          />
        </div>
        
        <div className={styles.loadingText}>
          {loadingText}
        </div>
        
        <div className={styles.version}>
          Version 1.0.0 • Microsoft Comic Chat Tribute
        </div>
      </div>
    </div>
  );
};
