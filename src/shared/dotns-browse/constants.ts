// The storage layout of the dotNS contracts this library reads, the same on every deployment.
export const SLOTS = {
  /** Registry: the address of the protocol registry. */
  REGISTRY_PROTOCOL_REGISTRY: 1,
  /** Protocol registry: `mapping(bytes32 name => address)` of every dotNS contract. */
  PROTOCOL_REGISTRY_ADDRESSES: 0,
  /** StoreFactory: the array of every label store, in creation order. */
  STORE_FACTORY_LABEL_STORES: 5,
  /** LabelStore: `mapping(bytes32 labelhash => string name)` of its entries. */
  LABEL_STORE_LABELS: 2,
  /** LabelStore: the array of its entries' labelhashes, in the order they were stored. */
  LABEL_STORE_LABEL_LIST: 3,
  /** Content resolver: `mapping(bytes32 node => bytes contenthash)`. */
  CONTENTHASH: 0,
  /** Content resolver: `mapping(bytes32 node => mapping(string key => string value))`. */
  TEXT_RECORDS: 1,
} as const;

// The names the protocol registry lists contracts under.
export const STORE_FACTORY_NAME = 'storeFactory';
export const CONTENT_RESOLVER_NAME = 'contentResolver';

// The text record of a product's root manifest, on its base name.
export const ROOT_MANIFEST_KEY = 'manifest';
