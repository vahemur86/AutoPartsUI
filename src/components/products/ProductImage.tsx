import { useEffect, useState } from "react";
import { Package } from "lucide-react";
import {
  getProductImage,
  productImageChangedEvent,
} from "@/services/productImages";
import styles from "./ProductImage.module.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL as string | undefined;

const resolveImageUrl = (imageUrl: string, refreshKey: number) => {
  const url = imageUrl.trim();
  if (/^(?:https?:)?\/\//i.test(url) || /^(?:data|blob):/i.test(url)) {
    return url;
  }

  const baseUrl = API_BASE_URL?.replace(/\/+$/, "");
  const resolved = baseUrl
    ? `${baseUrl}/${url.replace(/^\/+/, "")}`
    : url;
  if (refreshKey === 0) return resolved;
  return `${resolved}${resolved.includes("?") ? "&" : "?"}v=${refreshKey}`;
};

interface ProductImageProps {
  productId: number;
  imageUrl?: string | null;
  alt: string;
  className?: string;
}

export const ProductImage = ({
  productId,
  imageUrl,
  alt,
  className,
}: ProductImageProps) => {
  const [src, setSrc] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [fallbackAttemptKey, setFallbackAttemptKey] = useState<string | null>(null);
  const imageRequestKey = JSON.stringify([productId, imageUrl?.trim() ?? "", refreshKey]);
  const useImageEndpoint = !imageUrl?.trim() || fallbackAttemptKey === imageRequestKey;

  useEffect(() => {
    const handleImageChanged = (event: Event) => {
      const productImageEvent = event as CustomEvent<{ productId: number }>;
      if (productImageEvent.detail?.productId === productId) {
        setRefreshKey((current) => current + 1);
      }
    };
    window.addEventListener(productImageChangedEvent, handleImageChanged);
    return () => window.removeEventListener(productImageChangedEvent, handleImageChanged);
  }, [productId]);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setSrc(null);

    if (imageUrl?.trim() && !useImageEndpoint) {
      setSrc(resolveImageUrl(imageUrl, refreshKey));
      return () => { active = false; };
    }

    void getProductImage(productId)
      .then((data) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(data);
        setSrc(objectUrl);
      })
      .catch(() => {
        if (active) setSrc(null);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [productId, imageUrl, refreshKey, useImageEndpoint]);

  const showImage = Boolean(src);

  return (
    <span
      className={`${styles.imageFrame} ${className ?? ""}`}
      role={showImage ? undefined : "img"}
      aria-label={showImage ? undefined : alt}
    >
      {showImage && src ? (
        <img
          className={styles.image}
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => {
            if (useImageEndpoint) {
              if (src.startsWith("blob:")) URL.revokeObjectURL(src);
              setSrc(null);
              return;
            }
            setFallbackAttemptKey(imageRequestKey);
          }}
        />
      ) : (
        <Package size={18} aria-hidden="true" />
      )}
    </span>
  );
};
