import { describe, expect, it } from 'vitest';

import { type Product } from '../product/types';

import { MANIFEST_RECHECK_AFTER_MS } from './constants';
import { type NameListRow } from './schemas';
import { catalogService } from './service';

const NOW = 1_700_000_000_000;

const manifestText = (displayName: string) =>
  JSON.stringify({ $v: 1, displayName, description: `${displayName} app`, icon: { cid: `cid-${displayName}`, format: 'png' } });

const row = (overrides: Partial<NameListRow>): NameListRow => ({ ...catalogService.emptyNameList('row'), ...overrides });

const listedRow = (manifests: NameListRow['manifests']): NameListRow =>
  row({
    nameList: {
      stores: [],
      labels: ['alice', 'bob', 'carol'],
      kinds: { widget: { listed: ['alice', 'bob', 'carol'], pending: [] } },
    },
    manifests,
  });

describe('catalogService', () => {
  it('lists the labels of the kind that carry a valid root manifest, in the order they were found', () => {
    // Given: alice valid, bob unread, carol with a manifest that does not parse
    const nameList = listedRow({
      alice: { text: manifestText('Alice'), readAt: NOW },
      carol: { text: '{"displayName":1}', readAt: NOW },
    });

    // When
    const listings = catalogService.listingsOf(nameList, 'widget', '.paseo');

    // Then
    expect(listings).toEqual([
      {
        baseName: 'alice.paseo',
        manifest: { $v: 1, displayName: 'Alice', description: 'Alice app', icon: { cid: 'cid-Alice', format: 'png' } },
      },
    ]);
  });

  it('lists nothing for a kind the name list never checked', () => {
    expect(
      catalogService.listingsOf(listedRow({ alice: { text: manifestText('Alice'), readAt: NOW } }), 'app', '.paseo'),
    ).toEqual([]);
  });

  it('finds the labels whose manifest was never read, a missing one included', () => {
    // Given: alice read, bob read with no manifest on chain, carol never read
    const nameList = listedRow({ alice: { text: manifestText('Alice'), readAt: NOW }, bob: { text: null, readAt: NOW } });

    expect(catalogService.unreadManifestLabels(nameList, 'widget')).toEqual(['carol']);
  });

  it('finds the labels whose manifest was read over a day ago, or never', () => {
    const nameList = listedRow({
      alice: { text: manifestText('Alice'), readAt: NOW - MANIFEST_RECHECK_AFTER_MS - 1 },
      bob: { text: null, readAt: NOW - 1000 },
    });

    expect(catalogService.staleManifestLabels(nameList, 'widget', NOW)).toEqual(['alice', 'carol']);
  });

  it('stores the read manifests over the earlier ones, keeping the rest', () => {
    const nameList = listedRow({ alice: { text: null, readAt: 1 }, bob: { text: manifestText('Bob'), readAt: 1 } });

    const next = catalogService.withManifests(nameList, new Map([['alice', manifestText('Alice')]]), NOW);

    expect(next.manifests).toEqual({
      alice: { text: manifestText('Alice'), readAt: NOW },
      bob: { text: manifestText('Bob'), readAt: 1 },
    });
  });

  it('keys the name list by chain and Registry, whatever the case of its address', () => {
    const environment = { dotnsChain: { chainId: 'paseo' }, dotnsRegistryContract: '0xABCD' };
    expect(catalogService.nameListIdOf(environment)).toBe('paseo:0xabcd');
  });

  it("takes the listing's name, and its description and icon where the stored product lacks them", () => {
    // Given: a stored product with a name but no description or icon
    const stored: Product = {
      baseName: 'alice.paseo',
      displayName: 'Stored',
      description: ' ',
      icon: { cid: '', format: 'png' },
      executables: {},
    };
    const [listing] = catalogService.listingsOf(
      listedRow({ alice: { text: manifestText('Alice'), readAt: NOW } }),
      'widget',
      '.paseo',
    );

    // When
    const product = catalogService.enrichProductWithListing(stored, listing);

    // Then
    expect(product).toMatchObject({ displayName: 'Alice', description: 'Alice app', icon: { cid: 'cid-Alice', format: 'png' } });
  });
});
