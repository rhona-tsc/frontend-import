import { venueSupplierQuote } from '../../utils/quoteCounty.js';
// frontend/src/pages/utils/pricing.jsx
import outcodeToCounty from "./outcodeToCounty";
import getTravelV2 from "./travelV2";
import { toast } from "react-toastify";
import CustomToast from "../../components/CustomToast";

let _postcodeToastShownAt = 0;
const TOAST_COOLDOWN_MS = 10000;

const calculateActPricing = async (
  act,
  selectedCounty,
  selectedAddress,
  selectedDate,
  selectedLineup = null,
) => {
  console.groupCollapsed("💷 calculateActPricing");

  const MARKUP_MULTIPLIER = 1.33;

  if (!act) {
    console.warn("⚠️ Missing act");
    console.groupEnd();
    return { total: 0, travelCalculated: false };
  }

  const looksTrue = (v) =>
    v === true || v === "true" || v === 1 || v === "1";

  const normalizeCounty = (c) =>
    String(c || "")
      .toLowerCase()
      .trim()
      .replace(/&/g, "and")
      .replace(/[.,]/g, "")
      .replace(/\bcounty\b/g, "")
      .replace(/\bgreater\b/g, "")
      .replace(/\s+/g, " ")
      .trim();

  const isManagerLike = (m = {}) => {
    const norm = (s = "") => String(s || "").trim().toLowerCase();

    const instr = norm(m.instrument);
    const title = norm(m.title);
    const roles = (Array.isArray(m.additionalRoles) ? m.additionalRoles : []).map(
      (r) => norm(r?.role),
    );

    const isNonPerformerText = (value = "") => {
      return (
        value.includes("manager") ||
        value.includes("management") ||
        value.includes("admin") ||
        value.includes("sound engineer") ||
        value.includes("sound tech") ||
        value.includes("sound technician") ||
        value.includes("audio engineer") ||
        value.includes("audio tech") ||
        value.includes("audio technician") ||
        value.includes("foh") ||
        value.includes("front of house")
      );
    };

    return (
      m.isManager === true ||
      m.isNonPerformer === true ||
      isNonPerformerText(instr) ||
      isNonPerformerText(title) ||
      roles.some(isNonPerformerText)
    );
  };

  const getCountyFeeFromMap = (feesMap, countyName) => {
    if (!feesMap) return undefined;
    const target = normalizeCounty(countyName);

    const entries =
      typeof feesMap.forEach === "function"
        ? (() => {
            const arr = [];
            feesMap.forEach((v, k) => arr.push([k, v]));
            return arr;
          })()
        : Object.entries(feesMap);

    const normLookup = new Map();
    for (const [key, val] of entries) {
      normLookup.set(normalizeCounty(key), val);
    }

    if (normLookup.has(target)) return normLookup.get(target);

    if (target === "london") {
      return (
        normLookup.get("greater london") ??
        normLookup.get("inner london") ??
        normLookup.get("outer london")
      );
    }

    return undefined;
  };

  const hasAnyCountyFees = (feesMap) => {
    if (!feesMap) return false;
    if (typeof feesMap.size === "number") return feesMap.size > 0;
    if (typeof feesMap.forEach === "function") {
      let any = false;
      feesMap.forEach(() => {
        any = true;
      });
      return any;
    }
    return Object.keys(feesMap || {}).length > 0;
  };

  const extractOutcode = (addr) => {
    const s =
      typeof addr === "string" ? addr : addr?.postcode || addr?.address || "";

    const m = String(s || "")
      .toUpperCase()
      .match(
        /\b([A-Z]{1,2}\d{1,2}[A-Z]?)\s*\d[A-Z]{2}\b|\b([A-Z]{1,2}\d{1,2}[A-Z]?)\b/,
      );

    return m && (m[1] || m[2]) ? m[1] || m[2] : "";
  };

  const countyFromOutcode = (outcode) => {
    if (!outcode) return "";

    const OUT = String(outcode).toUpperCase().trim();
    let db = outcodeToCounty;

    if (!db && typeof window !== "undefined") {
      db = window.OUTCODE_TO_COUNTY || window.POSTCODE_TO_COUNTY || {};
    }

    if (!db) return "";

    if (typeof db.get === "function") {
      const val = db.get(OUT);
      if (val) return String(val);

      for (const [county, codes] of db.entries()) {
        if (Array.isArray(codes) && codes.includes(OUT)) {
          return county.replace(/_/g, " ");
        }
      }

      return "";
    }

    if (Array.isArray(db)) db = db[0] || {};

    const inverted = db[OUT];
    if (typeof inverted === "string") return inverted;

    for (const [county, codes] of Object.entries(db)) {
      if (Array.isArray(codes) && codes.includes(OUT)) {
        return county.replace(/_/g, " ");
      }
    }

    return "";
  };

  const applyMarkup = (amount) => Math.round(Number(amount || 0) * MARKUP_MULTIPLIER);

  let smallestLineup = null;

  if (selectedLineup && Array.isArray(selectedLineup.bandMembers)) {
    smallestLineup = selectedLineup;
  } else {
    smallestLineup = act.lineups?.reduce((min, lineup) => {
      if (!Array.isArray(lineup.bandMembers)) return min;
      if (!min || lineup.bandMembers.length < min.bandMembers.length) {
        return lineup;
      }
      return min;
    }, null);
  }

  if (!smallestLineup || !Array.isArray(smallestLineup.bandMembers)) {
    console.groupEnd();
    return { total: null, travelCalculated: false };
  }

  const isTestAct = looksTrue(act?.isTest) || looksTrue(act?.actData?.isTest);
  if (isTestAct) {
    console.log("🧪 Test act detected → forcing price £0.50");
    console.groupEnd();
    return { total: 0.5, travelCalculated: false, forcedTestPrice: true };
  }

  console.log(
    "🎸 Using lineup:",
    smallestLineup?.actSize,
    smallestLineup?.bandMembers?.length,
    "members",
  );

  const outcodeFromAddress = extractOutcode(selectedAddress);

  const sanitizeCountyInput = (val) => {
    const s = String(val || "").trim();
    if (!s) return "";

    const oc = extractOutcode(s);
    if (oc) {
      const c = countyFromOutcode(oc);
      if (c) return c;
    }

    if (/\d/.test(s)) return "";
    return s;
  };

  const guessedFromOutcode = countyFromOutcode(outcodeFromAddress);
  const cleanedSelectedCounty = sanitizeCountyInput(selectedCounty);
  const derivedCounty = cleanedSelectedCounty || guessedFromOutcode || "";

  const masterQuote = await venueSupplierQuote(act, smallestLineup, { address: selectedAddress, county: selectedCounty });
  if (masterQuote !== undefined) { console.groupEnd(); return masterQuote; }

  console.log("📍 County inputs/derivation:", {
    selectedCounty: selectedCounty ?? null,
    outcodeFromAddress: outcodeFromAddress || null,
    guessedFromOutcode: guessedFromOutcode || null,
    derivedCounty: derivedCounty || null,
    selectedDate: selectedDate || null,
  });

  const TRAVEL = act?.travelModel || {};

  const useCounty =
    (act?.useCountyTravelFee ??
      TRAVEL.useCountyTravelFee ??
      TRAVEL.type === "county") === true;

  const countyFees = act?.countyFees ?? TRAVEL.countyFees ?? null;
  const costPerMileNorm = Number(act?.costPerMile ?? TRAVEL.costPerMile) || 0;

  const countyFeePerMemberRaw = useCounty
    ? getCountyFeeFromMap(countyFees, derivedCounty)
    : undefined;

  const countyFeePerMember =
    countyFeePerMemberRaw != null
      ? Number(String(countyFeePerMemberRaw).replace(/[^0-9.-]/g, ""))
      : undefined;

  const hasCountyTable = !!(
    useCounty &&
    hasAnyCountyFees(countyFees) &&
    derivedCounty &&
    Number.isFinite(countyFeePerMember)
  );

  console.log("🌍 Travel flags (normalized):", {
    useCounty,
    hasCountyFees: hasAnyCountyFees(countyFees),
    derivedCountyPresent: !!derivedCounty,
    costPerMileNorm,
    travelModelType: TRAVEL?.type ?? null,
  });

  if (useCounty && !derivedCounty) {
    console.warn("⚠️ No county could be determined from postcode/address.");
  }

  const northernCounties = new Set([
    "ceredigion",
    "cheshire",
    "cleveland",
    "conway",
    "cumbria",
    "denbighshire",
    "derbyshire",
    "durham",
    "flintshire",
    "greater manchester",
    "gwynedd",
    "herefordshire",
    "lancashire",
    "leicestershire",
    "lincolnshire",
    "merseyside",
    "north humberside",
    "north yorkshire",
    "northumberland",
    "nottinghamshire",
    "rutland",
    "shropshire",
    "south humberside",
    "south yorkshire",
    "staffordshire",
    "tyne and wear",
    "warwickshire",
    "west midlands",
    "west yorkshire",
    "worcestershire",
    "wrexham",
    "rhondda cynon taf",
    "torfaen",
    "neath port talbot",
    "bridgend",
    "blaenau gwent",
    "caerphilly",
    "cardiff",
    "merthyr tydfil",
    "newport",
    "aberdeen city",
    "aberdeenshire",
    "angus",
    "argyll and bute",
    "clackmannanshire",
    "dumfries and galloway",
    "dundee city",
    "east ayrshire",
    "east dunbartonshire",
    "east lothian",
    "east renfrewshire",
    "edinburgh",
    "falkirk",
    "fife",
    "glasgow",
    "highland",
    "inverclyde",
    "midlothian",
    "moray",
    "na h eileanan siar",
    "north ayrshire",
    "north lanarkshire",
    "orkney islands",
    "perth and kinross",
    "renfrewshire",
    "scottish borders",
    "shetland islands",
    "south ayrshire",
    "south lanarkshire",
    "stirling",
    "west dunbartonshire",
    "west lothian",
  ]);

  const isNorthernGig = northernCounties.has(normalizeCounty(derivedCounty));
  console.log("🧭 Is northern gig?", isNorthernGig);

  const bandMembers =
    act.useDifferentTeamForNorthernGigs && isNorthernGig
      ? act.northernTeam || []
      : smallestLineup.bandMembers || [];

  const travelEligibleMembers = Array.isArray(bandMembers)
    ? bandMembers.filter((m) => !isManagerLike(m))
    : [];

  const travelEligibleCount = travelEligibleMembers.length;

  console.log("👥 Band members:", {
    total: bandMembers.length,
    travelEligible: travelEligibleCount,
  });

  const perMemberFees = (smallestLineup.bandMembers || []).map((m) => {
    const baseFee = looksTrue(m?.isEssential) ? Number(m?.fee || 0) : 0;

    const essentialRoles = Array.isArray(m?.additionalRoles)
      ? m.additionalRoles
          .filter((r) => looksTrue(r?.isEssential))
          .map((r) => ({
            role: r?.role,
            fee: Number(r?.additionalFee || 0),
          }))
      : [];

    const rolesTotal = essentialRoles.reduce((sum, r) => sum + (r.fee || 0), 0);
    const memberTotal = baseFee + rolesTotal;

    console.log("💰 Member fee:", m.firstName, {
      baseFee,
      rolesTotal,
      memberTotal,
      essentialRoles,
    });

    return {
      id: m?._id?.toString?.() || "",
      name:
        `${m.firstName || ""} ${m.lastName || ""}`.trim() ||
        m.instrument ||
        "Member",
      instrument: m.instrument,
      isEssential: looksTrue(m?.isEssential),
      baseFee,
      rolesTotal,
      essentialRoles,
      memberTotal,
    };
  });

  const baseFeeTotal = perMemberFees.reduce(
    (sum, m) => sum + Number(m.memberTotal || 0),
    0,
  );

  console.log("💸 Total base lineup fee:", baseFeeTotal);

  const decision = hasCountyTable
    ? "county"
    : costPerMileNorm > 0
      ? "per-mile"
      : "mu";

  console.log("🏷️ Travel method decision:", {
    decision,
    reasons: {
      useCounty,
      hasCountyFees: hasAnyCountyFees(countyFees),
      derivedCountyPresent: !!derivedCounty,
      costPerMileNorm,
      travelModelType: TRAVEL?.type ?? null,
    },
  });

  let travelFee = 0;
  let travelCalculated = false;

  if (decision === "county") {
    console.log(
      "📊 County travel fee per member (raw):",
      countyFeePerMemberRaw,
      "→ parsed:",
      countyFeePerMember,
    );

    if (Number.isFinite(countyFeePerMember) && travelEligibleCount > 0) {
      travelFee = countyFeePerMember * travelEligibleCount;
      travelCalculated = true;
    } else {
      console.warn(
        "⚠️ County travel selected but no matching county fee found — will fall back.",
      );
    }
  }

  if (!travelCalculated && (!selectedAddress || !selectedDate)) {
    const subtotalBeforeMarkup = baseFeeTotal;
    const total = applyMarkup(subtotalBeforeMarkup);

    console.log("⚠️ No travel data → base + markup only", {
      subtotalBeforeMarkup,
      markupMultiplier: MARKUP_MULTIPLIER,
      total,
    });

    console.groupEnd();

    return {
      total,
      travelCalculated: false,
      decision,
      baseFeeTotal,
      travelFeeTotal: 0,
      subtotalBeforeMarkup,
      markupMultiplier: MARKUP_MULTIPLIER,
    };
  }

  if (!travelCalculated && decision === "per-mile") {
    for (const m of travelEligibleMembers) {
      const postCode = m.postCode;

      const destination =
        typeof selectedAddress === "string"
          ? selectedAddress
          : selectedAddress?.postcode || selectedAddress?.address || "";

      if (!postCode || !destination) continue;

      const { miles } = await getTravelV2(postCode, destination, selectedDate);
      const cost = (miles || 0) * costPerMileNorm * 2;

      console.log(
        `🛣️ ${m.firstName} travel: ${miles} miles × £${costPerMileNorm}/mi × 2 →`,
        cost,
      );

      travelFee += cost;
    }

    travelCalculated = true;
  } else if (!travelCalculated && decision === "mu") {
    for (const m of travelEligibleMembers) {
      const postCode = m.postCode;

      const destination =
        typeof selectedAddress === "string"
          ? selectedAddress
          : selectedAddress?.postcode || selectedAddress?.address || "";

      if (!postCode || !destination) continue;

      const { outbound, returnTrip } = await getTravelV2(
        postCode,
        destination,
        selectedDate,
      );

      if (!outbound || !returnTrip) continue;

      const totalDistanceMiles =
        (outbound.distance.value + returnTrip.distance.value) / 1609.34;

      const totalDurationHours =
        (outbound.duration.value + returnTrip.duration.value) / 3600;

      const fuelFee = totalDistanceMiles * 0.56;
      const timeFee = totalDurationHours * 13.23;
      const lateFee = returnTrip.duration.value / 3600 > 1 ? 136 : 0;
      const tollFee = (outbound.fare?.value || 0) + (returnTrip.fare?.value || 0);
      const cost = fuelFee + timeFee + lateFee + tollFee;

      console.log(`🚕 MU Travel (${m.firstName})`, {
        totalDistanceMiles,
        totalDurationHours,
        fuelFee,
        timeFee,
        lateFee,
        tollFee,
        cost,
      });

      travelFee += cost;
    }

    travelCalculated = true;
  }

  const travelFeeTotal = travelFee;
  console.log(`🚗 Travel fee total: £${travelFeeTotal}`);

  const subtotalBeforeMarkup = baseFeeTotal + travelFeeTotal;
  console.log(`🧮 Subtotal before markup: £${subtotalBeforeMarkup}`);
  console.log(`📈 Markup multiplier: x${MARKUP_MULTIPLIER}`);

  const finalTotal = applyMarkup(subtotalBeforeMarkup);

  console.log("✅ Final total price (rounded):", finalTotal);

  const payload = {
    total: finalTotal,
    travelCalculated,
    decision,
    baseFeeTotal,
    travelFeeTotal,
    subtotalBeforeMarkup,
    markupMultiplier: MARKUP_MULTIPLIER,
  };

  console.log("✅ Final summary:", payload);
  console.groupEnd();

  return payload;
};

