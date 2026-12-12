import React, { useEffect, useState } from 'react';
import { api } from '../services/api';

interface AuthenticatedImageProps {
  src: string;
  alt: string;
  className?: string;
}

/**
 * Renders images stored behind authenticated `/uploads/*` or `/api/media/file/*` routes
 * by fetching them with the Axios Bearer token and converting to a local blob URL.
 */
export const AuthenticatedImage: React.FC<AuthenticatedImageProps> = ({ src, alt, className }) => {
  const isProtectedLocalMedia = src.startsWith('/uploads/') || src.startsWith('/api/media/file/');
  const [resolvedSrc, setResolvedSrc] = useState<string>(isProtectedLocalMedia ? '' : src);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
    if (!isProtectedLocalMedia) {
      setResolvedSrc(src);
      return;
    }

    let objectUrl = '';
    let cancelled = false;

    const loadMedia = async () => {
      try {
        const requestPath = src.startsWith('/uploads/')
          ? `/media/file/${encodeURIComponent(src.replace('/uploads/', ''))}`
          : src.replace(/^\/api/, '');
        const res = await api.get(requestPath, { responseType: 'blob' });
        if (!cancelled) {
          objectUrl = URL.createObjectURL(res.data);
          setResolvedSrc(objectUrl);
        }
      } catch {
        if (!cancelled) {
          setResolvedSrc('');
          setHasError(true);
        }
      }
    };

    loadMedia();

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [src, isProtectedLocalMedia]);

  if (!resolvedSrc) {
    return (
      <div className={`${className || ''} flex items-center justify-center bg-slate-900 text-xs text-slate-400`}>
        {hasError ? 'Image unavailable' : 'Loading image...'}
      </div>
    );
  }

  return <img src={resolvedSrc} alt={alt} className={className} />;
};
