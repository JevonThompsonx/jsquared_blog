import type { TripDisplay } from "@/lib/travel/display";

export const OFFLINE_TRIP_DB_NAME = "j2-travel-offline";
export const OFFLINE_TRIP_STORE = "trips";
const DB_VERSION = 1;

export type CachedTrip = {
  slug: string;
  collectionId: string;
  fetchedAt: string;
  trip: TripDisplay;
};

function openTripCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(OFFLINE_TRIP_DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(OFFLINE_TRIP_STORE)) {
        db.createObjectStore(OFFLINE_TRIP_STORE, { keyPath: "slug" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => void,
  read: () => T,
): Promise<T | null> {
  return openTripCacheDb().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) {
          resolve(null);
          return;
        }

        let settled = false;
        const finish = (value: T | null) => {
          if (settled) return;
          settled = true;
          db.close();
          resolve(value);
        };

        try {
          const transaction = db.transaction(OFFLINE_TRIP_STORE, mode);
          const store = transaction.objectStore(OFFLINE_TRIP_STORE);
          operation(store);
          transaction.oncomplete = () => finish(read());
          transaction.onerror = () => finish(null);
          transaction.onabort = () => finish(null);
        } catch {
          finish(null);
        }
      }),
  );
}

export async function saveCachedTrip(entry: CachedTrip): Promise<void> {
  await runTransaction(
    "readwrite",
    (store) => {
      store.put(entry);
    },
    () => undefined,
  );
}

export async function getCachedTrip(slug: string): Promise<CachedTrip | null> {
  let result: CachedTrip | null = null;
  await runTransaction(
    "readonly",
    (store) => {
      const request = store.get(slug);
      request.onsuccess = () => {
        const value = request.result as CachedTrip | undefined;
        result = value ?? null;
      };
    },
    () => result,
  );
  return result;
}

export async function listCachedTrips(): Promise<CachedTrip[]> {
  let result: CachedTrip[] = [];
  await runTransaction(
    "readonly",
    (store) => {
      const request = store.getAll();
      request.onsuccess = () => {
        const values = request.result as CachedTrip[] | undefined;
        result = (values ?? [])
          .slice()
          .sort((a, b) => b.fetchedAt.localeCompare(a.fetchedAt));
      };
    },
    () => result,
  );
  return result;
}

export async function clearOfflineTripCache(): Promise<void> {
  await runTransaction(
    "readwrite",
    (store) => {
      store.clear();
    },
    () => undefined,
  );
}
