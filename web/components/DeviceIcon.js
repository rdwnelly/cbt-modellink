'use client';

import { Smartphone, Laptop, Apple } from 'lucide-react';

export default function DeviceIcon({ type, className = 'w-4 h-4' }) {
  if (type === 'android') {
    return <Smartphone className={className} />;
  }
  if (type === 'ios') {
    return <Smartphone className={className} />;
  }
  return <Laptop className={className} />;
}
