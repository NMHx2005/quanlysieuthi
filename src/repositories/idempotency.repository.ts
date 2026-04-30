import type { ClientSession } from 'mongoose';

import {
  IdempotencyRecordModel,
  type IdempotencyRecordDocument,
  type IdempotencyOperation,
} from '../models/IdempotencyRecord.model';

export async function findByKeyAndOperation(
  key: string,
  operation: IdempotencyOperation,
  session?: ClientSession | null
): Promise<IdempotencyRecordDocument | null> {
  return IdempotencyRecordModel.findOne({ key, operation })
    .session(session ?? null)
    .exec();
}

export async function createIdempotencyRecord(
  input: { key: string; operation: IdempotencyOperation; orderId: string },
  session?: ClientSession | null
): Promise<IdempotencyRecordDocument> {
  const docs = await IdempotencyRecordModel.create(
    [
      {
        key: input.key,
        operation: input.operation,
        orderId: input.orderId,
      },
    ],
    { session: session ?? undefined }
  );
  return docs[0]!;
}
