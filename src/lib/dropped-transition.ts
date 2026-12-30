/**
 * The browser drops a page transition when its tab is hidden or its window is resized meanwhile; the page itself is there.
 * React handles that, except in its script that puts streamed parts of a page in place: that error has no one to catch it.
 * It can come before any file of the app has loaded, so this stands in the page itself, ahead of the streamed parts. There it
 * is also ahead of the error overlay of the development server: the window calls its listeners in the order they came.
 */
export const DROPPED_TRANSITION_SCRIPT = `addEventListener("unhandledrejection",function(e){var r=e.reason;if(r&&r.name==="InvalidStateError"&&/^Transition was aborted because of invalid state\\. (Document hidden|Viewport size changed)\\.?$/.test(r.message)){e.preventDefault();e.stopImmediatePropagation()}})`;
