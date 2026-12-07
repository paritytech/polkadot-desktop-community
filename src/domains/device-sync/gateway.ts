import { type ExpiryAllocator, type StatementProver, type StatementStoreAdapter } from '@novasamatech/statement-store';
import { Observable } from 'rxjs';

import { signAndSubmitStatement } from '@/shared/statement-store';

type PostStatementParams = {
  statementStore: StatementStoreAdapter;
  prover: StatementProver;
  allocator: ExpiryAllocator;
  topic: Uint8Array;
  data: Uint8Array;
  channel: Uint8Array;
};

async function postStatement(params: PostStatementParams): Promise<void> {
  const { statementStore, prover, allocator, topic, data, channel } = params;
  await signAndSubmitStatement({
    statementStore,
    prover,
    allocator,
    channel,
    topics: topic,
    data,
    logTag: 'device-sync',
  });
}

function subscribeStatementTopic(
  statementStore: StatementStoreAdapter,
  topic: Uint8Array,
): Observable<{ topic: Uint8Array; data: Uint8Array }> {
  return new Observable(subscriber =>
    statementStore.subscribeStatements({ matchAll: [topic] }, page => {
      for (const statement of page.statements) {
        if (statement.data) subscriber.next({ topic, data: statement.data });
      }
    }),
  );
}

export const deviceSyncGateway = { postStatement, subscribeStatementTopic };
