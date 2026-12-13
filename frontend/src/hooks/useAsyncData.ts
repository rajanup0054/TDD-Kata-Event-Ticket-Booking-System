import { type DependencyList, useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage } from "../api/getErrorMessage";

export interface AsyncData<T> {
  /** The last successful result. It stays in place while a reload runs. */
  data: T | undefined;
  error: string | null;
  loading: boolean;
  reload(): void;
}

// Runs `load` on mount, whenever `deps` change and on reload(). A result that
// arrives after a newer request started (or after unmount) is ignored.
export function useAsyncData<T>(
  load: () => Promise<T>,
  deps: DependencyList,
  fallbackMessage?: string,
): AsyncData<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloads, setReloads] = useState(0);

  // The latest closure is read when the effect runs, so callers need not memoise it.
  const latestLoad = useRef(load);
  latestLoad.current = load;

  useEffect(() => {
    let isCurrent = true;
    setLoading(true);
    setError(null);
    // The wrapper also turns a synchronous throw into a rejection.
    new Promise<T>((resolve) => resolve(latestLoad.current())).then(
      (result) => {
        if (isCurrent) {
          setData(result);
          setLoading(false);
        }
      },
      (failure: unknown) => {
        if (isCurrent) {
          setError(getErrorMessage(failure, fallbackMessage));
          setLoading(false);
        }
      },
    );
    return () => {
      isCurrent = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deps are supplied by the caller
  }, [...deps, reloads]);

  const reload = useCallback(() => setReloads((count) => count + 1), []);

  return { data, error, loading, reload };
}