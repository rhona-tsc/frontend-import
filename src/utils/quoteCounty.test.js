import test from 'node:test';
import assert from 'node:assert/strict';
import { countyNamedInAddress, countyFromPostcodeRecord, resolveQuoteCounty, venueSupplierQuote } from './quoteCounty.js';
import { getActPriceLabel } from './actPriceDisplay.js';

const act = { minDisplayPrice: 2165, supplierPricing: { lineups: {
  four: { counties: { London: 1966, Manchester: 1703, Buckinghamshire: 2100 } },
  five: { counties: { London: 2211, Manchester: 1951 } },
} } };
const four = { lineupId: 'four' };
const failedLookup = async () => { throw new Error('offline'); };

test('address-only quote links use the named county instead of the cheapest price or a stale county', async () => {
  assert.equal((await venueSupplierQuote(act, four, { address: 'London, UK', county: 'Manchester' })).total, 2515);
  assert.equal((await venueSupplierQuote(act, four, { address: 'Manchester, UK', county: 'London' })).total, 2165);
  assert.equal((await venueSupplierQuote(act, four, { address: 'Greater London, United Kingdom' })).supplierPrice, 1966);
  assert.equal(countyNamedInAddress('A venue, London Road, Manchester, UK'), 'Manchester');
  assert.equal(countyNamedInAddress('London Road, UK'), '');
  assert.equal(countyNamedInAddress('Venue, Kent ME1, UK'), 'Kent');
});

test('unit-postcode county wins over stale county and coarse outcode boundaries', async () => {
  const lookup = async postcode => {
    assert.equal(postcode.toUpperCase().replace(/\s/g, ''), 'SL60HX');
    return { postcode: 'SL6 0HX', admin_county: 'Buckinghamshire', admin_district: 'Buckinghamshire' };
  };
  const quote = await venueSupplierQuote(act, four, { address: 'Hedsor House, Taplow, SL6 0HX', county: 'Berkshire' }, lookup);
  assert.equal(quote.county, 'Buckinghamshire');
  assert.equal(quote.supplierPrice, 2100);
  assert.equal(quote.travelCalculated, true);
  assert.equal(await resolveQuoteCounty({ address: 'Venue, SL6 0HX' }, async () => ({ postcode: 'SL6 0HY', admin_county: 'Berkshire' })), '');
});

test('postcode records resolve metropolitan and unitary districts to existing pricing counties', () => {
  for (const [record, county] of [
    [{ region: 'London', admin_county: null, admin_district: 'Westminster' }, 'London'],
    [{ admin_district: 'Salford', admin_county: null }, 'Manchester'],
    [{ admin_district: 'West Berkshire' }, 'Berkshire'],
    [{ admin_district: 'Birmingham' }, 'West Midlands'],
    [{ admin_district: 'Fife' }, 'Fife / Central Scotland'],
    [{ admin_district: 'City of Edinburgh' }, 'Edinburgh'],
  ]) assert.equal(countyFromPostcodeRecord(record), county);
});

test('unresolved locations and invalid postcodes never silently become starting prices', async () => {
  for (const [address, lookup] of [
    ['Unknown venue', failedLookup],
    ['Venue, ZZ1 1ZZ', async () => null],
    ['Venue, SW1A 1AA', failedLookup],
    ['London Road, UK', failedLookup],
  ]) {
    const quote = await venueSupplierQuote(act, four, { address }, lookup);
    assert.equal(quote.total, null);
    assert.equal(quote.travelCalculated, false);
    assert.equal(getActPriceLabel({ act, hasDetails: true, price: quote, formattedPrice: 2165, finalTravelPrice: { total: 2165, travelCalculated: true } }), 'Confirm your venue for a price');
  }
  assert.equal((await venueSupplierQuote(act, four, { address: 'Kent, UK' })).decision, 'master-rate-unavailable');
  assert.equal(getActPriceLabel({ act, hasDetails: true, price: { decision: 'master-rate-unavailable' }, formattedPrice: 2165 }), 'Price on enquiry');
});

test('a lookup outage only preserves an existing county when the address does not contradict it', async () => {
  assert.equal(await resolveQuoteCounty({ address: 'Venue, SL6 0HX', county: 'Buckinghamshire' }, failedLookup), 'Buckinghamshire');
  assert.equal(await resolveQuoteCounty({ address: 'Venue, London, SW1A 1AA', county: 'Manchester' }, failedLookup), '');
  assert.equal(await resolveQuoteCounty({ address: 'Venue, SL6 0HX' }, failedLookup), '');
});

test('each requested lineup uses its own county price with markup and saving applied once', async () => {
  const quote = await venueSupplierQuote(act, { lineupId: 'five' }, { address: 'London, UK' });
  assert.equal(quote.supplierPrice, 2211);
  assert.equal(quote.total, 2841);
  assert.equal(quote.marginApplied, true);
  assert.equal(getActPriceLabel({ act, hasDetails: true, price: quote }), '£2,841');
  assert.equal((await venueSupplierQuote(act, four)).total, 2165);
  assert.equal((await venueSupplierQuote(act, four)).travelCalculated, false);
  assert.equal(await venueSupplierQuote(act, { lineupId: 'legacy' }, { address: 'London, UK' }), undefined);
});
