'use strict';

const assert = require('node:assert/strict');

// Fix the domains independently of Go so a missing option cannot silently
// reduce coverage. A hidden option is still exercised at every raw value.
const options = {
  fraud: ['clear', 'review', 'missing'],
  evidence: ['none', 'fair', 'strong', 'pair', 'two', 'passport', 'passport-plus', 'wallet'],
  mode: ['remote', 'video', 'kiosk', 'onsite'],
  validation: ['full', 'physical', 'none'],
  attributes: ['verified', 'missing', 'unchecked'],
  method: ['auto', 'agent', 'wallet', 'phone', 'none'],
  coverage: ['all', 'one'],
  enrolment: ['standard', 'later', 'bound'],
  notice: ['postal', 'phone', 'email', 'none']
};
const fields = Object.keys(options);
const stageIds = fields.filter(id => id !== 'coverage');
const levels = ['No IAL', 'IAL1', 'IAL2', 'IAL3'];

// SP 800-63A-4 sections 3.2, 3.10 and 4, limited to the examples in this lab.
// The first column is the evidence ceiling. The second considers only
// physical validation. A single qualifying photo ID limits the evidence
// set to IAL1 even when its inspection would be valid at all three levels.
// A passport verified just as a booklet can qualify separately as STRONG.
// A physical fallback with additional IDs needs explicit grades (pair/two).
const evidence = {
  none:     [0, 0],
  fair:     [1, 3],
  strong:   [1, 3],
  pair:     [3, 3],
  two:      [3, 3],
  passport: [3, 1],
  'passport-plus': [3, 0],
  wallet:   [3, 0]
};

function ceilings(s) {
  const attended = s.mode === 'video' || s.mode === 'onsite';
  const multiple = ['pair', 'two', 'passport-plus'].includes(s.evidence);
  const [potential, physical] = evidence[s.evidence];
  const ownership = {
    none:0, phone:1, auto:3, agent:attended ? 3 : 0, wallet:s.evidence === 'wallet' ? 2 : 0
  };
  return {
    fraud: {clear:3, missing:0, review:null}[s.fraud],
    evidence: potential,
    mode: s.mode === 'onsite' ? 3 : 2,
    validation: {full:3, physical, none:0}[s.validation],
    attributes: s.attributes === 'verified' ? 3 : 0,
    method: Math.min(ownership[s.method],
      multiple && s.coverage === 'one' && s.mode !== 'onsite' ? 1 : 3),
    enrolment: s.mode === 'onsite' && s.enrolment === 'bound' ? 3 : 2,
    // Only a separately modelled 4.1.6 check can support the email-only path.
    notice: {postal:3, phone:3, email:s.method==='wallet' ? 0 : 1, none:0}[s.notice]
  };
}

function checkStages(input, result) {
  assert.equal(result.stages.length, stageIds.length, 'Stage count');
  const caps = ceilings(input);
  let previous = 3;
  let finalLevel;
  for (const [i, id] of stageIds.entries()) {
    const stage = result.stages[i];
    assert.equal(stage.id, id, 'Stage order');
    assert.ok(typeof stage.detail === 'string' && stage.detail.trim(), id + ' lacks an explanation');
    if (previous === 0 || previous === null) {
      assert.equal(stage.status, 'skip', id + ' continued after an earlier stop or hold');
      assert.equal(stage.level, '', id + ' returned a level despite being skipped');
      assert.equal(stage.ceiling, '', id + ' returned a ceiling despite being skipped');
      continue;
    }
    // Equal or higher independent ceilings must remain visible even if
    // this check does not change the cumulative result.
    assert.equal(stage.ceiling, caps[id] === null ? 'Pending review' : levels[caps[id]], id + ' independent ceiling');
    // The simulated hold is a workflow state. It cannot award an IAL or
    // be superseded by a later failure in a step that never ran.
    const cap = caps[id] === null ? null : Math.min(previous, caps[id]);
    const status = cap === null ? 'pending' : cap === 0 ? 'stop' : cap < previous ? 'limit' : 'pass';
    finalLevel = cap === null ? 'Pending review' : levels[cap];
    assert.equal(stage.status, status, id + ' status');
    assert.equal(stage.level, finalLevel, id + ' cumulative ceiling');
    previous = cap;
  }
  assert.equal(result.level, finalLevel, 'Final result');
}

module.exports = function checkIALCombinations(evaluate) {
  const counts = {'No IAL':0, 'Pending review':0, IAL1:0, IAL2:0, IAL3:0};
  let tested = 0;
  function visit(input, index) {
    if (index < fields.length) {
      const key = fields[index];
      for (const value of options[key]) visit({...input, [key]:value}, index + 1);
      return;
    }
    try {
      const result = evaluate(input);
      assert.equal(result.fields.length, fields.length, 'Field count');
      if (!tested) {
        const actual = Object.fromEntries(result.fields.map(f => [f.id, Array.from(f.options, o => o.id).sort()]));
        for (const key of fields) assert.deepEqual(actual[key], [...options[key]].sort(), key);
        assert.deepEqual(Object.keys(actual).sort(), [...fields].sort());
      }
      for (const {id, hidden} of result.fields) {
        const visible = id === 'evidence' || id === 'fraud' || (input.evidence !== 'none' &&
          (id !== 'enrolment' || input.mode === 'onsite') &&
          (id !== 'coverage' || (['pair', 'two', 'passport-plus'].includes(input.evidence) && input.method !== 'none')));
        assert.equal(result.selected[id], input[id], id + ' selection');
        assert.equal(hidden, !visible, id + ' visibility');
      }
      checkStages(input, result);
      counts[result.level]++;
      tested++;
    } catch (error) {
      throw new Error('Failed IAL case ' + JSON.stringify(input), {cause:error});
    }
  }
  visit({}, 0);
  assert.equal(tested, 103680);
  assert.deepEqual(counts, {'No IAL':66912, 'Pending review':34560, IAL1:1776, IAL2:376, IAL3:56});
  console.log('Passed ' + tested + ' IAL combinations including hidden values and all eight stages.', counts);
  return counts;
};

module.exports.checkStages = checkStages;
