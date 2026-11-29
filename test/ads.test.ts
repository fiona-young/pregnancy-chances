import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readAdsConfig } from '../src/ads/config.ts';
import type { AdsConfig, AdsSettings } from '../src/ads/config.ts';
import { adState, parseConsent } from '../src/ads/state.ts';
import { AD_PAGES, adAllowedOn } from '../src/ads/policy.ts';
import { PAGES } from '../src/flow/route.ts';
import type { Page } from '../src/flow/route.ts';

const valid: AdsSettings = { enabled: 'true', client: 'ca-pub-1234567890123456', slot: '1234567890' };
const on: AdsConfig = readAdsConfig(valid);
const off: AdsConfig = readAdsConfig({});

describe('adverts are off unless fully set up', () => {
  it('are off with no settings at all, which is how the app ships', () => {
    assert.deepEqual(off, { enabled: false, client: '', slot: '', testMode: true, privacyUrl: '' });
  });

  it('are on only with the switch, a valid publisher id and a valid slot id', () => {
    assert.equal(on.enabled, true);
    assert.equal(on.client, 'ca-pub-1234567890123456');
    assert.equal(on.slot, '1234567890');
  });

  it('stay off when anything is missing, so a half set up build cannot show an advert', () => {
    for (const bad of [
      { ...valid, enabled: undefined },
      { ...valid, enabled: 'yes' },
      { ...valid, enabled: 'TRUE' },
      { ...valid, client: undefined },
      { ...valid, slot: undefined },
    ]) {
      assert.equal(readAdsConfig(bad).enabled, false, JSON.stringify(bad));
    }
  });

  it('refuse an id that is not exactly the right shape, including anything that could carry markup', () => {
    const clients = ['', 'ca-pub-123', 'ca-pub-12345678901234567', 'pub-1234567890123456', 'ca-pub-1234567890123456"><script>', 'ca-pub-1234567890123456 '];
    for (const client of clients) assert.equal(readAdsConfig({ ...valid, client }).enabled, false, client);
    const slots = ['', '12345', '1234567890123', '12a45678', '123456"><img src=x onerror=alert(1)>', '-1234567', '1234567 '];
    for (const slot of slots) assert.equal(readAdsConfig({ ...valid, slot }).enabled, false, slot);
  });

  it('carries no id at all when off, even if one was given', () => {
    const c = readAdsConfig({ enabled: 'false', client: valid.client, slot: valid.slot });
    assert.equal(c.client, '');
    assert.equal(c.slot, '');
  });

  it('asks for test adverts until it is said that real ones are wanted', () => {
    assert.equal(on.testMode, true);
    assert.equal(readAdsConfig({ ...valid, test: 'false' }).testMode, false);
    assert.equal(readAdsConfig({ ...valid, test: 'no' }).testMode, true);
  });

  it('takes a privacy policy link only if it is a plain https address', () => {
    assert.equal(readAdsConfig({ ...valid, privacyUrl: 'https://example.com/privacy' }).privacyUrl, 'https://example.com/privacy');
    for (const bad of ['http://example.com/privacy', 'javascript:alert(1)', 'https://example.com/a b', 'https://example.com/"onmouseover="x', '//example.com', '']) {
      assert.equal(readAdsConfig({ ...valid, privacyUrl: bad }).privacyUrl, '', bad);
    }
  });
});

describe('where an advert may appear', () => {
  it('is only the start, the explorer and the sources', () => {
    assert.deepEqual([...AD_PAGES].sort(), ['explore', 'mode', 'sources']);
  });

  it('is never a page that follows a personal answer', () => {
    const personal = (Object.keys(PAGES) as Page[]).filter((p) => !AD_PAGES.includes(p));
    assert.ok(personal.length >= 8, 'the questions and results are all left out');
    for (const page of personal) assert.equal(adAllowedOn(page), false, page);
    for (const page of ['age', 'sex', 'pregnant', 'gestation', 'tests', 'chances', 'resultsTrying', 'birthShares', 'hasPartner', 'partnerAge'] as Page[]) {
      assert.equal(adAllowedOn(page), false, page);
    }
  });
});

describe('what the advert area shows', () => {
  it('shows nothing when adverts are off, whatever was chosen', () => {
    for (const consent of ['unset', 'allowed', 'declined'] as const) {
      for (const page of AD_PAGES) assert.equal(adState(off, page, consent), 'off');
    }
  });

  it('shows nothing on a page that holds personal answers, even when adverts are allowed', () => {
    assert.equal(adState(on, 'resultsTrying', 'allowed'), 'off');
    assert.equal(adState(on, 'age', 'allowed'), 'off');
  });

  it('asks first, loading nothing, then follows the choice', () => {
    assert.equal(adState(on, 'explore', 'unset'), 'ask');
    assert.equal(adState(on, 'explore', 'declined'), 'declined');
    assert.equal(adState(on, 'explore', 'allowed'), 'show');
    assert.equal(adState(on, 'mode', 'allowed'), 'show');
    assert.equal(adState(on, 'sources', 'allowed'), 'show');
  });
});

describe('a stored choice', () => {
  it('is read only when it is exactly one of the two choices', () => {
    assert.equal(parseConsent('allowed'), 'allowed');
    assert.equal(parseConsent('declined'), 'declined');
    for (const bad of [null, undefined, '', 'true', 'ALLOWED', 'allowed ', 1, {}, '<script>']) assert.equal(parseConsent(bad), 'unset');
  });
});
