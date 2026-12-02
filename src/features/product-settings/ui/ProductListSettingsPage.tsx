import { useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';

import { Button, EmptyState, Input, List, SettingsList, SettingsSection } from '@/shared/components';
import { SearchIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { productService, useDotNsTld, useInteractedProducts } from '@/domains/product';

import { ProductListRow, ProductListRowSkeleton } from './ProductListRow';

export const ProductListSettingsPage = () => {
  const { t } = useTranslation();
  const { data: tld } = useDotNsTld();
  const navigate = useNavigate();
  const { data: interacted, fulfilled, error } = useInteractedProducts();
  const [query, setQuery] = useState('');

  const trimmedQuery = query.trim();
  const normalizedQuery = trimmedQuery.toLowerCase();

  // Permission-only entries resolve their display name lazily inside each row,
  // so the list-level filter can only match their baseName (.dot address);
  // committed entries match on their resolved fields.
  const filtered = useMemo(() => {
    if (!normalizedQuery) return interacted;

    return interacted.filter(entry =>
      entry.kind === 'committed'
        ? productService.matchesQuery(entry.product, normalizedQuery)
        : entry.productId.toLowerCase().includes(normalizedQuery),
    );
  }, [interacted, normalizedQuery]);

  const openProduct = (productId: string) => {
    navigate({ to: '/settings/privacy/apps/$productId', params: { productId } });
  };

  const renderList = () => {
    if (!fulfilled && !error) {
      return (
        <div aria-busy="true">
          <SettingsSection layout="list">
            <List.Root>
              <ProductListRowSkeleton />
              <ProductListRowSkeleton />
              <ProductListRowSkeleton />
            </List.Root>
          </SettingsSection>
        </div>
      );
    }

    if (filtered.length > 0) {
      return (
        <SettingsSection layout="list">
          <List.Root>
            {filtered.map(entry => {
              const productId = entry.kind === 'committed' ? entry.product.baseName : entry.productId;

              return (
                <ProductListRow
                  key={productId}
                  productId={productId}
                  product={entry.kind === 'committed' ? entry.product : null}
                  onClick={() => openProduct(productId)}
                />
              );
            })}
          </List.Root>
        </SettingsSection>
      );
    }

    if (trimmedQuery) {
      return (
        <SettingsSection layout="list">
          <List.Root>
            <EmptyState
              icon={<SearchIcon />}
              title={t('feature.productSettings.noMatch', { query: trimmedQuery })}
              action={
                <Button variant="ghost" size="sm" onClick={() => setQuery('')}>
                  {t('feature.productSettings.clearSearch')}
                </Button>
              }
            />
          </List.Root>
        </SettingsSection>
      );
    }

    return null;
  };

  return (
    <SettingsList title={t('feature.productSettings.title')} description={t('feature.productSettings.subtitle')}>
      <div className="flex flex-col gap-6">
        <Input
          type="search"
          value={query}
          leading={<SearchIcon />}
          placeholder={t('feature.productSettings.searchPlaceholder', { tld })}
          aria-label={t('feature.productSettings.searchAriaLabel', { tld })}
          onChange={event => setQuery(event.target.value)}
        />

        {renderList()}
      </div>
    </SettingsList>
  );
};
