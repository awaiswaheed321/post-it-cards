'use client';

/// <reference types="react/canary" />
import {
  Activity, ViewTransition, addTransitionType, startTransition, useCallback, useEffect, useMemo, useState,
} from 'react';
import type { AuthUser, Note, UserProfile } from '@/lib/types';
import { subscribeNotes, subscribeProfiles, createNote, setLastSeen, getNotesCount } from '@/lib/notes';
import { subscribeReactions, setReaction, type ReactionMap } from '@/lib/reactions';
import { subscribeComments, addComment, type CommentMap } from '@/lib/comments';
import { unseenCount, otherPerson } from '@/lib/note-logic';
import { encryptText } from '@/lib/crypto';
import { notifyNewNote, notifyNewComment } from '@/lib/notify';
import { Deck } from './Deck';
import { Compose } from './Compose';
import { FlightCountdown } from './FlightCountdown';
import { Wedding } from './Wedding';

const PLANNER_HASH = '#shaadi';

export function App({
  user, encKey, onSignOut, onLock,
}: {
  user: AuthUser;
  encKey: CryptoKey;
  onSignOut: () => void;
  onLock: () => void;
}) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [reactions, setReactions] = useState<ReactionMap>({});
  const [comments, setComments] = useState<CommentMap>({});
  const [loading, setLoading] = useState(true);
  const [composing, setComposing] = useState(false);
  const [showFlight, setShowFlight] = useState(false);
  const [showWedding, setShowWedding] = useState(false);
  const [lastSeenBaseline, setLastSeenBaseline] = useState<number>(Date.now());
  // Lazy-load the deck: only the newest `noteLimit` notes are fetched/decrypted;
  // we pull in older batches as you approach them. `total` (a cheap count query)
  // drives the "x / N" indicator without loading every card.
  const [noteLimit, setNoteLimit] = useState(30);
  const [total, setTotal] = useState(0);

  // Notes: re-subscribe when the lazy-load window grows.
  useEffect(() => {
    const unsubNotes = subscribeNotes(encKey, noteLimit, (n) => { setNotes(n); setLoading(false); });
    return () => unsubNotes();
  }, [encKey, noteLimit]);

  // Everything else: once per session.
  useEffect(() => {
    setLastSeenBaseline(Date.now());
    const unsubProfiles = subscribeProfiles(setProfiles);
    const unsubReactions = subscribeReactions(encKey, setReactions);
    const unsubComments = subscribeComments(encKey, setComments);
    void setLastSeen(user.uid);
    return () => { unsubProfiles(); unsubReactions(); unsubComments(); };
  }, [user.uid, encKey]);

  // Keep the total count fresh — refetch whenever the newest note changes.
  const newestId = notes[0]?.id;
  useEffect(() => {
    let alive = true;
    void getNotesCount().then((c) => { if (alive) setTotal(c); }).catch(() => {});
    return () => { alive = false; };
  }, [newestId]);

  const loadMore = useCallback(() => {
    setNoteLimit((lim) => (notes.length >= lim && notes.length < total ? lim + 30 : lim));
  }, [notes.length, total]);

  const unseen = useMemo(
    () => unseenCount(notes, user.uid, lastSeenBaseline),
    [notes, user.uid, lastSeenBaseline],
  );

  const onReact = async (targetId: string, emoji: string) => {
    const mine = reactions[targetId]?.[user.uid];
    const next = mine === emoji ? null : emoji;
    // Optimistic: reflect the tap instantly; the subscription confirms it shortly.
    setReactions((prev) => {
      const forTarget = { ...(prev[targetId] ?? {}) };
      if (next === null) delete forTarget[user.uid];
      else forTarget[user.uid] = next;
      return { ...prev, [targetId]: forTarget };
    });
    try {
      await setReaction(targetId, user.uid, next, encKey);
    } catch (err) {
      console.error('reaction failed', err);
    }
  };

  // Close whichever overlay is open on Escape.
  useEffect(() => {
    if (!composing && !showFlight) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setComposing(false); setShowFlight(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [composing, showFlight]);

  // The planner lives at #shaadi, so the phone's back gesture returns to the
  // notes and a reload stays in the planner. Opening/closing runs as a view
  // transition: the planner rises over the notes, and sinks back on the way out.
  useEffect(() => {
    if (window.location.hash === PLANNER_HASH) setShowWedding(true);
    const onPop = () => {
      const open = window.location.hash === PLANNER_HASH;
      startTransition(() => {
        addTransitionType(open ? 'planner-open' : 'planner-close');
        setShowWedding(open);
      });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const openPlanner = () => {
    window.history.pushState(null, '', PLANNER_HASH);
    startTransition(() => {
      addTransitionType('planner-open');
      setShowWedding(true);
    });
  };
  const closePlanner = () => {
    if (window.location.hash === PLANNER_HASH) window.history.back(); // popstate animates the close
    else setShowWedding(false);
  };

  return (
    <>
    {showWedding && (
      <ViewTransition default="none" enter={{ 'planner-open': 'planner-in', default: 'none' }} exit={{ 'planner-close': 'planner-out', default: 'none' }}>
        <Wedding
          user={user}
          encKey={encKey}
          onClose={closePlanner}
          onLock={onLock} // unlocking lands back in the planner (#shaadi stays)
          onSignOut={() => {
            // Next sign-in starts on the notes, not the planner.
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
            onSignOut();
          }}
        />
      </ViewTransition>
    )}
    {/* Kept mounted while the planner is open, so the deck keeps its place. */}
    <Activity mode={showWedding ? 'hidden' : 'visible'}>
    <ViewTransition default="none" enter={{ 'planner-close': 'notes-in', default: 'none' }} exit={{ 'planner-open': 'notes-out', default: 'none' }}>
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col gap-5 px-4 py-6 sm:py-8">
      <header className="flex items-center justify-between gap-2">
        <h1 className="font-display text-xl font-bold leading-none sm:text-2xl">
          <span className="text-cream">Post-It</span>{' '}
          <span className="bg-gradient-to-r from-amber via-pink to-violet bg-clip-text text-transparent">Cards</span>
        </h1>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setComposing(true)}
            aria-label="add a note"
            className="btn-candy px-3.5 py-1.5 text-sm"
          >
            ✏️ note
          </button>
          <button
            onClick={openPlanner}
            aria-label="wedding planner"
            title="wedding planner"
            className="chip px-2.5 py-1.5 text-sm transition hover:bg-white/10"
          >
            💍
          </button>
          {/* Flight countdown disabled — the trip (Sep 2026) is over.
              To re-enable, uncomment this button (the modal + logic are still below). */}
          {/* <button
            onClick={() => setShowFlight(true)}
            aria-label="flight countdown"
            title="flight countdown"
            className="chip px-2.5 py-1.5 text-sm transition hover:bg-white/10"
          >
            ✈️
          </button> */}
          <button
            onClick={onLock}
            title="forget the phrase on this device"
            aria-label="lock"
            className="chip px-2.5 py-1.5 font-body text-xs font-bold text-cream/70 transition hover:bg-white/10 hover:text-cream"
          >
            🔒
          </button>
          <button
            onClick={onSignOut}
            aria-label="sign out"
            className="chip px-2.5 py-1.5 font-body text-xs font-bold text-cream/70 transition hover:bg-white/10 hover:text-cream"
          >
            ↪
          </button>
        </div>
      </header>

      <div className="flex flex-1 flex-col justify-center py-2">
        {loading ? (
          <div className="grid place-items-center py-16 font-display text-3xl text-cream/45">
            <span className="animate-sway">loading…</span>
          </div>
        ) : (
          <Deck
            notes={notes}
            profiles={profiles}
            reactions={reactions}
            comments={comments}
            myUid={user.uid}
            unseen={unseen}
            total={total}
            onReact={onReact}
            onAddComment={async (noteId, text) => {
              await addComment(noteId, user.uid, text, encKey);
              const partner = otherPerson(profiles, user.uid);
              const onPartnersNote = notes.find((n) => n.id === noteId)?.authorUid === partner?.uid;
              if (partner) void notifyNewComment(partner.email, partner.displayName, user.displayName, onPartnersNote);
            }}
            onNeedMore={loadMore}
          />
        )}
      </div>

      {composing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setComposing(false)}
        >
          <div className="animate-fade absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="animate-rise relative z-10 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <Compose
              onSend={async (text, color) => {
                const cipher = await encryptText(encKey, text);
                await createNote(user.uid, { cipher, color, style: {} });
                const partner = otherPerson(profiles, user.uid);
                if (partner) void notifyNewNote(partner.email, partner.displayName, user.displayName);
                setComposing(false);
              }}
            />
            <button
              onClick={() => setComposing(false)}
              className="mx-auto mt-3 block font-body text-xs font-bold text-cream/70 underline underline-offset-4 hover:text-cream"
            >
              cancel
            </button>
          </div>
        </div>
      )}

      {showFlight && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowFlight(false)}
        >
          <div className="animate-fade absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="animate-rise relative z-10 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <FlightCountdown />
            <button
              onClick={() => setShowFlight(false)}
              aria-label="close"
              className="absolute -right-2 -top-2 z-20 grid h-8 w-8 place-items-center rounded-full bg-cream font-body text-sm font-black text-ink shadow-lg transition hover:scale-110"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </main>
    </ViewTransition>
    </Activity>
    </>
  );
}
