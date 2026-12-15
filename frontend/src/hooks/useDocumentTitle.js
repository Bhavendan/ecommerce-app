import { useEffect } from 'react';

export function useDocumentTitle(title) {
  useEffect(() => {
    const baseTitle = 'CommerceOps';
    document.title = title ? `${title} · ${baseTitle}` : baseTitle;
  }, [title]);
}
