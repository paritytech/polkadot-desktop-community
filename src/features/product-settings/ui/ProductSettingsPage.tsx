import { Fragment } from 'react';

import { SettingsList } from '@/shared/components';
import { Slot } from '@/shared/di';
import { useTranslation } from '@/shared/translation';
import { isLocalhostUrl, useDisplayedProduct } from '@/domains/product';
import { ProductHeader, useProductHeaderProps } from '@/widgets/ProductHeader';
import { productSettingsSectionsSlot } from '../di';

import { ProductDataSection } from './ProductDataSection';
import { RequestedPermissionsSection } from './RequestedPermissionsSection';

type Props = {
  productId: string;
  onBack: VoidFunction;
};

export const ProductSettingsPage = ({ productId, onBack }: Props) => {
  const { t } = useTranslation();
  const { data: product } = useDisplayedProduct(isLocalhostUrl(productId) ? null : productId);
  const headerProps = useProductHeaderProps({ product, fallbackName: productId });

  return (
    <SettingsList back={{ label: t('feature.productSettings.title'), onClick: onBack }}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3 px-1">
          <ProductHeader {...headerProps} />
          {product?.description ? <p className="max-w-prose text-base text-chrome-text">{product.description}</p> : null}
        </div>

        <Slot id={productSettingsSectionsSlot} props={{ productId }} />

        {/* Keyed by the app, so its disclosures and dialogs start closed when the route moves to another app. */}
        <Fragment key={productId}>
          <RequestedPermissionsSection productId={productId} />
          <ProductDataSection productId={productId} productName={headerProps.name} product={product} onForgotten={onBack} />
        </Fragment>
      </div>
    </SettingsList>
  );
};
