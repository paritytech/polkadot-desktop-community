// @vitest-environment happy-dom

import { asProductId } from '@parity/truapi';
import { type PermissionDecision } from '@parity/truapi-host';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';
import { type ReviewModalProps, productRuntimeService } from '../service';

import { ProductReviewDialog } from './ProductReviewDialog';

// The dialog reads the product catalog and the chain list to name what is asking and
// where it executes; neither is what these tests are about.

const DEMO = asProductId('demo.dot');
const A = asProductId('a.dot');
const B = asProductId('b.dot');

const account = { dotNsIdentifier: DEMO, derivationIndex: { tag: 'Index' as const, value: 3 } };
const LEGACY_SIGNER = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';

function show(props: ReviewModalProps, onDecide: (decision: PermissionDecision) => void = vi.fn()) {
  render(
    <TranslationProvider>
      <ProductReviewDialog props={props} onDecide={onDecide} />
    </TranslationProvider>,
  );
}

describe('ProductReviewDialog', () => {
  // The point of the restoration: a transaction is not presented like a permission
  // prompt. It carries the call summary and a way into the raw payload.
  it('gives a transaction the review layout with a details pane', async () => {
    show({
      target: 'createTransaction',
      legacyAccount: false,
      review: {
        tag: 'Product',
        value: {
          payload: { signer: account, genesisHash: '0xaa', callData: '0xbb', extensions: [], txExtVersion: 0, contacts: [] },
        },
      },
    });

    // `findBy` flushes the product-account-address read settling inside `act`.
    expect(await screen.findByTestId(TEST_IDS.signReviewAccount)).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.signReviewNetwork)).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.signReviewMoreDetails)).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.signReviewContinueButton)).toBeInTheDocument();
  });

  // A chain the host cannot decode against must say so rather than show an empty summary.
  it('warns when the call could not be decoded', async () => {
    show({
      target: 'createTransaction',
      legacyAccount: false,
      review: {
        tag: 'Product',
        value: {
          payload: { signer: account, genesisHash: '0xaa', callData: '0xbb', extensions: [], txExtVersion: 0, contacts: [] },
        },
      },
    });

    expect(await screen.findByTestId(TEST_IDS.signReviewCustomChainWarning)).toBeInTheDocument();
  });

  it('shows the alias grant with its own dialog and warning', () => {
    show({
      target: 'accountAlias',
      review: {
        callingProductId: A,
        context: { productId: B, suffix: { tag: 'Index', value: 0 } },
        ringLocation: { chainId: '0xaa', junctions: [] },
      },
    });

    expect(screen.getByTestId(TEST_IDS.aliasPermissionDialog)).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.aliasPermissionAllow)).toBeInTheDocument();
  });

  it('shows the VRF transcript item by item', () => {
    show({
      target: 'signVrf',
      review: {
        callingProductId: A,
        request: { account, transcriptLabel: '0x01', items: [{ label: '0x02', value: '0x03' }] },
      },
    });

    expect(screen.getByTestId(TEST_IDS.signVrfDialog)).toBeInTheDocument();
    expect(screen.getByText('0x02')).toBeInTheDocument();
    expect(screen.getByText('0x03')).toBeInTheDocument();
  });

  it('lists every requested grant on the allowance dialog', () => {
    show({
      target: 'allowance',
      review: { callingProductId: DEMO, resources: [{ tag: 'AutoSigning' }, { tag: 'BulletinAllowance' }] },
    });

    expect(screen.getByTestId(TEST_IDS.allocationRequestDialog)).toBeInTheDocument();
    expect(screen.getByText('Sign on your behalf without asking each time')).toBeInTheDocument();
    expect(screen.getByText('Bulletin storage slot')).toBeInTheDocument();
  });

  // The reason the shell owns the single Dialog: the details pane is a content swap, so
  // the summary must be gone and the payload present without a second dialog mounting.
  it('swaps to the details pane and back inside one dialog', async () => {
    show({
      target: 'createTransaction',
      legacyAccount: false,
      review: {
        tag: 'Product',
        value: {
          payload: { signer: account, genesisHash: '0xaa', callData: '0xbb', extensions: [], txExtVersion: 0, contacts: [] },
        },
      },
    });

    // Let the product-account-address read settle before driving the pane swap.
    await screen.findByTestId(TEST_IDS.signReviewMoreDetails);
    const title = screen.getByTestId(TEST_IDS.signReviewCallTitle).textContent ?? '';
    expect(title).not.toBe('');
    await userEvent.click(screen.getByTestId(TEST_IDS.signReviewMoreDetails));

    expect(screen.getByRole('dialog', { name: title })).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.signReviewCallData)).toBeInTheDocument();
    expect(screen.queryByTestId(TEST_IDS.signReviewAccount)).not.toBeInTheDocument();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(screen.getByTestId(TEST_IDS.signReviewAccount)).toBeInTheDocument();
    expect(screen.queryByTestId(TEST_IDS.signReviewCallData)).not.toBeInTheDocument();
  });

  it('names the product account a legacy review signs with', async () => {
    const productAccount = { dotNsIdentifier: DEMO, derivationIndex: { tag: 'Index' as const, value: 0 } };

    show({
      target: 'signPayload',
      legacyAccount: true,
      review: {
        tag: 'LegacyAccount',
        value: {
          account: productAccount,
          request: {
            signer: LEGACY_SIGNER,
            payload: {
              blockHash: '0xcc',
              blockNumber: '0x01',
              era: '0x00',
              genesisHash: '0xaa',
              method: '0xbb',
              nonce: '0x00',
              specVersion: '0x01',
              tip: '0x00',
              transactionVersion: '0x01',
              signedExtensions: [],
              version: 4,
            },
          },
        },
      },
    });

    expect(await screen.findByTestId(TEST_IDS.requestProductHeader)).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.signReviewAccount)).toHaveTextContent(
      productRuntimeService.formatProductAccount(productAccount),
    );
  });

  // The identity is the user's own wallet account: no product to name, so the raw signer stays.
  it('keeps the raw signer on a legacy review the identity signs', async () => {
    show({
      target: 'signRaw',
      legacyAccount: true,
      review: {
        tag: 'LegacyAccount',
        value: {
          account: { tag: 'Identity' },
          request: { signer: LEGACY_SIGNER, payload: { tag: 'Bytes', value: { bytes: '0x01' } } },
          watermarked: true,
        },
      },
    });

    expect(await screen.findByTestId(TEST_IDS.signReviewAccount)).toHaveTextContent(LEGACY_SIGNER);
    expect(screen.queryByTestId(TEST_IDS.requestProductHeader)).not.toBeInTheDocument();
  });

  it('routes identity disclosure to the username dialog', () => {
    show({ target: 'identityDisclosure', review: { productId: DEMO } });

    expect(screen.getByTestId(TEST_IDS.identityDisclosureDialog)).toBeInTheDocument();
    expect(screen.getByText('Share your username with this app?')).toBeInTheDocument();
    expect(screen.queryByText(/rings|keys/i)).not.toBeInTheDocument();
  });

  it('answers a yes-or-no review with a one-shot decision', async () => {
    const onDecide = vi.fn();
    show({ target: 'productSubtree', review: { productId: DEMO } }, onDecide);

    await userEvent.click(await screen.findByTestId(TEST_IDS.productSubtreeAllow));

    expect(onDecide).toHaveBeenCalledWith('AllowOnce');
  });

  it('offers identity disclosure once or always', async () => {
    const onDecide = vi.fn();
    show({ target: 'identityDisclosure', review: { productId: DEMO } }, onDecide);

    const deny = await screen.findByTestId(TEST_IDS.productRequestDeny);
    const once = screen.getByTestId(TEST_IDS.identityDisclosureAllow);
    const always = screen.getByTestId(TEST_IDS.identityDisclosureAllowAlways);
    expect(once).toHaveTextContent('Allow Once');
    expect(always).toHaveTextContent('Always Allow');
    expect(deny.compareDocumentPosition(once) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(once.compareDocumentPosition(always) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await userEvent.click(always);

    expect(onDecide).toHaveBeenCalledWith('AllowAlways');
  });
});
