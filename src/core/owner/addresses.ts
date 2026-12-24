/** CC-25 — THE ADDRESS OF A CONVERSATION, written here and nowhere else. */
export const conversationUrl = (conversationId: string, before?: string | null): string =>
  `/app/inbox/${encodeURIComponent(conversationId)}${before ? `?before=${encodeURIComponent(before)}` : ''}#latest`;
