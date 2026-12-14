type Listener = (() => void) | null;

type StoredRecord = Record<string, unknown>;

class FakeRequest {
  result: unknown = undefined;
  error: unknown = null;
  onsuccess: Listener = null;
  onerror: Listener = null;
  onupgradeneeded: Listener = null;
  onblocked: Listener = null;
}

class FakeObjectStore {
  constructor(
    private readonly data: Map<string, StoredRecord>,
    private readonly keyPath: string,
  ) {}

  put(value: StoredRecord) {
    const request = new FakeRequest();
    const key = String(value[this.keyPath]);
    this.data.set(key, structuredClone(value));
    queueMicrotask(() => {
      request.result = key;
      request.onsuccess?.();
    });
    return request;
  }

  get(key: string) {
    const request = new FakeRequest();
    const value = this.data.get(key);
    queueMicrotask(() => {
      request.result = value === undefined ? undefined : structuredClone(value);
      request.onsuccess?.();
    });
    return request;
  }

  getAll() {
    const request = new FakeRequest();
    const values = [...this.data.values()].map((value) =>
      structuredClone(value),
    );
    queueMicrotask(() => {
      request.result = values;
      request.onsuccess?.();
    });
    return request;
  }

  clear() {
    const request = new FakeRequest();
    this.data.clear();
    queueMicrotask(() => {
      request.result = undefined;
      request.onsuccess?.();
    });
    return request;
  }
}

class FakeTransaction {
  oncomplete: Listener = null;
  onerror: Listener = null;
  onabort: Listener = null;
  private pending = 0;
  private completed = false;

  constructor(private readonly store: FakeObjectStore) {}

  objectStore(_name: string) {
    return {
      put: (value: StoredRecord) => this.track(this.store.put(value)),
      get: (key: string) => this.track(this.store.get(key)),
      getAll: () => this.track(this.store.getAll()),
      clear: () => this.track(this.store.clear()),
    };
  }

  private track(request: FakeRequest) {
    this.pending += 1;
    const finish = () => {
      this.pending -= 1;
      if (this.pending === 0 && !this.completed) {
        this.completed = true;
        queueMicrotask(() => this.oncomplete?.());
      }
    };
    queueMicrotask(() => {
      queueMicrotask(finish);
    });
    return request;
  }
}

class FakeDatabase {
  private readonly stores = new Map<string, Map<string, StoredRecord>>();
  private readonly keyPaths = new Map<string, string>();

  get objectStoreNames() {
    const names = [...this.stores.keys()];
    return {
      contains: (name: string) => names.includes(name),
    };
  }

  createObjectStore(name: string, options: { keyPath: string }) {
    if (!this.stores.has(name)) {
      this.stores.set(name, new Map());
      this.keyPaths.set(name, options.keyPath);
    }
    return new FakeObjectStore(this.stores.get(name)!, options.keyPath);
  }

  transaction(name: string) {
    const data = this.stores.get(name);
    if (!data) throw new Error(`missing store ${name}`);
    const keyPath = this.keyPaths.get(name) ?? "slug";
    return new FakeTransaction(new FakeObjectStore(data, keyPath));
  }

  close() {}
}

export class FakeIndexedDB {
  private readonly databases = new Map<string, FakeDatabase>();

  open(name: string) {
    const request = new FakeRequest();
    queueMicrotask(() => {
      let db = this.databases.get(name);
      const isNew = !db;
      if (!db) {
        db = new FakeDatabase();
        this.databases.set(name, db);
      }
      request.result = db;
      if (isNew) request.onupgradeneeded?.();
      request.onsuccess?.();
    });
    return request;
  }
}