export default calculateActPricing;

/* -------------------- Extras pricing unchanged -------------------- */
export function calculateExtraPrice({ extra, act, lineup, address, date }) {
  const key = extra?.key;
  const lineupSize =
    Number(lineup?.bandMembers?.length) ||
    Number(lineup?.actSize) ||
    Number(lineup?.actSizeCount) ||
    0;

  const getBaseFromActExtras = (k) => {
    const extras = act?.extras;
    if (!extras) return 0;
    const raw = typeof extras.get === "function" ? extras.get(k) : extras?.[k];
    if (typeof raw === "number") return Number(raw) || 0;
    if (raw && typeof raw === "object") {
      const price = raw.price != null ? Number(raw.price) : 0;
      return isNaN(price) ? 0 : price;
    }
    return 0;
  };

  if (
    key === "late_stay_60min_per_band_member" ||
    key === "early_arrival_60min_per_band_member"
  ) {
    const base = getBaseFromActExtras(key);
    const minutes = Number(extra?.minutes || 60);
    const blocks = minutes / 60;
    return base * lineupSize * blocks;
  }

  if (/_per_band_member$/.test(String(key || ""))) {
    const base = getBaseFromActExtras(key);
    const minutes = Number(extra?.minutes || 60);
    const blocks = minutes / 60;
    return base * lineupSize * blocks;
  }

  if (extra?.flatPrice != null) return Number(extra.flatPrice) || 0;

  const fallbackBase =
    extra?.basePrice != null ? Number(extra.basePrice) : getBaseFromActExtras(key);
  return isNaN(fallbackBase) ? 0 : fallbackBase;
}