import React, { useEffect, useState } from 'react';
import { fetchCoverDisplayUrl } from '../services/coverUrl';
import { getBookStoragePath, isSupabaseStorageUrl } from '../utils/supabase';

const PLACEHOLDER = 'https://via.placeholder.com/320x420?text=No+Cover';

export default function BookCoverImage({
  book,
  coverUrl: coverUrlProp,
  storagePath: storagePathProp,
  alt = '',
  className = '',
  style,
  placeholder = PLACEHOLDER,
}) {
  const storagePath =
    storagePathProp || (book ? getBookStoragePath(book) : null);
  const initialUrl = coverUrlProp ?? book?.coverUrl ?? '';

  const [src, setSrc] = useState(initialUrl || placeholder);
  const [triedSigned, setTriedSigned] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setTriedSigned(false);

    async function load() {
      if (storagePath && import.meta.env.VITE_API_URL) {
        const signed = await fetchCoverDisplayUrl(storagePath);
        if (!cancelled && signed) {
          setSrc(signed);
          return;
        }
      }
      if (!cancelled) {
        setSrc(initialUrl || placeholder);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [initialUrl, storagePath, placeholder]);

  const handleError = async () => {
    if (triedSigned || !storagePath) {
      if (src !== placeholder) setSrc(placeholder);
      return;
    }
    setTriedSigned(true);
    const signed = await fetchCoverDisplayUrl(storagePath);
    if (signed) {
      setSrc(signed);
      return;
    }
    if (isSupabaseStorageUrl(initialUrl) && initialUrl !== placeholder) {
      setSrc(placeholder);
    }
  };

  return (
    <img
      src={src}
      className={className}
      alt={alt || book?.title || 'Обкладинка'}
      style={style}
      onError={handleError}
      loading="lazy"
    />
  );
}
