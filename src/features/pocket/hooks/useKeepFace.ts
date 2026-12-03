import { useCallback, useEffect, useRef } from 'react';
import { Subject } from 'rxjs';

import { type PocketFaceKey, pocketUseCase } from '@/domains/product';
import { type RendererTreeNode } from '@/widgets/RendererTree';

export function useKeepFace({ productId, cardId, side }: PocketFaceKey): (face: RendererTreeNode) => void {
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

  return useCallback((face: RendererTreeNode) => faces.current?.next(face), []);
}
