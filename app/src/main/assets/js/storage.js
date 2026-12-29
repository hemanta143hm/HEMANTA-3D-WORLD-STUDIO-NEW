const DB_NAME = 'hemanta-world-studio-v1';
const DB_VERSION = 1;

function openDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);

        req.onupgradeneeded = () => {
            const db = req.result;
            ['assets', 'projects', 'settings'].forEach(store => {
                if (!db.objectStoreNames.contains(store)) {
                    db.createObjectStore(store, {
                        keyPath: store === 'settings' ? 'key' : 'id'
                    });
                }
            });
        };

        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('Database open failed'));
        req.onblocked = () => console.warn('IndexedDB upgrade is blocked by another connection');
    });
}

async function all(store) {
    const db = await openDB();

    return new Promise((resolve, reject) => {
        let result = [];
        let failed = false;

        const tx = db.transaction(store, 'readonly');
        const req = tx.objectStore(store).getAll();

        req.onsuccess = () => { result = req.result || []; };
        req.onerror = () => {
            failed = true;
            reject(req.error || new Error('Database read failed'));
        };

        tx.oncomplete = () => {
            db.close();
            if (!failed) resolve(result);
        };
        tx.onerror = () => {
            db.close();
            if (!failed) reject(tx.error || new Error('Database read transaction failed'));
        };
        tx.onabort = () => {
            db.close();
            if (!failed) reject(tx.error || new Error('Database read transaction aborted'));
        };
    });
}

async function put(store, value) {
    const db = await openDB();

    return new Promise((resolve, reject) => {
        let failed = false;
        const tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).put(value);

        tx.oncomplete = () => {
            db.close();
            if (!failed) resolve(value);
        };
        tx.onerror = () => {
            db.close();
            failed = true;
            reject(tx.error || new Error('Database write failed'));
        };
        tx.onabort = () => {
            db.close();
            failed = true;
            reject(tx.error || new Error('Database write aborted'));
        };
    });
}

async function remove(store, id) {
    const db = await openDB();

    return new Promise((resolve, reject) => {
        let failed = false;
        const tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).delete(id);

        tx.oncomplete = () => {
            db.close();
            if (!failed) resolve();
        };
        tx.onerror = () => {
            db.close();
            failed = true;
            reject(tx.error || new Error('Database delete failed'));
        };
        tx.onabort = () => {
            db.close();
            failed = true;
            reject(tx.error || new Error('Database delete aborted'));
        };
    });
}

window.HemantaStorage = { all, put, remove };
