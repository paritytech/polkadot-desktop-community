import { type RenderContext } from '@parity/truapi';
import { type ReactNode, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Subject } from 'rxjs';

import { Button, IconButton, toast } from '@/shared/components';
import { RotateCwIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import {
  type PocketCardEntry,
  type PocketCardSide,
  type PocketFaceKey,
  pocketService,
  pocketUseCase,
  useDisplayedProduct,
  useKeptPocketFace,
  useRemovePocketCard,
} from '@/domains/product';
import { ProductRenderedBody } from '@/widgets/ProductRenderedBody';
import { type RenderStatus, type RendererTreeNode } from '@/widgets/RendererTree';
import { POCKET_CARD_THEME } from '../constants';

import { PocketCardFrame } from './PocketCardFrame';
import { PocketCardRail } from './PocketCardRail';
import { PocketStaticFace } from './PocketStaticFace';

type FaceStatus = 'pending' | RenderStatus['status'];

// What the card shows: its live face's status, or, while there is no live face, why not.
type CardStatus = FaceStatus | 'loadFailed' | 'unavailable';

const EMPTY_PAYLOAD = new Uint8Array();

type LiveFaceProps = PocketFaceKey & {
  readOnly: boolean;
  onStatusChange: (status: FaceStatus) => void;
};

// The side drawn by the product's worker. Every face it draws is kept, so the card has a face to show while it loads.
const LiveFace = ({ productId, cardId, side, readOnly, onStatusChange }: LiveFaceProps) => {
  const faces = useRef<Subject<RendererTreeNode> | null>(null);

  useEffect(() => {
    const subject = new Subject<RendererTreeNode>();
    faces.current = subject;
    pocketUseCase.keepFaces({ productId, cardId, side }, subject).subscribe();

    return () => {
      faces.current = null;
      // Completing rather than unsubscribing lets the write subscription finish, so the pending face is still written
      // after the face unmounts.
      subject.complete();
    };
  }, [productId, cardId, side]);

  const context = useMemo<RenderContext>(
    () => (side === 'front' ? { tag: 'PocketCard', value: { cardId } } : { tag: 'PocketCardBack', value: { cardId } }),
    [side, cardId],
  );

  const handleStatusChange = useCallback(
    (event: RenderStatus) => {
      if (event.status === 'drawn') faces.current?.next(event.node);
      onStatusChange(event.status);
    },
    [onStatusChange],
  );

  return (
    <ProductRenderedBody
      productId={productId}
      context={context}
      payload={EMPTY_PAYLOAD}
      theme={POCKET_CARD_THEME}
      readOnly={readOnly}
      onStatusChange={handleStatusChange}
    />
  );
};

type MessageProps = {
  text: string;
  children?: ReactNode;
};

// A message that covers the card's face, with the actions it offers below it.
const CardMessage = ({ text, children }: MessageProps) => (
  <div className="relative z-10 flex flex-col items-center justify-center gap-3 bg-ds-bg-surface-container p-4 text-center">
    <span className="text-sm text-ds-fg-secondary">{text}</span>
    {children}
  </div>
);

type Props = {
  entry: PocketCardEntry;
  /** Draws the card alone, without its rail, for a surface that shows the collection without acting on it. */
  readOnly?: boolean;
};

export const PocketCardItem = memo(({ entry, readOnly = false }: Props) => {
  const { productId, cardId } = entry;
  const { t } = useTranslation();
  const { data: product, pending: productPending, error: productError } = useDisplayedProduct(productId);
  const removeCard = useRemovePocketCard();
  const [side, setSide] = useState<PocketCardSide>('front');
  const [attempt, setAttempt] = useState(0);
  const [faceStatus, setFaceStatus] = useState<FaceStatus>('pending');
  const [confirming, setConfirming] = useState(false);
  const { data: kept } = useKeptPocketFace({ productId, cardId, side });

  const definition = useMemo(
    () => pocketService.cardDefinitionOf(product?.executables.worker ?? null, cardId),
    [product, cardId],
  );

  const status: CardStatus = definition ? faceStatus : productPending ? 'pending' : productError ? 'loadFailed' : 'unavailable';
  const title = definition?.title ?? cardId;
  // A removal that succeeded keeps the buttons disabled until the live collection drops the card and unmounts it.
  const removing = removeCard.status === 'pending' || removeCard.status === 'success';

  // Turning and retrying both draw a new live face, which starts pending.
  const drawAgain = () => {
    setFaceStatus('pending');
    setAttempt(current => current + 1);
  };

  const handleTurn = () => {
    setSide(current => (current === 'front' ? 'back' : 'front'));
    drawAgain();
  };

  const handleRemove = () => {
    removeCard.run({ productId, cardId }).subscribe({
      error: (error: unknown) => {
        console.warn('[pocket] remove failed', { productId, cardId, error });
        setConfirming(false);
        toast.error({ title: t('feature.pocket.card.removeFailed') });
      },
    });
  };

  return (
    <div role="group" aria-label={title} className="flex gap-1" data-testid={TEST_IDS.pocketCard}>
      <div className="min-w-0 flex-1">
        <PocketCardFrame>
          {definition ? (
            <LiveFace
              key={attempt}
              productId={productId}
              cardId={cardId}
              side={side}
              readOnly={readOnly}
              onStatusChange={setFaceStatus}
            />
          ) : null}
          {/* The kept face covers the live face instead of replacing it: the live face must be on screen to subscribe. */}
          {kept && status !== 'drawn' && status !== 'unavailable' ? (
            <div className="bg-ds-bg-surface-container">
              <PocketStaticFace productId={productId} face={kept} readOnly={readOnly} />
            </div>
          ) : null}
          {status === 'failed' && kept ? (
            <div className="absolute end-2 top-2">
              <IconButton size="sm" label={t('feature.pocket.card.retry')} onClick={drawAgain}>
                <RotateCwIcon />
              </IconButton>
            </div>
          ) : null}
          {status === 'failed' && !kept ? (
            <CardMessage text={t('feature.pocket.card.drawFailed')}>
              <Button size="sm" onClick={drawAgain}>
                {t('feature.pocket.card.retry')}
              </Button>
            </CardMessage>
          ) : null}
          {status === 'loadFailed' && !kept ? <CardMessage text={t('feature.pocket.card.loadFailed')} /> : null}
          {status === 'unavailable' ? <CardMessage text={t('feature.pocket.card.unavailable')} /> : null}
          {confirming ? (
            <CardMessage text={t('feature.pocket.card.removeQuestion')}>
              <div className="flex gap-2">
                <Button size="sm" disabled={removing} onClick={() => setConfirming(false)}>
                  {t('feature.pocket.card.cancel')}
                </Button>
                <Button size="sm" variant="danger" disabled={removing} onClick={handleRemove}>
                  {t('feature.pocket.card.confirmRemove')}
                </Button>
              </div>
            </CardMessage>
          ) : null}
        </PocketCardFrame>
      </div>
      {readOnly ? null : (
        <PocketCardRail
          productId={productId}
          product={product}
          loading={status === 'pending'}
          removing={removing}
          onTurn={definition?.back ? handleTurn : undefined}
          onRemove={() => setConfirming(true)}
        />
      )}
    </div>
  );
});
