import { useEffect } from 'react';

export function useEditorTitle(page?: string) {
  useEffect(() => {
    document.title = page ? `ZOJ Editor | ${page}` : 'ZOJ Editor';
  }, [page]);
}
