import { useEffect } from 'react';

export default function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Carbook` : 'Carbook — Cars & bikes by the day';
  }, [title]);
}
