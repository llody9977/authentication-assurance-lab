'use strict';

// Run with node tests/aal-combinations.cjs path/to/digital-identity-lab.html.
// Check the embedded decision tables without executing the preview or
// serialising the 19-method catalogue hundreds of thousands of times.
const assert = require('node:assert/strict');
const fs = require('node:fs');

function checkCombinations({base, roots, nodes, values}) {
  const ids = base.methods.map(method => method.id);
  assert.equal(ids.length, 19);
  assert.equal(new Set(ids).size, ids.length);
  const bit = id => {
    const index = ids.indexOf(id);
    assert.notEqual(index, -1, 'Missing method ' + id);
    return 1 << index;
  };
  const group = (...names) => names.reduce((mask, id) => mask | bit(id), 0);

  // Independent expectations for these lab scenarios. Factor credit is
  // separate from a method's descriptive label (e.g. the short account PIN).
  const noCredit = group('account-pin', 'email', 'tap', 'biometric', 'location');
  const password = bit('password');
  const syncable = group('passkey', 'passkey-pin', 'passkey-bio');
  const insufficientKeyEvidence = syncable | bit('touch');
  const siteBound = syncable | group('touch', 'key-pin', 'key-password');
  const possession = siteBound | group('otp', 'token', 'otp-pin', 'otp-bio', 'sms', 'push', 'lookup');
  const knowledge = password | group('otp-pin', 'passkey-pin', 'key-pin');
  const inherence = group('otp-bio', 'passkey-bio');
  const keyWithPIN = bit('key-pin');
  const keyAndPassword = password | bit('key-password');
  const size = 1 << ids.length;
  assert.equal(noCredit | password | possession, size - 1);
  assert.equal(noCredit & (knowledge | possession | inherence), 0);
  assert.equal(roots.factors.length, 3);

  // Each branch is [method index, absent child, present child]. The compiler
  // emits child branches first. Validate references once to rule out cycles.
  function valid(ref, upper) {
    return Number.isInteger(ref) && ref >= -values.length && ref < upper;
  }
  for (const [i, node] of nodes.entries()) {
    const [index, absent, present] = node;
    assert.ok(node.length === 3 && Number.isInteger(index) && index >= 0 && index < ids.length);
    assert.ok(valid(absent, i) && valid(present, i), 'Invalid AAL branch ' + i);
  }
  for (const ref of Object.values(roots).flat()) assert.ok(valid(ref, nodes.length));
  function read(ref, mask) {
    while (ref >= 0) {
      const node = nodes[ref];
      ref = node[1 + ((mask >>> node[0]) & 1)];
    }
    return values[-ref - 1];
  }

  const counts = [0, 0, 0, 0];
  for (let mask = 0; mask < size; mask++) {
    const know = Boolean(mask & knowledge);
    const have = Boolean(mask & possession);
    const are = Boolean(mask & inherence);
    const hardware = Boolean(mask & keyWithPIN) || (mask & keyAndPassword) === keyAndPassword;
    const expected = hardware && !(mask & insufficientKeyEvidence) ? 3 :
      have && (know || are) ? 2 : have || know ? 1 : 0;
    try {
      const level = read(roots.level, mask);
      assert.equal(level, expected, 'Level');
      assert.equal(read(roots.phishingResistant, mask), Boolean(mask & siteBound), 'Phishing resistance');
      assert.equal(read(roots.replayResistant, mask), have, 'Replay resistance');
      // The compiler pads variable-length arrays with null. Verify both the
      // distinct credited factors and the absence of any surplus factor.
      let slot = 0;
      if (know) assert.equal(read(roots.factors[slot++], mask), 'Know');
      if (have) assert.equal(read(roots.factors[slot++], mask), 'Have');
      if (are) assert.equal(read(roots.factors[slot++], mask), 'Are');
      while (slot < 3) assert.equal(read(roots.factors[slot++], mask), null);
      counts[level]++;
    } catch (cause) {
      const selected = ids.filter((_, i) => mask & (1 << i));
      throw new Error('Failed AAL subset ' + JSON.stringify(selected), {cause});
    }
  }
  assert.deepEqual(counts, [32, 8192, 495584, 20480]);
  console.log('Passed ' + size + ' AAL method subsets, factors and resistance flags.', {
    'No AAL': counts[0], AAL1: counts[1], AAL2: counts[2], AAL3: counts[3]
  });
  return counts;
}

module.exports = checkCombinations;
if (require.main === module) {
  assert.ok(process.argv[2], 'Supply the path to the offline HTML preview.');
  const html = fs.readFileSync(process.argv[2], 'utf8');
  const match = html.match(/reviewLab\(startPage, (\{.*\})\);/);
  assert.ok(match, 'Could not find the offline decision tables.');
  checkCombinations(JSON.parse(match[1]).aal);
}
