import { type ReactNode, useState } from 'react';

import { Grid2x2Icon } from '@/shared/icons';
import { type Icon, useProductIcon } from '@/domains/product';

type ProductIconProps = {
  icon: Nullable<Icon>;
  alt?: string;
  className?: string;
  /** Replaces the default glyph shown while the icon is missing, loading or broken. */
  fallback?: ReactNode;
};

export const ProductIcon = ({ icon, alt, className, fallback }: ProductIconProps) => {
  const { data: dataUrl } = useProductIcon(icon);
  const [errored, setErrored] = useState(false);

  if (dataUrl && !errored) {
    return <img src={dataUrl} alt={alt ?? ''} className={className} onError={() => setErrored(true)} />;
  }

  return fallback ?? <Grid2x2Icon className={className} />;
};
