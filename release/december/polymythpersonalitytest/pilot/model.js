/* Site 5 scoring on the V5.6 question bank: degrees of membership, not shares of one total. */
const PilotModel = (() => {
  const data = globalThis.PILOT_DATA;
  const { axes, types, planning } = data;
  const siteBuild = "5.3";
  const z = 1.96;
  const rating = value => Number.isInteger(value) && value >= 1 && value <= 5;
  const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
  const clip01 = value => Math.max(0, Math.min(1, value));
  const blankOptions = ["equal", "neither", "depends", "unsure", "skip"];
  const secondOption = first => first === "A" ? "B" : "A";
  const functions = Object.keys(data.functionNames);
  const gripIds = functions.map(f => "grip-" + f);
  const poleLetters = axes.flatMap(axis => [axis[0], axis[1]]);

  /* Reliability of a mean of `count` items whose average inter-item correlation is r. */
  const spearmanBrown = (count, r) => count > 0 ? count * r / (1 + (count - 1) * r) : 0;
  /* A 1-to-5 appeal or agreement mean as a degree from 0 to 1. */
  const degreeOf = value => clip01((value - 1) / 4);
  const spanAround = (value, spread) => [clip01(value - spread), clip01(value + spread)];
  const product = values => values.reduce((total, value) => total * value, 1);

  function question([itemId, condition, wording, firstOption]) {
    return { itemId, condition, wording, firstOption, choice: "", appealA: null, appealB: null,
      reason: "", example: "", opportunity: "" };
  }

  /* Each pole keeps its own degree. Option A is the E, S, T or J pole in every family. */
  function axisFromMeans(poleA, poleB, n) {
    const reliability = spearmanBrown(n, planning.scenarioInterItem);
    const error = Math.sqrt(1 - reliability);
    const degreeA = degreeOf(poleA);
    const degreeB = degreeOf(poleB);
    const poleError = planning.poleSd * error;
    return { pole_a: poleA, pole_b: poleB, degree_a: degreeA, degree_b: degreeB,
      band_a: spanAround(degreeA, z * poleError), band_b: spanAround(degreeB, z * poleError), pole_error: poleError,
      contrast: (poleA - poleB) / 4, joint: (poleA + poleB) / 2, n, reliability,
      lean_margin: z * planning.sd * error };
  }

  function supportedLeaders(scores, bands) {
    const codes = Object.keys(scores).filter(code => Number.isFinite(scores[code]));
    if (codes.length === 0) return [];
    const leader = codes.reduce((highest, code) => scores[code] > scores[highest] ? code : highest);
    const [lower, upper] = bands[leader];
    return codes.filter(code => Math.abs(scores[code] - scores[leader]) <= 1e-12 ||
      (bands[code][0] <= upper && lower <= bands[code][1]));
  }

  /* A type circle is the product of its four pole degrees: inside all four at once, with every letter counting.
     Nothing is normalised. Ranges multiply the pole range ends. */
  const typeDegrees = poles => Object.fromEntries(types.map(code => [code, product(Array.from(code, letter => poles[letter]))]));

  function profileFromAxes(axisScores) {
    const scores = Object.fromEntries(axes.map(axis => {
      const source = axisScores[axis];
      return [axis, source && source.n > 0 ? axisFromMeans(source.pole_a, source.pole_b, source.n) : null];
    }));
    const complete = axes.every(axis => scores[axis]);
    const poles = {};
    const poleBands = {};
    const poleErrors = {};
    if (complete) {
      for (const axis of axes) {
        poles[axis[0]] = scores[axis].degree_a;
        poles[axis[1]] = scores[axis].degree_b;
        poleBands[axis[0]] = scores[axis].band_a;
        poleBands[axis[1]] = scores[axis].band_b;
        poleErrors[axis[0]] = poleErrors[axis[1]] = scores[axis].pole_error;
      }
    }
    const degrees = complete ? typeDegrees(poles) : {};
    const bands = complete ? Object.fromEntries(types.map(code => [code, [
      product(Array.from(code, letter => poleBands[letter][0])),
      product(Array.from(code, letter => poleBands[letter][1]))]])) : {};
    return { axes: scores, poles, poleErrors, memberships: degrees,
      no_clear_lean: axes.filter(axis => scores[axis] && Math.abs(scores[axis].contrast) <= scores[axis].lean_margin),
      leading_candidates: supportedLeaders(degrees, bands),
      letter_circles: Object.fromEntries(types.map(code => [code, {
        membership: degrees[code] ?? null, band: bands[code] ?? null
      }])) };
  }

  /* An item informs both poles only when both of its appeal ratings are present. */
  function scenarioProfile(responses) {
    const valid = responses.filter(row => rating(row.appealA) && rating(row.appealB));
    const axisScores = Object.fromEntries(axes.map(axis => {
      const subset = valid.filter(row => data.items[row.itemId].axis === axis);
      return [axis, subset.length ? { pole_a: mean(subset.map(row => row.appealA)),
        pole_b: mean(subset.map(row => row.appealB)), n: subset.length } : null];
    }));
    /* Chose one option but rated the other one higher. */
    const discordant = valid.filter(row => (row.choice === "A" && row.appealB > row.appealA) ||
      (row.choice === "B" && row.appealA > row.appealB));
    const decided = valid.filter(row => row.choice === "A" || row.choice === "B").length;
    return { ...profileFromAxes(axisScores), pairs: valid.length, discordant, decided };
  }

  /* Shared depth over total depth (fuzzy Jaccard). 1 for identical circles, 0 for disjoint ones.
     Two sets of circles that are all at depth 0 are identical. */
  function overlapIndex(first, second) {
    const keys = Object.keys(first ?? {}).filter(key =>
      Number.isFinite(first[key]) && Number.isFinite(second?.[key]));
    if (!keys.length) return null;
    const top = keys.reduce((sum, key) => sum + Math.max(first[key], second[key]), 0);
    return top > 0 ? keys.reduce((sum, key) => sum + Math.min(first[key], second[key]), 0) / top : 1;
  }

  /* Deterministic generator (mulberry32) so a profile always shows the same wobble floor. */
  function generator(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state) >>> 0;
      t = (((t + Math.imul(t ^ (t >>> 7), 61 | t)) >>> 0) ^ t) >>> 0;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function normals(next) {
    const u = 1 - next();
    const v = next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /* Wobble floor: the 5th percentile of circle overlap between two retests that differ by measurement error alone. */
  function wobbleFloor(profile, draws = 2000, seed = 20261203) {
    const next = generator(seed);
    const values = [];
    for (let d = 0; d < draws; d++) {
      const copies = [0, 1].map(() => Object.fromEntries(poleLetters.map(letter =>
        [letter, clip01(profile.poles[letter] + profile.poleErrors[letter] * normals(next))])));
      values.push(overlapIndex(typeDegrees(copies[0]), typeDegrees(copies[1])));
    }
    values.sort((a, b) => a - b);
    return values[Math.floor(0.05 * draws)];
  }

  /* Agreement habit, read only from circles that carry both forward and reverse statements. Within such a circle the
     content of the two kinds cancels, so the midpoint tracks response style. Strain circles never enter. */
  function agreementHabit(itemMeans) {
    const byCircle = new Map();
    for (const [id, value] of itemMeans) {
      const item = data.bank[id];
      if (!byCircle.has(item.circle)) byCircle.set(item.circle, { "+": [], "-": [] });
      byCircle.get(item.circle)[item.key].push(value);
    }
    const midpoints = [];
    for (const keyed of byCircle.values()) {
      if (keyed["+"].length && keyed["-"].length) midpoints.push((mean(keyed["+"]) + mean(keyed["-"])) / 2);
    }
    return { value: midpoints.length ? mean(midpoints) : null, circles: midpoints.length };
  }

  const circleTotals = new Map();
  for (const item of Object.values(data.bank)) circleTotals.set(item.circle, (circleTotals.get(item.circle) ?? 0) + 1);
  const keyedValue = (id, raw, shift) => data.bank[id].key === "+" ? raw - shift : 6 - (raw - shift);

  function itemMeansOf(checkins) {
    const itemValues = new Map();
    for (const visit of checkins) {
      for (const id of visit.ids) {
        const value = visit.answers[id];
        if (!rating(value)) continue;
        if (!itemValues.has(id)) itemValues.set(id, []);
        itemValues.get(id).push(value);
      }
    }
    return new Map(Array.from(itemValues, ([id, values]) => [id, mean(values)]));
  }

  function checkinProfile(checkins, scenario) {
    const slices = new Map();
    for (const visit of checkins) {
      for (const id of visit.ids) {
        if (!rating(visit.answers[id])) continue;
        const circle = data.bank[id].circle;
        if (!slices.has(circle)) slices.set(circle, new Set());
        slices.get(circle).add(visit.number);
      }
    }
    const itemMeans = itemMeansOf(checkins);
    if (!itemMeans.size) return null;
    const habit = agreementHabit(itemMeans);
    const shift = habit.value === null ? 0 : habit.value - 3;
    const keyed = new Map();
    for (const [id, value] of itemMeans) {
      const circle = data.bank[id].circle;
      if (!keyed.has(circle)) keyed.set(circle, []);
      keyed.get(circle).push(keyedValue(id, value, shift));
    }
    const circles = Object.fromEntries(Array.from(circleTotals, ([circle, total]) => {
      const values = keyed.get(circle) ?? [];
      const score = values.length ? mean(values) : null;
      const reliability = spearmanBrown(values.length, planning.bankInterItem);
      const span = z * planning.bankSd * Math.sqrt(1 - reliability);
      return [circle, { score, degree: score === null ? null : degreeOf(score), answered: values.length, total,
        visits: slices.get(circle)?.size ?? 0, band: score === null ? null : [score - span, score + span] }];
    }));
    const completeFunctions = functions.every(f => circles[f].answered === circles[f].total);
    const fits = functions.every(f => circles[f].score !== null)
      ? Object.fromEntries(types.map(type => [type, Math.exp(
        -functions.reduce((sum, f) => sum + (circles[f].score - data.prototypes[type][f]) ** 2, 0) /
        (2 * 0.75 ** 2 * functions.length))])) : {};
    const fitValues = Object.values(fits);
    const fitsTied = fitValues.length > 0 && Math.max(...fitValues) - Math.min(...fitValues) <= 1e-12;
    return { circles, fits, completeFunctions, fitsTied, distinct: itemMeans.size,
      acquiescence: habit.value, acquiescenceCircles: habit.circles, shift,
      gripTest: gripTest(circles, scenario) };
  }

  function ranks(values) {
    const order = values.map((value, index) => [value, index]).sort((a, b) => a[0] - b[0]);
    const result = Array(values.length);
    for (let i = 0; i < order.length;) {
      let j = i;
      while (j + 1 < order.length && Math.abs(order[j + 1][0] - order[i][0]) <= 1e-12) j++;
      for (let k = i; k <= j; k++) result[order[k][1]] = (i + j) / 2 + 1;
      i = j + 1;
    }
    return result;
  }

  function rankCorrelation(first, second) {
    const a = ranks(first);
    const b = ranks(second);
    const ma = mean(a);
    const mb = mean(b);
    const cov = a.reduce((sum, value, i) => sum + (value - ma) * (b[i] - mb), 0);
    const va = a.reduce((sum, value) => sum + (value - ma) ** 2, 0);
    const vb = b.reduce((sum, value) => sum + (value - mb) ** 2, 0);
    return va > 0 && vb > 0 ? cov / Math.sqrt(va * vb) : null;
  }

  /* Graded prediction. Each strain circle is predicted as strongly as the deepest type circle that names it as that
     type's strain circle. The per-person test is the rank correlation between the eight predictions and the eight
     measured strain scores. The real test of the theory is across people (verification/calibrate.py). */
  function gripTest(circles, scenario) {
    const ready = gripIds.every(id => circles[id].answered > 0);
    const observed = ready ? supportedLeaders(
      Object.fromEntries(gripIds.map(id => [id, circles[id].score])),
      Object.fromEntries(gripIds.map(id => [id, circles[id].band]))) : [];
    const degrees = scenario?.memberships ?? {};
    const hasTypes = types.every(type => Number.isFinite(degrees[type]));
    const strength = hasTypes ? Object.fromEntries(gripIds.map(id =>
      [id, Math.max(...types.filter(type => data.gripByType[type] === id).map(type => degrees[type]))])) : null;
    const topStrength = strength ? Math.max(...Object.values(strength)) : null;
    const predicted = strength ? gripIds.filter(id => Math.abs(strength[id] - topStrength) <= 1e-12) : [];
    const rho = ready && strength ? rankCorrelation(gripIds.map(id => strength[id]), gripIds.map(id => circles[id].score)) : null;
    return { ready, observed, predicted, strength, rho, chance: 0.738 };
  }

  /* Directional nesting degree of inner within outer across matched occasions (Kosko subsethood):
     the sum over occasions of min(inner, outer) divided by the sum of inner. At least two matched occasions. */
  function subsethood(pairs) {
    const total = pairs.reduce((sum, [inner]) => sum + inner, 0);
    if (pairs.length < 2 || total <= 0) return null;
    return pairs.reduce((sum, [inner, outer]) => sum + Math.min(inner, outer), 0) / total;
  }

  const scenarioList = check => Array.isArray(check.scenarios) ? check.scenarios : check.scenario ? [check.scenario] : [];

  /* Circles inside circles, measured on the same check-in occasions.
     Cross-nesting: each function inside its attitude pole (from the E/I check-in scenario) and its process pole
     (from the S/N or T/F check-in scenario). Strain nesting: each strain circle inside its own function. */
  function nesting(checkins) {
    const bank = checkinProfile(checkins, null);
    if (!bank) return null;
    const occasions = checkins.map(check => {
      const values = new Map();
      for (const id of check.ids) {
        const raw = check.answers[id];
        if (!rating(raw)) continue;
        const circle = data.bank[id].circle;
        if (!values.has(circle)) values.set(circle, []);
        values.get(circle).push(keyedValue(id, raw, bank.shift));
      }
      const circles = Object.fromEntries(Array.from(values, ([circle, list]) => [circle, degreeOf(mean(list))]));
      const poles = {};
      for (const row of scenarioList(check)) {
        if (!rating(row.appealA) || !rating(row.appealB)) continue;
        const axis = data.items[row.itemId].axis;
        poles[axis[0]] = degreeOf(row.appealA);
        poles[axis[1]] = degreeOf(row.appealB);
      }
      return { circles, poles };
    });
    const matched = (inner, outer) => occasions
      .filter(o => Number.isFinite(inner(o)) && Number.isFinite(outer(o)))
      .map(o => [inner(o), outer(o)]);
    const cross = [];
    const grip = [];
    for (const f of functions) {
      const fn = o => o.circles[f];
      for (const pole of [f[0], f[1] === "e" ? "E" : "I"]) {
        const pairs = matched(fn, o => o.poles[pole]);
        cross.push({ inner: f, pole, matched: pairs.length, within: subsethood(pairs) });
      }
      const pairs = matched(o => o.circles["grip-" + f], fn);
      grip.push({ inner: "grip-" + f, outer: f, matched: pairs.length, within: subsethood(pairs) });
    }
    return { cross, grip };
  }

  const contextGroups = {
    stress: value => value === "" || value === undefined ? "" : Number(value) >= 4 ? "Higher strain (4 to 5)" : "Lower strain (1 to 3)",
    setting: value => value ? value[0].toUpperCase() + value.slice(1) : "",
    company: value => value ? value[0].toUpperCase() + value.slice(1) : "",
  };

  /* Versions of the bank circles, one per recorded context value. Each circle is scored on the statements answered in
     every version, so a difference cannot come from which statements were asked. All versions share the person's
     agreement correction. The pooled profile (all statements) comes last. */
  function checkinVersions(checkins, field) {
    const pooled = checkinProfile(checkins, null);
    const groups = new Map();
    let unrecorded = 0;
    for (const check of checkins) {
      const key = contextGroups[field](check.context?.[field] ?? "");
      if (!key) { unrecorded++; continue; }
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(check);
    }
    const labels = Array.from(groups.keys()).sort((a, b) => a.localeCompare(b));
    const means = labels.map(label => itemMeansOf(groups.get(label)));
    const shift = pooled?.shift ?? 0;
    const versions = labels.map((label, index) => ({ label, count: groups.get(label).length, circles: {} }));
    for (const circle of circleTotals.keys()) {
      const ids = Object.keys(data.bank).filter(id => data.bank[id].circle === circle);
      const common = ids.filter(id => means.every(map => map.has(id)));
      versions.forEach((version, index) => {
        const values = common.map(id => keyedValue(id, means[index].get(id), shift));
        const score = values.length ? mean(values) : null;
        version.circles[circle] = { score, degree: score === null ? null : degreeOf(score), common: common.length };
      });
    }
    const degreesOf = version => Object.fromEntries(Object.entries(version.circles).map(([id, circle]) => [id, circle.degree]));
    const pairs = [];
    for (let i = 0; i < versions.length; i++) {
      for (let j = i + 1; j < versions.length; j++) {
        pairs.push({ first: versions[i].label, second: versions[j].label,
          overlap: overlapIndex(degreesOf(versions[i]), degreesOf(versions[j])) });
      }
    }
    return { field, versions, pairs, unrecorded, pooled };
  }

  /* Visits are compared facet by facet. Visit 2 uses the alternate scenario and reversed option order, so the option
     identity (A or B), not the display position, is compared. Change counts only beyond measurement wobble. */
  function compareVisits(first, second) {
    const earlier = scenarioProfile(first.rows);
    const later = scenarioProfile(second.rows);
    const complete = profile => Object.keys(profile.memberships).length === types.length;
    const both = complete(earlier) && complete(later);
    const sameness = both ? overlapIndex(earlier.memberships, later.memberships) : null;
    const floor = both ? wobbleFloor(earlier) : null;
    const poleChanges = both ? poleLetters.map(letter => {
      const change = later.poles[letter] - earlier.poles[letter];
      const index = change / Math.sqrt(earlier.poleErrors[letter] ** 2 + later.poleErrors[letter] ** 2);
      return { pole: letter, before: earlier.poles[letter], after: later.poles[letter], change, index, reliable: Math.abs(index) > z };
    }) : [];
    const family = row => row.itemId.slice(0, 4);
    const mapped = new Map(first.rows.map(row => [family(row), row]));
    const changes = [];
    for (const row of second.rows) {
      const before = mapped.get(family(row));
      if (before?.choice && row.choice && before.choice !== "skip" && row.choice !== "skip" &&
          before.choice !== row.choice && before.condition === row.condition) changes.push({ before, after: row });
    }
    return { earlier, later, sameness, floor, beyondWobble: both ? sameness < floor : null, poleChanges, changes };
  }

  function displayChoice(row) {
    if (row.choice === "A" || row.choice === "B") return row.choice === row.firstOption ? "1" : "2";
    return row.choice;
  }

  function responseProvenance(state) {
    return {
      exported_with_build: siteBuild,
      started_on_build: state.startedOnBuild ?? null,
      visit_plan: state.planSet === data.planSet ? "site4-20" : "v5.6-12",
      question_bank: state.itemSet === "site5" ? "site5-revised" : "v5.6-original",
      profile_scoring: "site5-independent-poles",
    };
  }

  function exportData(state) {
    const fields = data.formFields;
    const responses = [];
    const checkinRatings = [];
    const checkinScenarios = [];
    function response(row, session, visit, position) {
      const aFirst = row.firstOption === "A";
      return { participant: state.id, visit, position, item_id: row.itemId, condition: row.condition,
        wording: row.wording, first_option: row.firstOption, choice: displayChoice(row),
        reason: row.reason, appeal_first: aFirst ? row.appealA : row.appealB,
        appeal_second: aFirst ? row.appealB : row.appealA, opportunity: row.opportunity,
        recent_example: row.example, reviewer_1: "", reviewer_2: "", ...session.context };
    }
    state.visits.forEach((visit, index) => visit.rows.forEach((row, i) =>
      responses.push(response(row, visit, index + 1, i + 1))));
    for (const check of state.checkins) {
      for (const id of check.ids) {
        const item = data.bank[id];
        checkinRatings.push({ participant: state.id, checkin: check.number, item_id: id,
          scale: item.scale, key: item.key, rating: check.answers[id] ?? "", ...check.context });
      }
      scenarioList(check).forEach((row, index) => checkinScenarios.push(response(row, check, check.number, index + 1)));
    }
    const csvSafe = key => ["reason", "recent_example"].includes(key);
    function csv(fieldNames, rows) {
      const cell = (value, key) => {
        let str = String(value ?? "");
        if (csvSafe(key) && /^[\s]*[=+@-]/.test(str)) str = "'" + str;
        return '"' + str.replace(/"/g, '""') + '"';
      };
      return [fieldNames.join(","), ...rows.map(row => fieldNames.map(key => cell(row[key], key)).join(","))].join("\r\n") + "\r\n";
    }
    return { responses, checkinRatings, checkinScenarios,
      responsesCsv: csv(fields, responses),
      checkinRatingsCsv: csv(data.bankFields, checkinRatings),
      checkinScenariosCsv: csv(fields, checkinScenarios) };
  }

  return { siteBuild, rating, question, secondOption, blankOptions, spearmanBrown, scenarioProfile, profileFromAxes,
    overlapIndex, wobbleFloor, checkinProfile, checkinVersions, nesting, compareVisits, exportData,
    responseProvenance, scenarioList };
})();

if (typeof module === "object") module.exports = PilotModel;
