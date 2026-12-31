/**
 * Only a source change can release the flight frame. The CMP gate and
 * explicit consent are checked independently at runtime.
 */
export const FLUG_INLINE_P2_RELEASE_AUTHORIZED = true as const
