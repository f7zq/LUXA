import { useEffect } from 'react';

/** Sets a page title and restores the previous title when an embedded view unmounts. */
export function useTitle(title: string | null) {
  useEffect(() => {
    if (title === null) return undefined;
    const previous = document.title;
    document.title = title === 'LUXA' ? title : `${title} | LUXA`;
    return () => { document.title = previous; };
  }, [title]);
}
