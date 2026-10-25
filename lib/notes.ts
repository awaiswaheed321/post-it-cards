import {
  collection, doc, addDoc, setDoc, onSnapshot, orderBy, query, limit as fbLimit,
  getCountFromServer, serverTimestamp, Timestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { createDecryptor, type Cipher } from './crypto';
import type { Note, UserProfile } from './types';

export interface NewNote {
  cipher: Cipher;
  color: string;
  style: Record<string, unknown>;
}

function toMillis(value: unknown): number {
  return value instanceof Timestamp ? value.toMillis() : 0;
}

// Subscribe to the newest `max` notes, decrypting each with the provided key.
// Only the most recent `max` are fetched (lazy-load: raise `max` to see older).
// Decryption is memoized so each snapshot only decrypts newly-arrived notes.
export function subscribeNotes(key: CryptoKey, max: number, cb: (notes: Note[]) => void): () => void {
  const q = query(collection(db, 'notes'), orderBy('createdAt', 'desc'), fbLimit(max));
  const dec = createDecryptor(key);
  // Guard against a slower earlier snapshot resolving after a newer one.
  let generation = 0;
  return onSnapshot(q, (snap) => {
    const seq = ++generation;
    void Promise.all(
      snap.docs.map(async (d) => {
        const data = d.data();
        let text: string;
        if (typeof data.cipher === 'string' && typeof data.iv === 'string') {
          try {
            text = await dec.decrypt({ ct: data.cipher, iv: data.iv });
          } catch {
            text = '🔒 can’t decrypt this one';
          }
        } else {
          text = typeof data.text === 'string' ? data.text : '';
        }
        return {
          id: d.id,
          authorUid: data.authorUid,
          text,
          color: data.color,
          style: data.style ?? {},
          createdAt: toMillis(data.createdAt),
        } satisfies Note;
      }),
    ).then((notes) => {
      if (seq !== generation) return;
      dec.prune(new Set(snap.docs.map((d) => d.data().cipher).filter((c): c is string => typeof c === 'string')));
      cb(notes);
    });
  });
}

// Cheap server-side aggregation — total note count without downloading any docs.
export async function getNotesCount(): Promise<number> {
  const snap = await getCountFromServer(collection(db, 'notes'));
  return snap.data().count;
}

export async function createNote(authorUid: string, note: NewNote): Promise<void> {
  await addDoc(collection(db, 'notes'), {
    authorUid,
    cipher: note.cipher.ct,
    iv: note.cipher.iv,
    color: note.color,
    style: note.style ?? {},
    createdAt: serverTimestamp(),
  });
}

export function subscribeProfiles(cb: (profiles: UserProfile[]) => void): () => void {
  return onSnapshot(collection(db, 'users'), (snap) => {
    cb(snap.docs.map((d) => ({
      uid: d.id,
      displayName: d.data().displayName ?? 'Someone',
      photoURL: d.data().photoURL ?? '',
      email: d.data().email ?? '',
    })));
  });
}

export async function setLastSeen(uid: string): Promise<void> {
  await setDoc(doc(db, 'readState', uid), { lastSeenAt: serverTimestamp() }, { merge: true });
}
