import { useEffect, useState } from "react";

// Object URL for a file, released when the file changes or the component unmounts.
export const useObjectUrl = (file: File | null): string | null => {
  const [url, setUrl] = useState<string | null>(null);

  /* eslint-disable react-hooks/set-state-in-effect -- syncs with the browser object URL registry */
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  /* eslint-enable react-hooks/set-state-in-effect */

  return url;
};
