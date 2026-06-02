/** Background -> content: show the overlay with this phrase to retype. */
export interface ShowOverlayMessage {
  type: "SHOW_OVERLAY";
  phrase: string;
}

/** Background -> content: remove the overlay (no longer blocked). */
export interface HideOverlayMessage {
  type: "HIDE_OVERLAY";
}

/** Content -> background: user typed the phrase correctly; unlock this tab. */
export interface UnlockMessage {
  type: "UNLOCK";
}

export type BackgroundMessage = ShowOverlayMessage | HideOverlayMessage;
export type ContentMessage = UnlockMessage;
