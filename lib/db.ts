import { openDB, DBSchema, IDBPDatabase } from 'idb';

interface ReaderDB extends DBSchema {
    images: {
        key: string; // `${bookId}_${imageId}`
        value: {
            key: string; // primary key (matches keyPath)
            bookId: string;
            imageId: string;
            data: string; // base64 data URL
            createdAt: number;
        };
        indexes: { 'by-book': string };
    };
}

let dbPromise: Promise<IDBPDatabase<ReaderDB>> | null = null;

function getDB() {
    if (!dbPromise) {
        dbPromise = openDB<ReaderDB>('reread-reader-db', 1, {
            upgrade(db) {
                const store = db.createObjectStore('images', { keyPath: 'key' });
                store.createIndex('by-book', 'bookId');
            },
        });
    }
    return dbPromise;
}

export async function saveBookImages(bookId: string, images: Map<string, string> | Record<string, string>) {
    const db = await getDB();
    const tx = db.transaction('images', 'readwrite');
    const store = tx.store;

    const entries = images instanceof Map ? images.entries() : Object.entries(images);

    for (const [imageId, data] of entries) {
        await store.put({
            key: `${bookId}_${imageId}`,
            bookId,
            imageId,
            data,
            createdAt: Date.now(),
        });
    }

    await tx.done;
    console.log(`[DB] Saved ${Object.keys(images).length || (images as Map<any, any>).size} images to IndexedDB for book ${bookId}`);
}

export async function getBookImage(bookId: string, imageId: string): Promise<string | null> {
    const db = await getDB();
    const res = await db.get('images', `${bookId}_${imageId}`);
    return res ? res.data : null;
}

export async function deleteBookImages(bookId: string) {
    const db = await getDB();
    const tx = db.transaction('images', 'readwrite');
    const index = tx.store.index('by-book');
    let cursor = await index.openCursor(IDBKeyRange.only(bookId));

    while (cursor) {
        await cursor.delete();
        cursor = await cursor.continue();
    }

    await tx.done;
}
