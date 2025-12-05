import type { CharacterProfile } from '@/types';

// ============================================================================
// IndexedDB Character Cache
// ============================================================================

const DB_NAME = 'ComicChatNecromancer';
const DB_VERSION = 1;
const STORE_NAME = 'characters';

/**
 * Initialize IndexedDB database
 */
function initDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    // Check if IndexedDB is available
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not available'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      reject(new Error(`Failed to open IndexedDB: ${request.error?.message}`));
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      // Create object store if it doesn't exist
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const objectStore = db.createObjectStore(STORE_NAME, { keyPath: 'userId' });
        
        // Create indexes for efficient querying
        objectStore.createIndex('username', 'username', { unique: false });
        objectStore.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
  });
}

/**
 * Store character profile in IndexedDB
 */
export async function cacheCharacter(profile: CharacterProfile): Promise<void> {
  try {
    const db = await initDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);

      // Add timestamp for cache management
      const cacheEntry = {
        ...profile,
        timestamp: Date.now(),
      };

      const request = store.put(cacheEntry);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(new Error(`Failed to cache character: ${request.error?.message}`));
      };

      transaction.oncomplete = () => {
        db.close();
      };
    });
  } catch (error) {
    console.error('Cache write error:', error);
    // Don't throw - caching is not critical
  }
}

/**
 * Retrieve character profile from IndexedDB
 */
export async function getCharacterFromCache(userId: string): Promise<CharacterProfile | null> {
  try {
    const db = await initDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(userId);

      request.onsuccess = () => {
        const result = request.result;
        
        if (result) {
          // Remove timestamp before returning
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { timestamp, ...profile } = result;
          resolve(profile as CharacterProfile);
        } else {
          resolve(null);
        }
      };

      request.onerror = () => {
        reject(new Error(`Failed to retrieve character: ${request.error?.message}`));
      };

      transaction.oncomplete = () => {
        db.close();
      };
    });
  } catch (error) {
    console.error('Cache read error:', error);
    return null; // Return null on error - cache miss
  }
}

/**
 * Get all cached characters
 */
export async function getAllCharacters(): Promise<CharacterProfile[]> {
  try {
    const db = await initDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const results = request.result || [];
        
        // Remove timestamps
        const profiles = results.map((result: CharacterProfile & { timestamp?: number }) => {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { timestamp, ...profile } = result;
          return profile;
        });
        
        resolve(profiles);
      };

      request.onerror = () => {
        reject(new Error(`Failed to retrieve characters: ${request.error?.message}`));
      };

      transaction.oncomplete = () => {
        db.close();
      };
    });
  } catch (error) {
    console.error('Cache read error:', error);
    return [];
  }
}

/**
 * Get count of cached characters
 */
export async function getCharacterCount(): Promise<number> {
  try {
    const db = await initDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.count();

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(new Error(`Failed to count characters: ${request.error?.message}`));
      };

      transaction.oncomplete = () => {
        db.close();
      };
    });
  } catch (error) {
    console.error('Cache count error:', error);
    return 0;
  }
}

/**
 * Clear all cached characters
 */
export async function clearCharacterCache(): Promise<void> {
  try {
    const db = await initDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.clear();

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(new Error(`Failed to clear cache: ${request.error?.message}`));
      };

      transaction.oncomplete = () => {
        db.close();
      };
    });
  } catch (error) {
    console.error('Cache clear error:', error);
    // Don't throw - clearing is not critical
  }
}

/**
 * Delete a specific character from cache
 */
export async function deleteCharacterFromCache(userId: string): Promise<void> {
  try {
    const db = await initDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(userId);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(new Error(`Failed to delete character: ${request.error?.message}`));
      };

      transaction.oncomplete = () => {
        db.close();
      };
    });
  } catch (error) {
    console.error('Cache delete error:', error);
    // Don't throw - deletion is not critical
  }
}
