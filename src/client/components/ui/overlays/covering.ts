import { createContext, useCallback, useContext, useEffect, useState } from "react";

export const CoverContext = createContext<((by: 1 | -1) => void) | null>(null);

/**
 * For a sheet or dialog: whether a sheet opened from inside it is showing,
 * and the context to give its content. The covered one stays mounted, so
 * what was typed in it is still there when it comes back.
 */
export function useCoverable() {
  const [covers, setCovers] = useState(0);
  const cover = useCallback((by: 1 | -1) => setCovers((count) => count + by), []);
  return { covered: covers > 0, cover };
}

/**
 * A sheet opened from inside another sheet or dialog takes its place while it
 * shows, rather than stacking on it. Returns whether there is one to cover.
 */
export function useCoverParent(showing: boolean): boolean {
  const cover = useContext(CoverContext);
  useEffect(() => {
    if (!cover || !showing) {
      return undefined;
    }
    cover(1);
    return () => cover(-1);
  }, [cover, showing]);
  return cover !== null;
}
