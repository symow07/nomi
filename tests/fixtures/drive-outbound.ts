import { prepareConversationOutbound, callProvider, finishConversationOutbound, type DriveEffect } from '../../src/outbound/worker.js';

/** The whole tick in one go — for a caller that owns ONE store (the tests, and anything in-memory). The
 * production drive (`src/main.ts`) runs the same three steps with the provider call outside any transaction. */
export async function driveConversationOutbound(
  deps: Parameters<typeof prepareConversationOutbound>[0], conversationId: string,
): Promise<readonly DriveEffect[]> {
  const prepared = await prepareConversationOutbound(deps, conversationId);
  if (!prepared.send) return prepared.effects;
  const result = await callProvider(prepared.send);
  return [...prepared.effects, ...(await finishConversationOutbound(deps, prepared.send, result))];
}
