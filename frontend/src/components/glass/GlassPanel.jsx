import React from 'react';
import { twMerge } from 'tailwind-merge';
import clsx from 'clsx';

const INTENSITY_CLASSES = {
  subtle: 'glass-surface',
  medium: 'glass-panel',
  strong: 'glass-floating',
  ai: 'glass-panel glass-ai-accent'
};

export function glassCx(...inputs) {
  return twMerge(clsx(inputs));
}

export default function GlassPanel({
  as: Component = 'div',
  intensity = 'medium',
  className = '',
  children,
  ...props
}) {
  return (
    <Component
      className={glassCx(
        INTENSITY_CLASSES[intensity] || INTENSITY_CLASSES.medium,
        'rounded-[18px] transition-colors duration-200 ease-apple',
        className
      )}
      {...props}
    >
      {children}
    </Component>
  );
}
