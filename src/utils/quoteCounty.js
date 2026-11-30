import outcodeToCounty from '../pages/utils/outcodeToCounty.js';
import { countyKey, supplierQuote } from './supplierPricing.js';

const tidy = value => String(value || '').replace(/\s+/g, ' ').trim();
const postcodeKey = value => tidy(value).toUpperCase().replace(/\s/g, '');
const postcodePattern = /\b(?:GIR\s*0AA|[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b/i;
const counties = new Map(Object.keys(outcodeToCounty[0] || {}).map(name => [countyKey(name), name.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())]));
for (const name of ['London', 'Manchester', 'Bristol', 'Cleveland', 'East Yorkshire', 'South Scotland', 'Fife / Central Scotland', 'North Scotland']) counties.set(countyKey(name), name);
const recognizedCounty = value => counties.get(countyKey(value)) || '';

// Administrative districts often replace the county in postcode records. Keep
// their established pricing counties, rather than treating them as new rates.
const districtCounties = new Map();
for (const [county, districts] of Object.entries({
  Bedfordshire: ['Luton'],
  Cambridgeshire: ['Peterborough'],
  Devon: ['Plymouth', 'Torbay'],
  'East Sussex': ['Brighton and Hove'],
  Hampshire: ['Portsmouth', 'Southampton'],
  Leicestershire: ['Leicester'],
  'North Yorkshire': ['York', 'North Yorkshire'],
  Nottinghamshire: ['Nottingham'],
  Shropshire: ['Telford and Wrekin'],
  Staffordshire: ['Stoke-on-Trent'],
  'West Midlands': ['Birmingham', 'Coventry', 'Dudley', 'Sandwell', 'Solihull', 'Walsall', 'Wolverhampton'],
  Wiltshire: ['Swindon'],
  Berkshire: ['West Berkshire', 'Reading', 'Slough', 'Wokingham', 'Bracknell Forest', 'Windsor and Maidenhead'],
  Manchester: ['Manchester', 'Salford', 'Bolton', 'Bury', 'Oldham', 'Rochdale', 'Stockport', 'Tameside', 'Trafford', 'Wigan'],
  Merseyside: ['Liverpool', 'Knowsley', 'Sefton', 'St. Helens', 'Wirral'],
  'West Yorkshire': ['Bradford', 'Calderdale', 'Kirklees', 'Leeds', 'Wakefield'],
  'South Yorkshire': ['Barnsley', 'Doncaster', 'Rotherham', 'Sheffield'],
  'Tyne and Wear': ['Gateshead', 'Newcastle upon Tyne', 'North Tyneside', 'South Tyneside', 'Sunderland'],
  Cleveland: ['Hartlepool', 'Middlesbrough', 'Redcar and Cleveland', 'Stockton-on-Tees'],
  Cheshire: ['Cheshire East', 'Cheshire West and Chester', 'Halton', 'Warrington'],
  Somerset: ['Bath and North East Somerset', 'North Somerset'],
  Northamptonshire: ['North Northamptonshire', 'West Northamptonshire'],
  'East Yorkshire': ['East Riding of Yorkshire', 'Kingston upon Hull, City of'],
  Herefordshire: ['Herefordshire, County of'],
  'Fife / Central Scotland': ['Fife'],
  'South Scotland': ['Dumfries and Galloway', 'Scottish Borders'],
  'North Scotland': ['Highland', 'Aberdeenshire', 'Aberdeen City', 'Moray', 'Orkney Islands', 'Shetland Islands', 'Na h-Eileanan Siar'],
})) for (const district of districts) districtCounties.set(countyKey(district), county);

export function countyFromPostcodeRecord(record) {
  if (record?.region === 'London') return 'London';
  return recognizedCounty(record?.admin_county) || districtCounties.get(countyKey(record?.admin_district)) || recognizedCounty(record?.admin_district) || '';
}

export function countyNamedInAddress(address) {
  const matches = new Set(tidy(address).split(',').map(part => recognizedCounty(part.replace(postcodePattern, '').replace(/\b[A-Z]{1,2}\d{1,2}[A-Z]?\s*$/i, '').trim())).filter(Boolean));
  return matches.size === 1 ? [...matches][0] : '';
}

const postcodeRequests = new Map();
async function lookupPostcode(postcode) {
  const key = postcodeKey(postcode);
  if (!postcodeRequests.has(key)) {
    const promise = (async () => {
      const response = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) return null;
      const data = (await response.json()).result;
      return postcodeKey(data?.postcode) === key ? data : null;
    })();
    postcodeRequests.set(key, promise);
    promise.catch(() => postcodeRequests.delete(key));
  }
  return postcodeRequests.get(key);
}

export async function resolveQuoteCounty({ address = '', county = '' }, lookup = lookupPostcode) {
  const named = countyNamedInAddress(address);
  const supplied = recognizedCounty(county);
  const postcode = tidy(address).match(postcodePattern)?.[0] || '';
  if (postcode) {
    try {
      const record = await lookup(postcode);
      if (postcodeKey(record?.postcode) !== postcodeKey(postcode)) return '';
      return countyFromPostcodeRecord(record);
    } catch {
      // An already selected address-provider county can survive a lookup outage.
      // Address-only links clear this value before requesting a new quote.
      return supplied && (!named || countyKey(named) === countyKey(supplied)) ? supplied : '';
    }
  }
  // Match complete comma-separated places, never e.g. "London Road".
  return named || supplied;
}

export const unresolvedCountyQuote = () => ({
  total: null, fee: null, travel: 0, travelCalculated: false,
  decision: 'master-location-required', marginApplied: true,
});

// Keep county resolution and the no-venue starting price boundary together.
export async function venueSupplierQuote(act, lineup, { address = '', county = '' } = {}, lookup) {
  const id = String(lineup?.lineupId || lineup?._id || '');
  if (!act?.supplierPricing?.lineups?.[id]) return undefined;
  const resolvedCounty = await resolveQuoteCounty({ address, county }, lookup);
  if (tidy(address) && !resolvedCounty) return unresolvedCountyQuote();
  return { ...supplierQuote(act, lineup, resolvedCounty), county: resolvedCounty };
}
