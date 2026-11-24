import { useEffect, useState } from 'react';
import { Dictionary } from './boggle';

// The word list (public/words.txt, ~170k words) is fetched once per visit and
// then cached by the browser.
let loading: Promise<Dictionary> | null = null;
let loaded: Dictionary | null = null;

export function loadDictionary(): Promise<Dictionary> {
  if (!loading) {
    loading = fetch('/words.txt')
      .then((r) => {
        if (!r.ok) throw new Error(`Word list failed to load (${r.status})`);
        return r.text();
      })
      .then((text) => (loaded = Dictionary.fromText(text)))
      .catch((err) => {
        loading = null; // let the next caller retry
        throw err;
      });
  }
  return loading;
}

/** The dictionary, or null while it's loading. */
export function useDictionary(): Dictionary | null {
  const [dict, setDict] = useState<Dictionary | null>(loaded);
  useEffect(() => {
    if (dict) return;
    let cancelled = false;
    const attempt = (tries: number) =>
      loadDictionary()
        .then((d) => !cancelled && setDict(d))
        .catch(() => !cancelled && tries > 0 && setTimeout(() => attempt(tries - 1), 2000));
    attempt(5);
    return () => {
      cancelled = true;
    };
  }, [dict]);
  return dict;
}
