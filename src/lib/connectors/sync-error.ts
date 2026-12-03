import { fmt } from "@/lib/i18n/format";
import { vi, type ServerDictionary } from "@/lib/i18n/server-dictionaries/vi";

export type SyncErrorCode = keyof ServerDictionary["syncErrors"];
type Params = Record<string, string | number>;

const prefix = "i18n:";

/** A sync failure identified by code so it can be shown in the reader's language. */
export class SyncError extends Error {
  readonly code: SyncErrorCode;
  readonly params: Params;

  constructor(code: SyncErrorCode, params: Params = {}) {
    // The message stays readable in server logs; stored copies use encodeSyncError().
    super(fmt(vi.syncErrors[code], params));
    this.name = "SyncError";
    this.code = code;
    this.params = params;
  }
}

/** Serializes a failure for sync_state.last_error. Errors without a code keep their message. */
export function encodeSyncError(error: unknown, fallback: SyncErrorCode = "syncFailed") {
  if (error instanceof SyncError) return prefix + JSON.stringify([error.code, error.params]);
  return error instanceof Error ? error.message : prefix + JSON.stringify([fallback, {}]);
}

export function localizeSyncError(stored: string, text: ServerDictionary["syncErrors"]) {
  if (!stored.startsWith(prefix)) return stored;
  try {
    const [code, params] = JSON.parse(stored.slice(prefix.length)) as [SyncErrorCode, Params];
    return Object.hasOwn(text, code) ? fmt(text[code], params ?? {}) : stored;
  } catch {
    return stored;
  }
}
