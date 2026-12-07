export type ClientProof = {
  clientId: string;
  challenge: string;
  /** Base64 of the 64-byte signature over the client proof message. */
  clientProof: string;
};
