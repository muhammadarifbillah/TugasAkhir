"use client";

import { useState, useTransition } from "react";

/**
 * After a cancel only the server knows whether the turn was stored already: it is while more recommendations are asked for.
 * So the page is fetched again first, and `settle` runs on what it holds then. Until that, `settling` is true.
 */
export function useCancelledTurn<Turn>(refresh: () => void, settle: (turn: Turn) => void) {
  const [turn, setTurn] = useState<{ turn: Turn } | null>(null);
  const [refreshing, startRefresh] = useTransition();
  if (turn && !refreshing) {
    setTurn(null);
    settle(turn.turn);
  }
  return {
    settling: turn !== null,
    cancelled(cancelledTurn: Turn) {
      setTurn({ turn: cancelledTurn });
      startRefresh(refresh);
    },
  };
}
