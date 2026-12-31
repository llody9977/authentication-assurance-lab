'use strict';

const assert = require('node:assert/strict');

// Explicit domains prevent a missing control or option from shrinking coverage.
const options = {
  profile: ['bearer1', 'bearer2', 'bound', 'holder', 'unmarked', 'direct'],
  trust: ['manual', 'dynamic', 'subscriber', 'none'],
  request: ['portal', 'provider', 'nonce', 'unguarded'],
  audience: ['single', 'multiple', 'other'],
  identifier: ['opaque', 'personal'],
  assertion: ['valid', 'issuer', 'signature', 'expired', 'replayed', 'untracked'],
  proof: ['verified', 'failed', 'otp']
};
const fields = Object.keys(options);

// SP 800-63C-4 sections 2–4, restricted to the lab's general-purpose IdP.
// Each column lists allowed inputs for a declared level. All checks must
// pass for that declaration. A rejected exchange cannot earn a lower level.
const declared = {bearer1:1, bearer2:2, bound:3, holder:3, unmarked:3, direct:0};
const allowed = {
  trust:      [['manual','dynamic','subscriber'], ['manual','dynamic'], ['manual']],
  request:    [['portal','provider'], ['portal'], ['portal']],
  audience:   [['single','multiple'], ['single'], ['single']],
  identifier: [['opaque','personal'], ['opaque'], ['opaque']],
  assertion:  [['valid'], ['valid'], ['valid']]
};

function expectedChecks(s) {
  const level = declared[s.profile];
  if (!level) return ['neutral', 'neutral', 'neutral'];
  const statuses = Object.entries(allowed).map(([key, columns]) =>
    columns[level - 1].includes(s[key]) ? 'pass' : 'gap');
  // A local verification cannot rescue an assertion lacking a key instruction.
  const proof = s.profile !== 'unmarked' && s.proof === 'verified';
  statuses.push(level < 3 ? 'neutral' : proof ? 'pass' : 'gap');
  return statuses;
}

module.exports = function checkFALCombinations(offline, wasm) {
  const totals = {FAL1:0, FAL2:0, FAL3:0, Rejected:0, 'N/A':0};
  const distinct = {...totals};
  const seen = new Map();
  let tested = 0;

  function check(input) {
    const arg = JSON.stringify(input);
    const result = JSON.parse(offline(arg));
    assert.deepEqual(result, JSON.parse(wasm(arg)), 'Offline and Go WebAssembly results differ');
    assert.deepEqual(result.selected, input, 'Selection changed');
    if (!tested) {
      const offered = Object.fromEntries(result.fields.map(f => [f.id, f.options.map(o => o.id).sort()]));
      for (const key of fields) assert.deepEqual(offered[key], [...options[key]].sort(), key);
    }
    const visible = fields.filter(id => id === 'profile' || (input.profile !== 'direct' &&
      (id !== 'proof' || ['holder','bound'].includes(input.profile))));
    assert.deepEqual(result.fields.map(f => f.id).sort(), [...fields].sort());
    for (const field of result.fields) {
      assert.equal(field.hidden, !visible.includes(field.id), field.id + ' visibility');
    }

    const statuses = expectedChecks(input);
    const failures = statuses.filter(status => status === 'gap').length;
    const expected = failures ? 'Rejected' : ['N/A','FAL1','FAL2','FAL3'][declared[input.profile]];
    assert.equal(result.level, expected, 'Portal decision');
    assert.deepEqual(result.checks.map(c => c.status), statuses, 'Check outcomes');
    assert.equal(result.gaps.length, failures, 'Missing or extra rejection explanations');
    assert.equal(new Set(result.gaps).size, failures, 'Duplicated rejection explanations');
    for (const text of [result.summary, result.next, result.citations, ...result.gaps]) {
      assert.ok(typeof text === 'string' && text.trim(), 'Missing explanation or reference');
    }

    // Keep every hidden value in the inputs, then collapse them for a second
    // count. The reported verdict and reasons must never depend on hidden data.
    const key = JSON.stringify(visible.map(id => input[id]));
    const {level, checks, gaps, summary, next, citations} = result;
    const outcome = {level, checks, gaps, summary, next, citations};
    if (seen.has(key)) {
      assert.deepEqual(outcome, seen.get(key), 'A hidden field changed the outcome');
    } else {
      seen.set(key, outcome);
      distinct[level]++;
    }
    totals[level]++;
    tested++;
  }

  function visit(input, index) {
    if (index < fields.length) {
      const field = fields[index];
      for (const value of options[field]) visit({...input, [field]:value}, index + 1);
      return;
    }
    try {
      check(input);
    } catch (error) {
      throw new Error('Failed FAL case ' + JSON.stringify(input), {cause:error});
    }
  }

  visit({}, 0);
  assert.equal(tested, 10368);
  assert.equal(seen.size, 5185);
  assert.deepEqual(totals, {FAL1:72, FAL2:6, FAL3:2, Rejected:8560, 'N/A':1728});
  assert.deepEqual(distinct, {FAL1:24, FAL2:2, FAL3:2, Rejected:5156, 'N/A':1});
  console.log('Passed ' + tested + ' FAL combinations across both builds, including ' +
    seen.size + ' distinct visible selections.', {totals, distinct});
  return {totals, distinct};
};
