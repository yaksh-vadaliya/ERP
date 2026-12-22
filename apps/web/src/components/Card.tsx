import React from 'react';
import { useDarkMode } from '../lib/theme.js';
import SpotlightCard, { type SpotlightCardProps } from './reactbits/SpotlightCard.js';

/** Every panel in the app: a React Bits spotlight card in the current theme. */
export function Card({ className = '', style, ...rest }: SpotlightCardProps) {
  const dark = useDarkMode();
  return (
    <SpotlightCard
      theme={dark ? 'dark' : 'light'}
      spotlightColor={dark ? '#8b7dff' : '#6d5ae6'}
      intensity={dark ? 0.14 : 0.08}
      spotlightSize={320}
      flare={false}
      className={`surface-card ${className}`}
      style={{ '--spotlight-card-surface': 'var(--card)', '--spotlight-card-border': 'var(--line)', '--spotlight-card-shadow': 'var(--card-shadow)', ...style } as React.CSSProperties}
      {...rest}
    />
  );
}
