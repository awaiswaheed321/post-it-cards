import type { EventData, Phase, PlanData, Side, TargetData, TaskData } from './wedding-logic';

// The starter checklist, written into Firestore once (the first time either of
// you opens the planner). After that it's yours to edit/delete. Items come from
// the Shadiyana "Getting married in 2027?" timeline, plus a few groom/bride
// essentials it skipped (Walima, sehra, haq mehr, henna artist…).
const TASKS: [Phase, Side, string][] = [
  ['6-12m', 'together', 'Finalize Nikkah, Mehndi, Baraat & Walima dates'],
  ['6-12m', 'together', 'Set your overall shaadi budget'],
  ['6-12m', 'together', 'Compare & book wedding venues'],
  ['6-12m', 'together', 'Book event decor & end-to-end wedding planner'],
  ['6-12m', 'together', 'Choose event themes, moodboards & color palettes'],
  ['6-12m', 'together', 'Prepare your event-wise guest list'],
  ['6-12m', 'together', 'Book catering services'],
  ['6-12m', 'together', 'Book photographer & videographer'],
  ['6-12m', 'together', 'Organize Nikkahnama & legal marriage documents'],
  ['6-12m', 'bride', 'Order bridal outfits'],
  ['6-12m', 'groom', 'Order groom outfits (sherwani, waistcoat, suits)'],
  ['6-12m', 'groom', 'Book Walima venue & catering'],

  ['3-5m', 'together', 'Confirm stage, entrance & Nikkah wall decor'],
  ['3-5m', 'together', 'Order wedding invites, e-invites & Qubool Hai bid boxes'],
  ['3-5m', 'together', 'Arrange sound system, dhol & dance floor setup'],
  ['3-5m', 'together', 'Book your couple photoshoot location'],
  ['3-5m', 'bride', 'Book your bridal & party makeup artist'],
  ['3-5m', 'bride', 'Finalize fresh floral jewellery & gajray'],
  ['3-5m', 'bride', 'Pick bridal entry songs & dance practice tracks'],
  ['3-5m', 'bride', 'Book henna artist for the Mehndi'],
  ['3-5m', 'groom', 'Reserve your bridal car rental & floral car decor'],
  ['3-5m', 'groom', 'Choose sehra, kulla & khussa'],
  ['3-5m', 'groom', 'Arrange Baraat transport for family'],

  ['1-2m', 'together', 'Send out wedding invitations & digital cards'],
  ['1-2m', 'together', 'Confirm final guest headcount with venues & caterers'],
  ['1-2m', 'together', 'Assign a "Stage Coordinator" cousin for family photos'],
  ['1-2m', 'together', 'Finalize the complete wedding week itinerary'],
  ['1-2m', 'together', 'Lock the final catering menu'],
  ['1-2m', 'bride', 'Complete final fittings for bridal outfits'],
  ['1-2m', 'bride', 'Start bridal skincare & facials'],
  ['1-2m', 'groom', 'Complete final fittings for groom outfits'],
  ['1-2m', 'groom', 'Prep Bari, Sachak, ring trays & wedding favors'],
  ['1-2m', 'groom', 'Book barber & grooming sessions'],

  ['1w', 'together', 'Reconfirm schedules with all vendors'],
  ['1w', 'together', 'Share the wedding rundown with family & planners'],
  ['1w', 'together', 'Confirm marquee & stage setup timings with vendors'],
  ['1w', 'together', 'Sort remaining vendor payments into labeled envelopes'],
  ['1w', 'together', 'Keep all Nikkah & ID documents in one dedicated folder'],
  ['1w', 'bride', 'Pack your bridal emergency kit (pins, flats, meds)'],
  ['1w', 'groom', 'Collect sherwani & do a full dress rehearsal'],

  ['day', 'together', 'Original CNICs, Nikkahnama & witness details'],
  ['day', 'together', 'Wedding rings & decorated ring tray'],
  ['day', 'together', 'Phone charger & power bank'],
  ['day', 'together', 'Water bottle & light snacks (before the stage rush!)'],
  ['day', 'bride', 'Salami envelopes & bridal pouch'],
  ['day', 'bride', 'Touch-up makeup kit & perfume'],
  ['day', 'bride', 'Hand your phone to a bridesmaid & enjoy your shaadi!'],
  ['day', 'groom', 'Haq mehr & salami cash ready'],
];

// Who traditionally hosts each event; dates are left for you to fill in.
const EVENTS: [Side, string][] = [
  ['together', 'Dholki'],
  ['bride', 'Mayun'],
  ['together', 'Mehndi'],
  ['together', 'Nikkah'],
  ['bride', 'Baraat'],
  ['groom', 'Walima'],
];

// Tentative: second half of March 2027, probably the first weekend after Eid
// ul-Fitr (expected ~Wed 10 Mar 2027, moon-sighting dependent).
const TARGET: TargetData = {
  kind: 'target', side: 'together', order: 0,
  from: '2027-03-13', to: '2027-03-31', likely: '2027-03-13',
  note: 'First weekend after Eid ul-Fitr',
};

export function seedItems(): PlanData[] {
  const tasks = TASKS.map(([phase, side, title], order): TaskData => ({
    kind: 'task', side, phase, title, done: false, notes: '', eventId: '', order,
  }));
  const events = EVENTS.map(([side, title], order): EventData => ({
    kind: 'event', side, title, date: '', venue: '', menu: [], dateFromPlan: true, order,
  }));
  return [...tasks, ...events, TARGET];
}
