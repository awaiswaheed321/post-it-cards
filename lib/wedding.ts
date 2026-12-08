import {
  collection, deleteDoc, doc, onSnapshot, runTransaction, serverTimestamp, setDoc, updateDoc,
} from 'firebase/firestore';
import { db } from './firebase';
import { createDecryptor, encryptText } from './crypto';
import { parsePlanData, type PlanData, type PlanItem } from './wedding-logic';
import { seedItems } from './wedding-seed';

// Wedding planner items: one doc per task/expense/guest/event. Everything that
// says anything (kind, side, title, amounts, dates) lives in the encrypted
// payload; Firestore only sees authorUid + ciphertext + timestamps.

export function subscribePlan(key: CryptoKey, cb: (items: PlanItem[]) => void): () => void {
  const dec = createDecryptor(key);
  let generation = 0;
  return onSnapshot(collection(db, 'wedding'), (snap) => {
    const seq = ++generation;
    void Promise.all(
      snap.docs.map(async (d) => {
        const data = d.data();
        if (typeof data.cipher !== 'string' || typeof data.iv !== 'string') return null;
        try {
          const parsed = parsePlanData(await dec.decrypt({ ct: data.cipher, iv: data.iv }));
          return parsed ? ({ ...parsed, id: d.id } as PlanItem) : null;
        } catch {
          return null;
        }
      }),
    ).then((items) => {
      if (seq !== generation) return;
      dec.prune(new Set(snap.docs.map((d) => d.data().cipher).filter((c): c is string => typeof c === 'string')));
      cb(items.filter((i): i is PlanItem => i !== null));
    });
  });
}

// Strip the id so only the payload is encrypted.
function payloadOf(item: PlanData | PlanItem): PlanData {
  const { id: _id, ...data } = item as PlanItem;
  return data as PlanData;
}

// Resolves to the new doc's id.
export async function addPlanItem(uid: string, item: PlanData, key: CryptoKey): Promise<string> {
  const cipher = await encryptText(key, JSON.stringify(payloadOf(item)));
  const ref = doc(collection(db, 'wedding'));
  await setDoc(ref, {
    authorUid: uid,
    cipher: cipher.ct,
    iv: cipher.iv,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updatePlanItem(item: PlanItem, key: CryptoKey): Promise<void> {
  const cipher = await encryptText(key, JSON.stringify(payloadOf(item)));
  await updateDoc(doc(db, 'wedding', item.id), { cipher: cipher.ct, iv: cipher.iv, updatedAt: serverTimestamp() });
}

export async function deletePlanItem(id: string): Promise<void> {
  await deleteDoc(doc(db, 'wedding', id));
}

// Write the starter checklist exactly once, ever. The weddingMeta/seed marker is
// create-only, so deleting every task later never brings the starters back, and
// the transaction stops both of you seeding at the same moment.
export async function seedPlanOnce(uid: string, key: CryptoKey): Promise<boolean> {
  const marker = doc(db, 'weddingMeta', 'seed');
  const docs = await Promise.all(
    seedItems().map(async (item) => ({ ref: doc(collection(db, 'wedding')), cipher: await encryptText(key, JSON.stringify(item)) })),
  );
  return runTransaction(db, async (tx) => {
    if ((await tx.get(marker)).exists()) return false;
    tx.set(marker, { seededBy: uid, at: serverTimestamp() });
    for (const { ref, cipher } of docs) {
      tx.set(ref, { authorUid: uid, cipher: cipher.ct, iv: cipher.iv, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    return true;
  });
}
