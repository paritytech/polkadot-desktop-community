import { type RenderContext } from '@parity/truapi';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Subject } from 'rxjs';

import { Button, IconButton, toast } from '@/shared/components';
import { CaretsToAxisDashedHorizontalIcon, LoaderCircleIcon, RotateCwIcon, TrashIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { nonNullable } from '@/shared/utils';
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
import { PocketStaticFace } from './PocketStaticFace';

type FaceStatus = 'pending' | RenderStatus['status'];

const EMPTY_PAYLOAD = new Uint8Array();

type FaceProps = {
  productId: string;
  cardId: string;
  side: PocketCardSide;
  onStatusChange: (status: FaceStatus) => void;
};

const CardFace = ({ productId, cardId, side, onStatusChange }: FaceProps) => {
  const { t } = useTranslation();
  const [status, setStatus] = useState<FaceStatus>('pending');
  const [attempt, setAttempt] = useState(0);
  const { data: kept } = useKeptPocketFace({ productId, cardId, side });
  const faces = useRef<Subject<RendererTreeNode> | null>(null);

  // Reported on mount too, so a face remounted by a turn starts its side as pending.
  useEffect(() => onStatusChange(status), [status, onStatusChange]);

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

  const keepFace = useCallback((face: RendererTreeNode) => faces.current?.next(face), []);

  const context = useMemo<RenderContext>(
    () => (side === 'front' ? { tag: 'PocketCard', value: { cardId } } : { tag: 'PocketCardBack', value: { cardId } }),
    [side, cardId],
  );

  const handleStatusChange = useCallback(
    (event: RenderStatus) => {
      setStatus(event.status);
      if (event.status === 'drawn') keepFace(event.node);
    },
    [keepFace],
  );

  const handleRetry = () => {
    setAttempt(current => current + 1);
    setStatus('pending');
  };

  return (
    <>
      <ProductRenderedBody
        key={attempt}
        productId={productId}
        context={context}
        payload={EMPTY_PAYLOAD}
        theme={POCKET_CARD_THEME}
        onStatusChange={handleStatusChange}
      />
      {/* The kept face and the failure message cover the body instead of replacing it: the body must be on screen to subscribe. */}
      {status !== 'drawn' && kept && (
        <div className="bg-ds-bg-surface-container">
          <PocketStaticFace productId={productId} face={kept} />
        </div>
      )}
      {status === 'failed' && kept && (
        <div className="absolute end-2 top-2">
          <IconButton size="sm" label={t('feature.pocket.card.retry')} onClick={handleRetry}>
            <RotateCwIcon />
          </IconButton>
        </div>
      )}
      {status === 'failed' && !kept && (
        <div className="flex flex-col items-center justify-center gap-3 p-4 text-center">
          <span className="text-sm text-ds-fg-secondary">{t('feature.pocket.card.drawFailed')}</span>
          <Button size="sm" onClick={handleRetry}>
            {t('feature.pocket.card.retry')}
          </Button>
        </div>
      )}
    </>
  );
};

type FallbackProps = PocketFaceKey & {
  pending: boolean;
  failed: boolean;
};

const FrameFallback = ({ productId, cardId, side, pending, failed }: FallbackProps) => {
  const { t } = useTranslation();
  const { data: kept } = useKeptPocketFace({ productId, cardId, side });

  if ((pending || failed) && kept) {
    return <PocketStaticFace productId={productId} face={kept} />;
  }

  if (pending) return null;

  return (
    <div className="flex items-center justify-center p-4 text-center text-sm text-ds-fg-secondary">
      {failed ? t('feature.pocket.card.loadFailed') : t('feature.pocket.card.unavailable')}
    </div>
  );
};

export const PocketCardItem = memo(({ entry }: { entry: PocketCardEntry }) => {
  const { t } = useTranslation();
  const { data: product, pending: productPending, error: productError } = useDisplayedProduct(entry.productId);
  const removeCard = useRemovePocketCard();
  const [side, setSide] = useState<PocketCardSide>('front');
  const [confirming, setConfirming] = useState(false);
  const [faceStatus, setFaceStatus] = useState<FaceStatus>('pending');

  const definition = useMemo(
    () => pocketService.cardDefinitionOf(product?.executables.worker ?? null, entry.cardId),
    [product, entry.cardId],
  );

  const title = definition?.title ?? entry.cardId;
  const loading = productPending || (definition !== null && faceStatus === 'pending');
  // A removal that succeeded keeps the buttons disabled until the live collection drops the card and unmounts it.
  const removing = removeCard.status === 'pending' || removeCard.status === 'success';

  const handleTurn = () => setSide(current => (current === 'front' ? 'back' : 'front'));

  const handleRemove = () => {
    const { productId, cardId } = entry;

    removeCard.run({ productId, cardId }).subscribe({
      error: (error: unknown) => {
        console.warn('[pocket] remove failed', { productId, cardId, error });
        setConfirming(false);
        toast.error({ title: t('feature.pocket.card.removeFailed') });
      },
    });
  };

  return (
    <div className="flex flex-col gap-1" data-testid={TEST_IDS.pocketCard}>
      <div className="flex h-control items-center gap-1">
        {confirming ? (
          <>
            <span className="min-w-0 flex-1 truncate text-sm text-fg-primary">{t('feature.pocket.card.removeQuestion')}</span>
            <Button size="sm" disabled={removing} onClick={() => setConfirming(false)}>
              {t('feature.pocket.card.cancel')}
            </Button>
            <Button size="sm" variant="danger" disabled={removing} onClick={handleRemove}>
              {t('feature.pocket.card.confirmRemove')}
            </Button>
          </>
        ) : (
          <>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span className="min-w-0 truncate text-sm font-medium text-fg-primary">{title}</span>
              {loading ? <LoaderCircleIcon className="size-4 shrink-0 animate-spin text-fg-tertiary" /> : null}
            </div>
            {definition?.back ? (
              <IconButton size="sm" label={t('feature.pocket.card.turn')} onClick={handleTurn}>
                <CaretsToAxisDashedHorizontalIcon />
              </IconButton>
            ) : null}
            <IconButton size="sm" label={t('feature.pocket.card.remove')} onClick={() => setConfirming(true)}>
              <TrashIcon />
            </IconButton>
          </>
        )}
      </div>
      <PocketCardFrame>
        {definition ? (
          <CardFace key={side} productId={entry.productId} cardId={entry.cardId} side={side} onStatusChange={setFaceStatus} />
        ) : (
          <FrameFallback
            productId={entry.productId}
            cardId={entry.cardId}
            side={side}
            pending={productPending}
            failed={nonNullable(productError)}
          />
        )}
      </PocketCardFrame>
    </div>
  );
});
