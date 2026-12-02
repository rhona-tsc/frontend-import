const clean = (value) => String(value || "").trim();

// Existing sheets, including legacy sheets without timestamps, retain their
// original template. New bookings also receive an explicit version server-side.
export const MEAL_SCHEDULE_ROLLOUT = '2026-11-27T14:35:00Z';
export const usesMealScheduleTemplate = (booking = {}) => {
  const version = booking.eventSheet?.scheduleTemplateVersion;
  if (version != null) return Number(version) >= 2;
  const created = Date.parse(booking.eventSheet?.createdAt || booking.createdAt || '');
  return Number.isFinite(created) && created >= Date.parse(MEAL_SCHEDULE_ROLLOUT);
};

const sourceText = (booking = {}) => {
  const items = Array.isArray(booking?.actsSummary)
    ? booking.actsSummary
    : Array.isArray(booking?.items)
      ? booking.items
      : [];
  const extras = items.flatMap((item) =>
    Array.isArray(item?.selectedExtras) ? item.selectedExtras : [],
  );

  return [
    booking?.bookingDetails?.playlistService,
    booking?.playlistService,
    booking?.performancePlan,
    booking?.bookingDetails?.performancePlan,
    ...extras.flatMap((extra) => [extra?.name, extra?.key, extra?.label]),
  ]
    .map(clean)
    .filter(Boolean)
    .join(" | ");
};

export const bookedScheduleServiceLabel = (booking = {}) => {
  const source = sourceText(booking);
  if (/band[\s_-]*member[\s_-]*dj|pro[\s_-]*dj/i.test(source)) {
    return "Band Member DJ Service";
  }
  if (/manned[_\s-]*playlist/i.test(source)) {
    return "Manned Playlist Service";
  }
  if (/playlist[_\s-]*dj|dj[_\s-]*playlist|complimentary\s*playlist/i.test(source)) {
    return "Playlist DJ Service";
  }
  return "";
};

export const performanceSetPlan = (booking = {}, fallback = { sets: 3, length: 40 }) => {
  const plan = clean(
    booking?.performancePlan ||
      booking?.actsSummary?.[0]?.performancePlan ||
      booking?.bookingDetails?.performancePlan,
  );
  const matches = [...plan.matchAll(/(\d+)\s*[x×]\s*(\d+)/gi)].map((match) => ({
    sets: Number(match[1]),
    length: Number(match[2]),
  }));
  const valid = matches.filter((option) => option.sets > 0 && option.length > 0);
  const hasDJ = bookedScheduleServiceLabel(booking) === 'Band Member DJ Service';
  if (!valid.length) return hasDJ ? { sets: 2, length: 60 } : fallback;

  // Honour a specific contracted plan; choose the usual DJ/non-DJ option
  // only where the contract offers alternatives.
  const preferred = valid.find(option => option.sets === (hasDJ ? 2 : 3) && option.length === (hasDJ ? 60 : 40));
  if (preferred) return preferred;
  return valid.sort((a, b) => b.sets - a.sets)[0];
};

const ordinalWord = (number) =>
  ["First", "Second", "Third", "Fourth", "Fifth"][number - 1] || `Set ${number}`;

export const performanceSetLengths = (booking = {}) => {
  const structured = booking.performanceTimes?.plan || booking.actsSummary?.[0]?.performance?.plan;
  if (structured?.sets > 0 && structured?.length > 0) {
    return Array.from({length: Math.min(20, structured.sets)}, () => Number(structured.length));
  }
  const plan = clean(booking.performancePlan || booking.actsSummary?.[0]?.performancePlan || booking.bookingDetails?.performancePlan);
  const groups = [...plan.matchAll(/(\d+)\s*[x×]\s*(\d+)/gi)]
    .map(match => ({sets:Number(match[1]),length:Number(match[2])}))
    .filter(group => group.sets > 0 && group.length > 0);
  if (!groups.length) {
    const preferred = performanceSetPlan(booking);
    return Array.from({length:preferred.sets},()=>preferred.length);
  }
  if (/\bor\b|\//i.test(plan)) {
    const preferred = performanceSetPlan(booking);
    return Array.from({length:Math.min(20,preferred.sets)},()=>preferred.length);
  }
  return groups.flatMap(group => Array.from({length:Math.min(20,group.sets)},()=>group.length)).slice(0,20);
};

export const buildDefaultScheduleRows = ({
  booking = {},
  arrival = "",
  arrivalMinutes = null,
  setupMinutes = 60,
  soundcheckMinutes = 30,
  changeMinutes = 15,
  includeBandMeal = false,
  startTime = "",
  finishTime = "",
  range = () => "",
} = {}) => {
  const setupEnd = Number.isFinite(arrivalMinutes)
    ? arrivalMinutes + setupMinutes
    : null;
  const soundcheckEnd = Number.isFinite(setupEnd)
    ? setupEnd + soundcheckMinutes
    : null;
  const changeEnd = Number.isFinite(soundcheckEnd)
    ? soundcheckEnd + changeMinutes
    : null;
  const { sets, length } = performanceSetPlan(booking);
  const lengths = includeBandMeal ? performanceSetLengths(booking) : Array(sets).fill(length);
  const serviceLabel = bookedScheduleServiceLabel(booking);

  const rows = [
    { activity: "Band arrival", time: arrival, notes: "" },
    {
      activity: "Setup",
      time: range(arrivalMinutes, setupEnd),
      notes: `${setupMinutes} minutes`,
    },
    {
      activity: "Soundcheck",
      time: range(setupEnd, soundcheckEnd),
      notes: `${soundcheckMinutes} minutes`,
    },
    {
      activity: "Change time",
      time: range(soundcheckEnd, changeEnd),
      notes: `${changeMinutes} minutes`,
    },
  ];

  if (includeBandMeal) {
    const startMatch = clean(startTime).match(/^(\d{1,2}):(\d{2})$/);
    let startMinutes = startMatch ? Number(startMatch[1])*60 + Number(startMatch[2]) : null;
    if (startMinutes != null && Number.isFinite(arrivalMinutes) && startMinutes < arrivalMinutes) startMinutes += 1440;
    const mealEnd = Number.isFinite(changeEnd) ? changeEnd + 30 : null;
    const fitsBefore = startMinutes == null || (mealEnd != null && mealEnd <= startMinutes);
    rows.push({activity:'Band meal',time:fitsBefore ? range(changeEnd,mealEnd) : '',
      notes:'30 minutes — preferably before performing; otherwise during a performance break. Timing to be agreed.'});
  }

  for (let index = 1; index <= lengths.length; index += 1) {
    rows.push({
      activity: `${ordinalWord(index)} Set`,
      time: includeBandMeal && index === 1 ? startTime : "",
      notes: `${lengths[index-1]}mins TBC`,
    });
    if (index < lengths.length) {
      rows.push({
        activity: serviceLabel || "Intermission",
        time: "",
        notes: serviceLabel === 'Band Member DJ Service' ? '30mins TBC' : '',
      });
    }
  }

  if (serviceLabel === 'Band Member DJ Service') rows.push({activity:'Band Member DJ Service after live sets',time:'',notes:'Remaining DJ time TBC'});
  if (includeBandMeal) rows.push({activity:'Band finish',time:finishTime,notes:''});

  return rows;
};

