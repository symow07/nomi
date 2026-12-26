/** Pin the production template lookup so the wiring test catches a disconnected send gate. */
export const TEMPLATE_ENTRY_POINT = {
  file: 'src/db/channels.ts',
  symbol: 'channelStore.load',
  field: 'template',
  /** No longer a literal — resolved from META_TEMPLATE_NAMES + provider state. */
  source: 'templateState(TemplateFacts)',
} as const;
