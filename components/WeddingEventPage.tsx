'use client';

import { useState } from 'react';
import { PHASES, eventTasks, eventTime, type Phase, type ShownEvent, type Task } from '@/lib/wedding-logic';
import { SIDE_COLOR, SIDE_LABEL, SIDE_ON } from './WeddingSheet';
import { AddTaskRow, TaskRow } from './WeddingLists';
import { Board, Icon, Phool } from './WeddingArt';

const MUTED = '#5A6275';
const PHASE_SHORT: Record<Phase, string> = { '6-12m': '6–12 months before', '3-5m': '3–5 months before', '1-2m': '1–2 months before', '1w': '1 week before', day: 'On the day' };

// One event's own page: when and where, the menu, and every task for it
// (from all three lists), which you tick off or add to right here.
export function EventPage({
  event: e, tasks, phaseNow, onBack, onEdit, onToggle, onEditTask, onAdd,
}: {
  event: ShownEvent;
  tasks: Task[];
  phaseNow: Phase | null;
  onBack: () => void;
  onEdit: () => void;
  onToggle: (t: Task) => void;
  onEditTask: (t: Task) => void;
  onAdd: (title: string, phase: Phase) => Promise<void>;
}) {
  const [justDone, setJustDone] = useState<string | null>(null);
  const mine = eventTasks(tasks, e.id);
  const done = mine.filter((t) => t.done).length;
  const t = eventTime(e.date);
  const when = t === null ? null : new Date(t);

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="-ml-1 flex items-center gap-1 rounded-md px-1 py-1 text-sm font-bold text-mor">
        <Icon name="back" className="h-4 w-4" /> All events
      </button>

      <Board color={SIDE_COLOR[e.side]}>
        <div className="flex items-start gap-3 pb-3">
          <span className="flex w-16 shrink-0 flex-col items-center rounded-md border-2 border-ink bg-white py-1.5 leading-none">
            {when ? (
              <>
                <span className="text-[11px] font-bold uppercase">{when.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                <span className="font-sign text-3xl">{when.getDate()}</span>
                <span className="text-[11px] font-bold uppercase">{when.toLocaleDateString('en-GB', { month: 'short' })}</span>
              </>
            ) : (
              <span className="px-1 py-2 text-center text-[11px] font-bold leading-tight" style={{ color: MUTED }}>No date</span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-balance font-sign text-[1.75rem] leading-tight">{e.title}</h2>
              <span className="mt-1.5 shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold" style={{ backgroundColor: SIDE_COLOR[e.side], color: SIDE_ON[e.side] }}>
                {SIDE_LABEL[e.side]}
              </span>
            </div>
            <p className="text-sm" style={{ color: MUTED }}>
              {when ? `${when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}${e.venue ? `, ${e.venue}` : ''}` : 'Date and venue not set yet'}
            </p>
            {e.planned && <p className="mt-0.5 text-[13px] font-bold text-mor">Day set by your date plan</p>}
          </div>
        </div>
        <div className="border-t border-[#DCDFE4] py-3">
          <p className="flex items-start gap-1.5 text-[15px]" style={{ color: e.menu.length ? '#14213D' : MUTED }}>
            <Icon name="dish" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{e.menu.length ? e.menu.join(', ') : 'No menu yet'}</span>
          </p>
          <button onClick={onEdit} className="mt-3 rounded-lg border-2 border-ink bg-white px-3 py-1.5 text-sm font-bold">
            Edit date, venue &amp; menu
          </button>
        </div>
      </Board>

      <Board color="#1FA34A">
        <h2 className="flex items-center gap-2 text-balance font-sign text-[1.75rem] leading-tight">
          Tasks for the {e.title}
          {mine.length > 0 && done === mine.length && <Phool className="h-6 w-6" />}
        </h2>
        <p className="mt-0.5 text-sm font-bold" style={{ color: mine.length && done === mine.length ? '#15803D' : MUTED }}>
          {mine.length ? `${done} of ${mine.length} done` : 'Nothing tied to this event yet. Add tasks here, or pick this event on any task.'}
        </p>
        <ul className="mt-2 divide-y divide-[#DCDFE4] border-b border-[#DCDFE4]">
          {mine.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              stamp={task.id === justDone}
              meta={<>{PHASE_SHORT[task.phase]} · {SIDE_LABEL[task.side]}</>}
              onToggle={() => { setJustDone(task.done ? null : task.id); onToggle(task); }}
              onEdit={() => onEditTask(task)}
            />
          ))}
        </ul>
        <AddTaskRow
          label={`Add a ${e.title} task`}
          onAdd={(title) => onAdd(title, phaseNow ?? PHASES[0].key)}
        />
      </Board>
    </div>
  );
}
