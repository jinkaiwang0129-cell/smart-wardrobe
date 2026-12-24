import {
  DEFAULT_MANNEQUIN,
  DEFAULT_SETTINGS,
  type AppSettings,
  type WardrobeWorkspaceData,
} from '../types';
import { DEMO_GARMENTS, DEMO_OUTFITS } from '../data/demoGarments';

const DB_NAME = 'smart_wardrobe_db_v1';
const STORE_NAME = 'workspace';
const WORKSPACE_KEY = 'main';
const SETTINGS_LS_KEY = 'smart_wardrobe_settings_v1';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function createInitialWorkspace(withDemo = true): WardrobeWorkspaceData {
  return {
    version: 1,
    garments: withDemo ? DEMO_GARMENTS : [],
    outfits: withDemo ? DEMO_OUTFITS : [],
    mannequin: { ...DEFAULT_MANNEQUIN },
    updatedAt: new Date().toISOString(),
  };
}

export async function loadWorkspace(): Promise<WardrobeWorkspaceData> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(WORKSPACE_KEY);
      req.onsuccess = () => {
        const result = req.result as WardrobeWorkspaceData | undefined;
        if (result && Array.isArray(result.garments)) {
          const rawMannequin = {
            ...DEFAULT_MANNEQUIN,
            ...(result.mannequin ?? {}),
          };
          // Seamless migration from single legacy customPhotoUrl to multi-photo array
          if (
            (!Array.isArray(rawMannequin.customPhotos) || rawMannequin.customPhotos.length === 0) &&
            rawMannequin.customPhotoUrl
          ) {
            rawMannequin.customPhotos = [
              {
                id: 'migrated_photo_1',
                label: '自传照 1',
                imageUrl: rawMannequin.customPhotoUrl,
                createdAt: result.updatedAt ?? new Date().toISOString(),
              },
            ];
            rawMannequin.activeCustomPhotoId = 'migrated_photo_1';
          }
          resolve({
            version: result.version ?? 1,
            garments: result.garments,
            outfits: Array.isArray(result.outfits) ? result.outfits : [],
            mannequin: rawMannequin,
            tryOnCache:
              result.tryOnCache && typeof result.tryOnCache === 'object'
                ? result.tryOnCache
                : {},
            updatedAt: result.updatedAt ?? new Date().toISOString(),
          });
        } else {
          resolve(createInitialWorkspace(true));
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return createInitialWorkspace(true);
  }
}

export async function saveWorkspace(data: WardrobeWorkspaceData): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data, WORKSPACE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.error('Failed to persist workspace to IndexedDB:', err);
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_LS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      supabaseUrl: parsed.supabaseUrl?.trim() || DEFAULT_SETTINGS.supabaseUrl,
      supabaseAnonKey: parsed.supabaseAnonKey?.trim() || DEFAULT_SETTINGS.supabaseAnonKey,
      corsProxyUrl: parsed.corsProxyUrl?.trim() || DEFAULT_SETTINGS.corsProxyUrl,
      customRooms:
        Array.isArray(parsed.customRooms) && parsed.customRooms.length > 0
          ? parsed.customRooms
          : DEFAULT_SETTINGS.customRooms,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_LS_KEY, JSON.stringify(settings));
  } catch (err) {
    console.error('Failed to persist settings:', err);
  }
}
