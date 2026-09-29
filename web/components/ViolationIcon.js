'use client';

import {
  ExternalLink,
  Smartphone,
  Minimize2,
  Columns,
  ClipboardCopy,
  Search,
  Camera,
  Scaling,
  AlertTriangle,
} from 'lucide-react';

export default function ViolationIcon({ type, className = 'w-4 h-4', size }) {
  const props = { className, ...(size ? { size } : {}) };

  switch (type) {
    case 'tab_switch':
      return <ExternalLink {...props} />;
    case 'app_switch':
      return <Smartphone {...props} />;
    case 'exit_fullscreen':
      return <Minimize2 {...props} />;
    case 'split_screen':
      return <Columns {...props} />;
    case 'copy_paste':
      return <ClipboardCopy {...props} />;
    case 'text_search':
      return <Search {...props} />;
    case 'screen_capture':
      return <Camera {...props} />;
    case 'window_resize':
      return <Scaling {...props} />;
    case 'other':
    default:
      return <AlertTriangle {...props} />;
  }
}
