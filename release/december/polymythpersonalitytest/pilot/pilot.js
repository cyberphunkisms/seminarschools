"use strict";

const data = globalThis.PILOT_DATA;
const model = PilotModel;
const app = document.querySelector("#app");
const notice = document.querySelector("#notice");
const storageKey = "polymythpersonalitytest.v5.6";
const names = { EI: "Interaction", SN: "Information", TF: "Judgment", JP: "Planning" };
const choiceNames = { A: "Option A", B: "Option B", equal: "Either one, equally", neither: "I’d do neither",
  depends: "It depends", unsure: "I’m not sure", skip: "Skip this choice" };
const contextFields = { setting: ["work", "study", "home", "social", "other"],
  company: ["alone", "familiar", "unfamiliar", "mixed"], stress: ["1", "2", "3", "4", "5"] };
const opportunities = { voluntary: "I had a choice", required: "I had to do it",
  none: "No comparable opportunity", uncertain: "Unsure" };
const cleanContext = () => ({ setting: "", company: "", stress: "" });
const encodings = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = value => String(value ?? "").replace(/[&<>"']/g, char => encodings[char]);
const attr = checked => checked ? " checked" : "";
const label = key => key ? choiceNames[key] : "Unanswered";
const decimal = value => value === null || value === undefined ? "—" : value.toFixed(2);
const dateLabel = value => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" }).format(new Date(value));
/* Depths read as whole percentages; anything above 0 but under half a percent reads as under 1%. */
const depth = value => value === null || value === undefined ? "—" : value > 0 && value < 0.005 ? "<1%" : Math.round(100 * value) + "%";
const depthRange = pair => pair ? `${depth(pair[0]).replace("%", "")} to ${depth(pair[1])}` : "—";
const clamp01 = value => Math.max(0, Math.min(1, value ?? 0));
const poleNames = { E: "Extraversion", I: "Introversion", S: "Sensing", N: "Intuition", T: "Thinking", F: "Feeling", J: "Judging", P: "Perceiving" };
const rowState = row => model.rating(row.appealA) && model.rating(row.appealB) ? "filled"
  : row.choice || model.rating(row.appealA) || model.rating(row.appealB) ? "partial" : "";

let state = load();
let view = "home";
let resultPanel = "overview";
let portrayal = "Maguire";
let atlasPattern = "";
let selectedArchetype = "";
let versionField = "stress";
let circleSort = "depth";
const canRoute = typeof history === "object" && typeof location === "object" && typeof addEventListener === "function";

/* Site 4 plans for new takers. Browsers that saved responses under the V5.6 plans keep those plans. */
function planFor(saved) {
  return saved?.planSet === data.planSet ? data.sessions : data.legacySessions;
}

function signed(value) {
  return (value >= 0 ? "+" : "−") + Math.abs(value).toFixed(2);
}

function circleCaption(id) {
  if (id === "shadow-general") return "General reactions under strain";
  if (id.startsWith("grip-")) return id.slice(5) + " under strain";
  return data.functionNames[id].split(":")[0];
}

function portrayalProfile(name) {
  const person = data.portrayals[name];
  return { ...person, ...model.profileFromAxes(person.axes) };
}

/* Browsers that answered before the site 5 T/F revisions keep the wording they saw. */
function itemOf(id) {
  return state?.itemSet === "site5" ? data.items[id] : (data.legacyItems?.[id] ?? data.items[id]);
}

/* The check-in scenarios use one E/I, one S/N and one T/F facet per taker, balanced across assignments. */
function checkinFacets(saved) {
  if (saved.checkinFacets) return saved.checkinFacets;
  const a = saved.assignment;
  return { EI: "EI0" + (a % 5 + 1), SN: "SN0" + (Math.floor(a / 5) % 5 + 1), TF: "TF0" + (Math.floor(a / 25) % 5 + 1) };
}

/* The taker's latest completed visit, for the shared sphere. */
function latestProfile() {
  const visit = state?.visits.filter(v => v.completed).at(-1);
  if (!visit) return null;
  const profile = model.scenarioProfile(visit.rows);
  return Object.keys(profile.memberships).length === data.types.length ? profile : null;
}

const collectConfig = () => globalThis.SITE_CONFIG ?? {};
const canSend = () => Boolean(collectConfig().collectUrl || collectConfig().collectEmail);
const responseJson = () => JSON.stringify({ ...state, provenance: model.responseProvenance(state) }, null, 2);

function rangeNote() {
  const c = data.calibration;
  return c ? `The ranges are calibrated from ${c.people} takers (${esc(c.date)}).`
    : "The ranges use provisional pilot assumptions until retest data from real takers replace them.";
}

function validQuestion(row) {
  return row && Object.hasOwn(data.items, row.itemId) && [0, 1].includes(row.condition) &&
    ["A", "B"].includes(row.wording) && ["A", "B"].includes(row.firstOption);
}

function load() {
  let raw = null;
  try { raw = localStorage.getItem(storageKey); } catch { return null; }
  if (raw === null || raw === undefined) return null;
  let parsed = null;
  try { parsed = JSON.parse(raw); } catch { /* handled below */ }
  const valid = validState(parsed);
  if (!valid) {
    /* Keep a copy of anything this version cannot read, so a later version or a person can recover it. */
    try { if (localStorage.getItem(storageKey + ".unreadable") == null) localStorage.setItem(storageKey + ".unreadable", raw); } catch { /* storage full */ }
  }
  return valid;
}

function validState(saved) {
  try {
    if (!saved || typeof saved !== "object") return null;
    const plans = planFor(saved);
    if (saved?.version !== data.version || typeof saved.id !== "string" ||
        !Object.hasOwn(plans, saved.assignment) || !Array.isArray(saved.visits) ||
        !saved.visits.length || saved.visits.length > 2 || !Array.isArray(saved.checkins) ||
        !Object.hasOwn(data.items, saved.facet + "A")) return null;
    if (!saved.visits.every((visit, index) => visit.context && Number.isInteger(visit.position) &&
        visit.position >= 0 && visit.position < plans[saved.assignment][index].length && Array.isArray(visit.rows) &&
        visit.rows.length === plans[saved.assignment][index].length && visit.rows.every((row, i) => {
          const [id, fact, wording, first] = plans[saved.assignment][index][i];
          return validQuestion(row) && row.itemId === id && row.condition === fact &&
            row.wording === wording && row.firstOption === first;
        }))) return null;
    for (const check of saved.checkins) {
      if (check && !Array.isArray(check.scenarios) && check.scenario) {
        check.scenarios = [check.scenario];
        delete check.scenario;
      }
      if (check && !Number.isInteger(check.scenarioIndex)) check.scenarioIndex = 0;
    }
    if (saved.checkins.length > 12 || !saved.checkins.every((check, index) =>
      check.number === index + 1 && check.context && check.answers && Array.isArray(check.scenarios) &&
      check.scenarios.length >= 1 && check.scenarios.every(validQuestion) &&
      check.scenarioIndex >= 0 && check.scenarioIndex < check.scenarios.length &&
      ["statements", "scenario"].includes(check.stage) && Array.isArray(check.ids) &&
      check.ids.every(id => Object.hasOwn(data.bank, id)))) return null;
    return saved;
  } catch {
    return null;
  }
}

/* Continue on another device: read a downloaded JSON file back in. */
async function importFile(file) {
  let parsed = null;
  try { parsed = JSON.parse(await file.text()); } catch { /* handled below */ }
  const valid = validState(parsed);
  if (!valid) {
    notice.textContent = "That file could not be read as Polymythpersonalitytest responses.";
    const status = app.querySelector("dialog .import-status");
    if (status) status.textContent = "That file could not be read as Polymythpersonalitytest responses.";
    return false;
  }
  if (!save(valid)) {
    notice.textContent = "Import stopped because this browser could not save the file. Your current responses are unchanged.";
    const status = app.querySelector("dialog .import-status");
    if (status) status.textContent = notice.textContent;
    return false;
  }
  state = valid;
  resultPanel = "overview";
  app.querySelector("dialog")?.close?.();
  notice.textContent = "Responses imported.";
  start();
  return true;
}

function save(nextState = state) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(nextState));
    return true;
  } catch {
    notice.textContent = "Browser storage is unavailable. You can still download your responses.";
    return false;
  }
}

function newVisit(index) {
  return { started: new Date().toISOString(), completed: null, position: 0,
    context: cleanContext(), rows: planFor(state)[state.assignment][index].map(model.question) };
}

function randomIndex(count) {
  const bytes = new Uint32Array(1);
  const limit = 2 ** 32 - (2 ** 32 % count);
  do { globalThis.crypto.getRandomValues(bytes); } while (bytes[0] >= limit);
  return bytes[0] % count;
}

function start() {
  if (!state) {
    state = { version: data.version, id: "P-" + Array.from(globalThis.crypto.getRandomValues(new Uint8Array(8)),
      value => value.toString(16).padStart(2, "0")).join(""),
      planSet: data.planSet, itemSet: "site5", startedOnBuild: model.siteBuild,
      assignment: randomIndex(data.sessions.length), visits: [], checkins: [] };
    state.checkinFacets = checkinFacets(state);
    state.visits.push(newVisit(0));
    state.facet = state.visits[0].rows[0].itemId.slice(0, 4);
    save();
  }
  if (state.visits.some(visit => !visit.completed)) show("quiz");
  else if (state.checkins.some(check => !check.completed)) show("checkin");
  else show("profile");
}

/* Each page has an address, so the browser's back and forward buttons move between pages. */
function routeFor() {
  return { quiz: "#/test", checkin: "#/check-in", profile: "#/profile/" + resultPanel, case: "#/film/" + portrayal,
    atlas: "#/archetypes", archetype: "#/archetype/" + selectedArchetype, method: "#/method" }[view] ?? "#/";
}

function syncRoute(push) {
  if (!canRoute) return;
  const route = routeFor();
  if (location.hash === route) return;
  try { history[push ? "pushState" : "replaceState"](null, "", route); } catch { /* Addresses are a convenience. */ }
}

function viewForHash(hash) {
  const decode = part => { try { return decodeURIComponent(part); } catch { return ""; } };
  const [page = "", arg = ""] = String(hash || "").replace(/^#\/?/, "").split("/").map(decode);
  const hasProfile = Boolean(state?.visits.some(visit => visit.completed));
  if (page === "test") return state && unfinishedVisit() ? "quiz" : hasProfile ? "profile" : "home";
  if (page === "check-in") return state && currentCheckin() ? "checkin" : hasProfile ? "profile" : "home";
  if (page === "profile") {
    if (["overview", "visits", "checkins"].includes(arg)) resultPanel = arg;
    return hasProfile ? "profile" : "home";
  }
  if (page === "film") {
    if (Object.hasOwn(data.portrayals, arg)) portrayal = arg;
    return "case";
  }
  if (page === "archetype" && ArchetypeNotes.some(entry => entry.id === arg)) {
    selectedArchetype = arg;
    return "archetype";
  }
  return { archetypes: "atlas", method: "method" }[page] ?? "home";
}

function show(next = view, moveFocus = true, fromHistory = false) {
  view = next;
  const pages = { home, quiz, method, profile, checkin, case: caseStudy, atlas: archetypesPage, archetype: archetypePage };
  app.innerHTML = pages[view]();
  const current = view === "archetype" ? "atlas" : ["home", "method", "case", "atlas"].includes(view) ? view : "home";
  for (const button of document.querySelectorAll("nav [data-action]")) {
    if (button.dataset.action === current) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  if (moveFocus) {
    const heading = app.querySelector("h1, h2");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    const card = ["quiz", "checkin"].includes(view) && globalThis.matchMedia?.("(max-width: 850px)")?.matches
      ? app.querySelector(".question-card") : null;
    if (card?.scrollIntoView) card.scrollIntoView({ block: "start" });
    else window.scrollTo(0, 0);
  }
  if (!fromHistory) syncRoute(moveFocus);
  if (view === "atlas") settleFigures();
}

/* Label layout needs real sizes, so it runs after drawing, after fonts load and after resizing. */
function settleFigures() {
  FigureSphere.settle(app);
  globalThis.document?.fonts?.ready?.then(() => view === "atlas" && FigureSphere.settle(app));
}
if (typeof addEventListener === "function") {
  let resizeTimer = 0;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => view === "atlas" && FigureSphere.settle(app), 120);
  });
}

function button(text, action, style = "button quiet", extra = "") {
  return `<button type="button" class="${style}" data-action="${action}" ${extra}>${esc(text)}</button>`;
}

function home() {
  const pending = state && (unfinishedVisit() ? "Resume the test" : currentCheckin() ? "Resume check-in" : "");
  const headline = state ? pending || "Open my profile" : "Take the test";
  return `<section class="hero illuminated-hero" aria-labelledby="home-title">
      <div class="hero-copy">
        <p class="folio-label">Personality in context</p>
        <h1 id="home-title">Know, discover <em>or create</em> thyself?</h1>
        <p class="lede">Follow the patterns in your choices, what draws you to each option, and how both change when the situation changes.</p>
        <div class="hero-actions">${button(headline, "start", "button")}${button("See the film compass", "case")}</div>
        <p class="hint">Results after ${planFor(state || {planSet: data.planSet})[state?.assignment ?? 0][0].length} situations. Your answers stay in this browser${canSend() ? " unless you choose to send them" : ""}.</p>
        ${state ? button("Export or import responses", "exports", "text-button") : button("Continuing from another device? Import your file", "import-dialog", "text-button")}
      </div>
      <figure class="hero-painting">
        <img src="art/flowering-venspheres.webp" width="1142" height="1250" fetchpriority="high"
          alt="Translucent spheres nested and overlapping on vellum, with flowers blooming where their pigments meet">
      </figure>
    </section>
    <section class="home-method" aria-label="How the test works">
      <div class="formula-leaf"><span class="folio-label">Two separate ratings</span>
        <strong>(A − B) ÷ 4</strong><span>Preference score</span></div>
      <div><h2>Both can appeal.</h2>
      <p>On the compass, a strong pull in both directions and little appeal on either side land at the same midpoint. The circles keep them apart. Strong appeal on both sides puts you deep inside both poles. Little appeal leaves you near the edge of both.</p>
      ${button("Read the method", "method", "text-button")}</div>
    </section>
    <section class="home-gallery" aria-labelledby="home-gallery-title">
      <div class="section-heading"><h2 id="home-gallery-title">Archetypes</h2>${button("Explore all entries", "atlas")}</div>
      <div class="archetype-grid">${["penelope", "daedalus", "maguire"].map(id =>
        archetypeCard(ArchetypeNotes.find(entry => entry.id === id))).join("")}</div>
    </section>`;
}

function selectOptions(values, selected, empty = "Leave blank") {
  return `<option value="">${esc(empty)}</option>` + Object.entries(values).map(([value, text]) =>
    `<option value="${esc(value)}"${value === String(selected) ? " selected" : ""}>${esc(text)}</option>`).join("");
}

function contextInputs(context) {
  const captions = { setting: "Setting", company: "Who is around", stress: "Stress level" };
  return `<details class="example"><summary>Add session context (optional)</summary><div class="context-fields">
    ${Object.entries(contextFields).map(([field, values]) => `<label>${captions[field]}<select data-context="${field}">${selectOptions(
      Object.fromEntries(values.map(value => [value, value[0].toUpperCase() + value.slice(1)])), context[field])}</select></label>`).join("")}
    </div></details>`;
}

function ratings(name, value, caption, group = "rating") {
  return `<div class="rating-options">${[1, 2, 3, 4, 5].map(number =>
    `<label class="rating-option"><input type="radio" name="${esc(name)}" ${group === "bank" ? "data-bank" : "data-field"}="${esc(name)}" value="${number}"
      aria-label="${esc(caption + " " + number + " of 5")}"${attr(value === number)}><span aria-hidden="true">${number}</span></label>`).join("")}</div>`;
}

function choiceInput(value, caption, selected, number) {
  return `<label class="choice"><input type="radio" name="choice" data-field="choice" value="${value}"${attr(value === selected)}>
    ${number ? `<span class="option-number" aria-hidden="true">${number}</span>` : ""}
    <span>${esc(caption)}</span></label>`;
}

function questionFields(row) {
  const item = itemOf(row.itemId);
  const order = [row.firstOption, model.secondOption(row.firstOption)];
  const option = key => item["option_" + key.toLowerCase()];
  const asksWhy = /\bwhy\b|\breason\b/i.test(item["prompt_" + row.wording.toLowerCase()]);
  const hasNotes = row.example || row.opportunity || (!asksWhy && row.reason);
  const reasonField = `<label for="reason">What mattered to you?${asksWhy ? ' <span class="hint">(optional)</span>' : ""}</label>
      <textarea id="reason" data-field="reason" maxlength="1500" rows="2">${esc(row.reason)}</textarea>`;
  return `<h1>${esc(item["prompt_" + row.wording.toLowerCase()])}</h1>
    <div class="situation"><p>${esc(item.stem)}</p><p><strong>${esc(item["condition" + row.condition])}</strong></p></div>
    <fieldset class="field"><legend>1. What would you actually do?</legend><div class="choices">
      ${order.map((key, index) => choiceInput(key, option(key), row.choice, index + 1)).join("")}</div>
      <div class="choices-compact">${model.blankOptions.map(key => choiceInput(key, label(key), row.choice)).join("")}</div>
      ${button("Clear choice", "clear-choice", "text-button")}
    </fieldset>
    <section class="field rate-block${needsRating(row) ? " needs-rating" : ""}" id="appeal-section" aria-labelledby="appeal-title"><h2 id="appeal-title" class="question-step">2. How appealing is each option?</h2>
      <p class="hint">Rate both options, including the one you didn’t choose. Both can get the same rating.</p>
      <p class="nudge" role="status">Rate both options to count this question.</p><div class="rates">
    ${order.map((key, index) => {
      const caption = `Option ${index + 1}`;
      return `<fieldset class="rate"><legend>${caption}</legend><p>${esc(option(key))}</p>
          ${ratings("appeal" + key, row["appeal" + key], caption + " appeal")}
          <div class="scale-ends"><span>1 · No appeal</span><span>5 · Very appealing</span></div>
          ${button("Clear rating", "clear-appeal", "text-button",
          `data-key="${key}" aria-label="Clear rating for ${caption.toLowerCase()}"`)}</fieldset>`;
    }).join("")}
    </div></section>
    ${asksWhy ? `<div class="field question-notes reason-open">${reasonField}</div>` : ""}
    <details class="example"${hasNotes ? " open" : ""}><summary>${asksWhy ? "Add an example (optional)" : "Add a reason or example (optional)"}</summary><div class="question-notes">
      ${asksWhy ? "" : reasonField}
      <label for="example">In a similar situation, what were your options and what did you do?</label>
      <textarea id="example" data-field="example" maxlength="1500" rows="2">${esc(row.example)}</textarea>
      <label for="opportunity">How much choice did you have?</label>
      <select id="opportunity" data-field="opportunity">${selectOptions(opportunities, row.opportunity)}</select>
    </div></details>`;
}

function ratedCount(visit) {
  return visit.rows.filter(row => rowState(row) === "filled").length;
}

function advanceLabel(visit) {
  if (visit.position === visit.rows.length - 1) return state.visits.indexOf(visit) === 0 ? "See my results" : "Compare my visits";
  return rowState(visit.rows[visit.position]) ? "Next question" : "Skip for now";
}

function unfinishedVisit() {
  return state.visits.find(visit => !visit.completed);
}

function quiz() {
  const visit = unfinishedVisit();
  const number = state.visits.indexOf(visit) + 1;
  const total = visit.rows.length;
  return `<div class="assessment">
    <aside class="progress-panel" aria-label="Session progress">
      <p class="kicker">Visit ${number}</p><h2>Question ${visit.position + 1} of ${total}</h2>
      <div class="answer-bloom" aria-hidden="true">${visit.rows.map((row, index) =>
        `<i class="${[rowState(row), index === visit.position ? "current" : ""].join(" ").trim()}"></i>`).join("")}</div>
      <p class="rated-count" role="status">${ratedCount(visit)} of ${total} rated on both options</p>
      <progress max="${total}" value="${visit.position + 1}" aria-label="Current scenario"></progress>
      <details class="example"><summary>Jump to a question</summary><div class="question-nav" aria-label="Question numbers">
      ${visit.rows.map((row, index) => button(index + 1, "jump",
        rowState(row) === "filled" ? "answered" : rowState(row),
        `data-index="${index}" aria-label="Question ${index + 1}"` +
        (index === visit.position ? ' aria-current="step"' : ""))).join("")}
      </div><p class="hint">Full petals count toward your circles. Half petals have a choice or one rating.</p></details>${contextInputs(visit.context)}
      ${button("Save and leave", "home", "text-button")}
    </aside>
    <section class="question-card">
      ${visit.position === 0 ? `<details class="example question-guide"><summary>What’s the difference between choosing and rating?</summary>
        <div><p>You might pick the blue notebook but like both notebooks enough to give them a 4. Your choice says what you’d do. The ratings say how much you like each option.</p></div></details>` : ""}
      ${questionFields(visit.rows[visit.position])}
      <p class="hint">A question counts toward your circles once both options have a rating. Any answer can stay blank, and progress saves as you go.</p>
      <div class="split-buttons">${button("Previous", "previous", "button quiet", visit.position === 0 ? "disabled" : "")}
      ${button(advanceLabel(visit), "advance", "button", 'id="advance"')}</div>
    </section></div>`;
}

function currentCheckin() {
  return state.checkins.find(check => !check.completed);
}

function startCheckin() {
  if (!currentCheckin() && state.checkins.length < data.checks.length) {
    const index = state.checkins.length;
    const source = data.checks[index];
    const ids = source.ids.slice();
    for (let i = ids.length - 1; i > 0; i--) {
      const j = randomIndex(i + 1);
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    const facets = checkinFacets(state);
    const scenarios = source.scenarios.map(([axis, form, ...format]) => model.question([facets[axis] + form, ...format]));
    state.checkins.push({ number: index + 1, started: new Date().toISOString(), completed: null,
      context: cleanContext(), ids, answers: {}, stage: "statements", scenarios, scenarioIndex: 0 });
    save();
  }
  show(currentCheckin() ? "checkin" : "profile");
}

function checkin() {
  const check = currentCheckin();
  const title = `<p class="kicker">Check-in ${check.number} of ${data.checks.length}</p>`;
  if (check.stage === "scenario") {
    const index = check.scenarioIndex;
    const last = index === check.scenarios.length - 1;
    return `<div class="assessment"><aside class="progress-panel">
    <h2>Check-in</h2><p>Scenario ${index + 1} of ${check.scenarios.length} follows the statements.</p>
    ${index === 0 ? button("Back to statements", "check-statements", "text-button") : button("Previous scenario", "previous-scenario", "text-button")}
    </aside><section class="question-card">${title}${questionFields(check.scenarios[index])}
    ${last ? button("Finish check-in", "finish-check", "button") : button("Next scenario", "next-scenario", "button")}</section></div>`;
  }
  const rated = check.ids.filter(id => model.rating(check.answers[id])).length;
  return `<section class="panel">
    ${title}<div class="intro"><h1>How you are right now</h1><p>Rate the statements you can answer. Skip any that don’t apply.</p></div>
    ${contextInputs(check.context)}
    <div class="scale-legend"><span><strong>1</strong> very unlike me</span><span class="rated-count" id="statement-count" role="status">${rated} of ${check.ids.length} rated</span><span>very like me <strong>5</strong></span></div>
    ${check.ids.map(id => `<div class="statement${model.rating(check.answers[id]) ? " done" : ""}" id="row-${id}">
      <p id="text-${id}">${esc(data.bank[id].text)}</p>
      <fieldset aria-labelledby="text-${id}">${ratings(id, check.answers[id], data.bank[id].text, "bank")}
        ${button("Clear", "clear-statement", "text-button", `data-id="${id}" aria-describedby="text-${id}"`)}</fieldset>
    </div>`).join("")}
    <div class="split-buttons">${button("Save for later", "profile")}${button("Continue to scenario", "check-scenario", "button")}</div>
    </section>`;
}

function depthBar(value, range, caption) {
  const [lo, hi] = range ?? [value, value];
  return `<div class="depth-bar" role="img" aria-label="${esc(caption)}: ${depth(value)}, range ${depthRange(range)}"
    style="--v:${clamp01(value).toFixed(4)};--lo:${clamp01(lo).toFixed(4)};--hi:${clamp01(hi).toFixed(4)}">
    <span class="range"></span><span class="fill"></span></div>`;
}

function axisCards(profile) {
  return `<div class="axis-grid">${data.axes.map(axis => {
    const score = profile.axes[axis];
    const reading = !score ? "" : profile.no_clear_lean.includes(axis) ? "No clear lean" : "Leans " + axis[score.contrast < 0 ? 1 : 0];
    const pole = (letter, value, range) => `<div class="pole-row"><b>${letter}</b>
      ${depthBar(value, range, poleNames[letter])}<span>${depth(value)}</span></div>`;
    return `<article class="axis-card"><h3>${axis[0]} / ${axis[1]}</h3><p class="hint">${names[axis]}</p>
      ${score ? `<span class="reading">${reading}</span>
        ${pole(axis[0], score.degree_a, score.band_a)}${pole(axis[1], score.degree_b, score.band_b)}
        <p class="hint">Average appeal ${decimal(score.pole_a)} and ${decimal(score.pole_b)} · ${score.n} ${score.n === 1 ? "question" : "questions"}</p>`
        : '<p class="hint">Rate both options on one question in this pair to see it.</p>'}</article>`;
  }).join("")}</div>`;
}

function sortedTypes(profile) {
  if (circleSort !== "depth") return data.types;
  return data.types.slice().sort((a, b) => (profile.letter_circles[b].membership ?? -1) - (profile.letter_circles[a].membership ?? -1));
}

function typeCards(profile) {
  return `<div class="type-grid">${sortedTypes(profile).map(code => {
    const entry = profile.letter_circles[code];
    return `<div class="type-card tone-${typeTone(code)}" id="circle-${code}"><div class="type-numbers">
      ${button(code, "archetype-type", "text-button type-code", `data-value="${code}" aria-label="Explore ${code} archetypes"`)}
      <strong>${depth(entry.membership)}</strong></div>
      ${entry.membership === null ? '<div class="depth-bar"></div>' : depthBar(entry.membership, entry.band, code)}
      <span class="hint">Range ${depthRange(entry.band)}${entry.membership === null ? "" : ` · about ${depth(entry.membership ** 0.25)} per letter`}</span></div>`;
  }).join("")}</div>`;
}

function summarySection(profile, self = true) {
  if (Object.keys(profile.memberships).length !== data.types.length) return "";
  const ranked = data.types.slice().sort((a, b) => profile.memberships[b] - profile.memberships[a]);
  const poles = Object.keys(profile.poles).sort((a, b) => profile.poles[b] - profile.poles[a]);
  const lead = profile.leading_candidates.length;
  return `<section class="panel result-section summary-panel"><div>
      <p class="kicker">${self ? "Closest circles right now" : "Closest circles"}</p>
      <div class="chip-row">${ranked.slice(0, 3).map((code, index) => `<span class="chip tone-${typeTone(code)}${index === 0 ? " big" : ""}">
        <button type="button" data-action="flash-circle" data-value="${code}" aria-label="Show ${code} in the sixteen circles">${code}</button>${depth(profile.memberships[code])}</span>`).join("")}</div>
      <p>${lead > 1 ? `The ranges of ${lead} circles reach the closest one, so this order ${self ? "can change from one day to the next. Read it as where you stand on this visit." : "stays open. It is one analyst’s reading of the films."}`
        : self ? "The closest circle stands clear of every other range on this visit." : "The closest circle stands clear of every other range."}</p></div>
    <div><p class="kicker">Deepest poles</p>
      <div class="chip-row">${poles.slice(0, 4).map(letter => `<span class="chip"><strong>${letter}</strong>${depth(profile.poles[letter])}</span>`).join("")}</div>
      <p class="hint">A pole is one side of a pair. Both sides of a pair can be deep at once.</p>
      ${self ? button("See yourself among the figures", "atlas", "small-button quiet") : button("See the figures in the shared sphere", "atlas", "small-button quiet")}</div>
  </section>`;
}

function overview(profile, showCompass = true, self = true) {
  const lead = profile.leading_candidates;
  const compass = showCompass ? compassSection([{name: "Your profile", profile, tone: "rose", focus: true}]) : "";
  return `${summarySection(profile, self)}${compass}<section class="panel result-section"><h2>Four preference pairs</h2>
    <p class="hint">Each side of a pair gets its own depth from its own ratings. The dark bar is the depth and the soft band is its range.</p>${axisCards(profile)}</section>
    <section class="panel result-section"><div class="section-head"><h2>Sixteen circles</h2>
      <div class="tab-list" aria-label="Order the circles">${[["depth", "Deepest first"], ["group", "By group"]].map(([key, text]) =>
        button(text, "circle-sort", "small-button quiet", `data-value="${key}" aria-pressed="${circleSort === key}"`)).join("")}</div></div>
    <p class="hint">Each percentage shows how closely your ratings fit a circle. Several circles can fit at once. The percentages do not predict how likely you are to get the same result again.</p>
    ${lead.length === 0 ? "<p>To see the sixteen circles, rate both options on at least one question in each of the four pairs above.</p>" :
      lead.length > 1 ? `<p>${lead.length} circles have ranges that reach the deepest one, so all of them stay open.</p>`
      : "<p>One circle stands clear of every other range.</p>"}
    ${typeCards(profile)}
    <details class="how"><summary>How the circles are calculated</summary>
      <p>A pole’s depth runs from 0% for an average appeal of 1 to 100% for an average of 5. A type circle is how far you sit inside all four of its poles at once, so its four pole depths are multiplied and every letter counts. The circle’s depth can equal its lowest pole depth or fall below it. The per-letter figure is the circle’s fourth root, the geometric average of its four poles, so it reads on the same scale as the poles. ${rangeNote()} Ranges widen when fewer questions were rated.</p></details></section>${discordanceSection(profile)}`;
}

function discordanceSection(profile) {
  if (!profile.discordant || !profile.decided) return "";
  const rows = profile.discordant;
  return `<section class="panel result-section"><h2>Chose one, liked the other more</h2>
    <p>${rows.length} of the ${profile.decided} questions where you chose an option and rated both.</p>
    ${rows.length ? `<ul class="notes-list">${rows.map(row => {
      const item = itemOf(row.itemId);
      const chosen = item["option_" + row.choice.toLowerCase()];
      const other = item["option_" + (row.choice === "A" ? "b" : "a")];
      return `<li><strong>${esc(item.facet)}.</strong> You chose “${esc(chosen)}” (appeal ${row["appeal" + row.choice]})
        and rated “${esc(other)}” higher (appeal ${row["appeal" + (row.choice === "A" ? "B" : "A")]}).</li>`;
    }).join("")}</ul>` : ""}
    <p class="hint">The circles use the appeal ratings. These rows keep the gap between what you would do and what draws you.</p></section>`;
}

function recordNotes(rows) {
  const entries = rows.filter(row => row.reason || row.example || row.opportunity ||
    ["equal", "neither", "unsure", "depends"].includes(row.choice));
  if (!entries.length) return "";
  return `<section class="panel result-section"><h2>Decisions you described</h2>
    <ul class="notes-list">${entries.map(row => `<li><strong>${esc(itemOf(row.itemId).facet)}.</strong>
      ${row.choice === "A" || row.choice === "B" ? esc(itemOf(row.itemId)["option_" + row.choice.toLowerCase()]) : esc(label(row.choice))}
      ${row.reason ? " " + esc(row.reason) : ""}
      ${row.example ? " Example. " + esc(row.example) : ""}
      ${row.opportunity ? " " + esc(opportunities[row.opportunity]) + "." : ""}</li>`).join("")}</ul></section>`;
}

function resultTabs() {
  return `<div class="tab-list" aria-label="Profile views">${Object.entries({ overview: "Profile", visits: "Compare visits",
    checkins: "Check-ins" }).map(([key, text]) => button(text, "result-panel", "small-button quiet",
      `data-value="${key}" aria-pressed="${resultPanel === key}"`)).join("")}</div>`;
}

function contextLabel(context) {
  const parts = [context?.setting && "setting " + context.setting, context?.company && "company " + context.company,
    context?.stress && "stress " + context.stress].filter(Boolean);
  return parts.length ? parts.join(", ") : "no context recorded";
}

function visitPlanDescription(saved) {
  if (saved.planSet === data.planSet) {
    return "The second visit asks the alternate situation for every facet. The two options appear in reverse order. Each situation keeps its assigned condition and question wording pattern. The situations may differ in ways that affect your ratings.";
  }
  const [first, second] = planFor(saved)[saved.assignment];
  const changed = first.filter(([id, , wording]) => second.find(row => row[0] === id)[2] !== wording).length;
  const prompts = changed === 0 ? "The question wording stays the same."
    : changed === first.length ? "The question wording changes for every situation."
    : "The question wording changes for " + changed + " situations.";
  return "This browser started under the earlier plan. Both visits use the same situations and option order. " + prompts;
}

function visitPanel(visits) {
  const plan = visitPlanDescription(state) + " You may remember earlier choices.";
  if (visits.length < 2) return `<section class="panel"><h2>See what repeats</h2>
      <p>${plan}</p>
      <p>Come back in 7 to 14 days. The comparison records the actual gap.</p>
      ${button(unfinishedVisit() ? "Continue second visit" : "Begin second visit", "retest", "button")}</section>`;
  const compared = model.compareVisits(visits[0], visits[1]);
  const days = Math.floor((Date.parse(visits[1].started) - Date.parse(visits[0].completed)) / 86400000);
  return `<section class="panel"><h2>Compare your visits</h2>
    <p>${plan}</p>
    <p>${esc(dateLabel(visits[0].completed))} and ${esc(dateLabel(visits[1].completed))}. ${Math.max(0, days)} full days apart.</p>
    <p class="hint">Visit 1: ${esc(contextLabel(visits[0].context))}. Visit 2: ${esc(contextLabel(visits[1].context))}.</p>
    <p>${compared.sameness === null ? "Both visits need both options rated on at least one question in every letter pair to compare all sixteen circles." :
      "Your sixteen circles share " + depth(compared.sameness) + " of their depth across the two visits."}</p>
    ${compared.floor === null ? "" : `<p><strong>${compared.beyondWobble ? "Your circles overlap less than the simulated range predicts."
      : "Your circles overlap at least as much as the simulation’s lower limit."}</strong>
      In 95 of 100 simulated retests with wobble alone, the circles keep at least ${depth(compared.floor)} of their depth. ${rangeNote()} Two visits alone cannot tell you why your ratings changed.</p>
    <div class="table-wrap"><table class="result-table"><thead><tr><th scope="col">Pole</th><th scope="col">Visit 1</th>
      <th scope="col">Visit 2</th><th scope="col">Change against wobble</th><th scope="col">Beyond wobble?</th></tr></thead><tbody>
      ${compared.poleChanges.map(row => {
        const wobble = 1.96 * Math.hypot(compared.earlier.poleErrors[row.pole], compared.later.poleErrors[row.pole]);
        const points = (row.change >= 0 ? "+" : "−") + Math.round(Math.abs(100 * row.change)) + " points";
        return `<tr><th scope="row">${row.pole}</th><td>${depth(row.before)}</td><td>${depth(row.after)}</td>
        <td><div class="change-bar${row.reliable ? " reliable" : ""}" role="img" aria-label="${points}; wobble reaches ${Math.round(100 * wobble)} points"
          style="--t:${clamp01(wobble).toFixed(4)};--c:${clamp01(Math.abs(row.change)).toFixed(4)}"><span class="wobble"></span>
          <span class="move ${row.change >= 0 ? "up" : "down"}"></span></div><span class="hint">${points}</span></td>
        <td>${row.reliable ? "Yes" : "No"}</td></tr>`;
      }).join("")}
      </tbody></table></div>
    <details class="how"><summary>How change is judged</summary>
      <p>The striped zone shows an estimate of ordinary measurement variation. It spans 1.96 times the two visits’ combined error in either direction. A bar outside that zone flags a difference for review. For the circles as a whole, the comparison simulates 2,000 pairs of retests that differ only by wobble and takes the overlap that 95 of 100 of them reach. </p></details>`}
    ${compassSection([
      {name: "Visit 1", profile: compared.earlier, tone: "indigo"},
      {name: "Visit 2", profile: compared.later, tone: "rose", focus: true},
    ], "Movement between visits")}
    <div class="table-wrap"><table class="result-table"><thead><tr><th scope="col">Pair</th><th scope="col">Visit 1 joint appeal</th>
      <th scope="col">Visit 2 joint appeal</th><th scope="col">Visit 1 lean</th><th scope="col">Visit 2 lean</th></tr></thead><tbody>
      ${data.axes.map(axis => `<tr><th scope="row">${axis}</th><td>${decimal(compared.earlier.axes[axis]?.joint)}</td>
        <td>${decimal(compared.later.axes[axis]?.joint)}</td><td>${decimal(compared.earlier.axes[axis]?.contrast)}</td>
        <td>${decimal(compared.later.axes[axis]?.contrast)}</td></tr>`).join("")}</tbody></table></div>
    <details class="example"><summary>${compared.changes.length} recorded choice changes</summary>
      <ul class="notes-list">${compared.changes.map(({ before, after }) => {
        const item = itemOf(before.itemId);
        return `<li><strong>${esc(item.facet)}</strong>. ${esc(before.choice.length === 1 ? item["option_" + before.choice.toLowerCase()] : label(before.choice))}
          to ${esc(after.choice.length === 1 ? itemOf(after.itemId)["option_" + after.choice.toLowerCase()] : label(after.choice))}.
          ${before.itemId === after.itemId ? "Wording " + before.wording + " to " + after.wording : "Situation " + before.itemId + " to " + after.itemId}.</li>`;
      }).join("")}</ul></details>
    <p class="hint">A difference can track the situation, timing or circumstances. More observations help test which pattern recurs.</p></section>`;
}

function nestingSection(nested) {
  if (!nested) return "";
  const cell = row => `${row.within === null ? "—" : depth(row.within)} <span class="hint">(${row.matched})</span>`;
  const byFunction = Object.keys(data.functionNames).map(f => ({ f, rows: nested.cross.filter(row => row.inner === f) }));
  return `<section class="panel result-section"><h2>Circles inside circles</h2>
    <p class="hint">How far one circle sits inside another, across the check-ins where both were measured. 100% means the inner circle was never deeper than the outer one. Numbers in brackets count those check-ins.</p>
    <div class="table-wrap"><table class="result-table"><thead><tr><th scope="col">Function</th>
      <th scope="col">Inside its process pole</th><th scope="col">Inside its attitude pole</th></tr></thead><tbody>
      ${byFunction.map(({ f, rows }) => `<tr><th scope="row">${esc(circleCaption(f))}</th>
        ${rows.map(row => `<td>${row.pole} ${cell(row)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <details class="how"><summary>How nesting is measured</summary>
      <p>Pole depths come from the two scenarios at the end of each check-in: your E/I situation every time, and S/N or T/F on alternate check-ins. Over the check-ins where both circles were measured, the degree is the sum of the smaller depth divided by the sum of the inner depth. A degree needs at least two such check-ins.</p></details>
    <div class="table-wrap"><table class="result-table"><thead><tr><th scope="col">Under strain</th>
      <th scope="col">Inside its own function</th></tr></thead><tbody>
      ${nested.grip.map(row => `<tr><th scope="row">${esc(circleCaption(row.inner))}</th><td>${esc(row.outer)} ${cell(row)}</td></tr>`).join("")}
      </tbody></table></div>
  </section>`;
}

function versionsSection(finished) {
  if (!finished.length) return "";
  const versions = model.checkinVersions(finished, versionField);
  if (!versions.pooled) return "";
  const captions = { stress: "Stress", setting: "Setting", company: "Company" };
  const picker = `<div class="tab-list" aria-label="Group check-ins by">${Object.entries(captions).map(([key, text]) =>
    button(text, "version-field", "small-button quiet", `data-value="${key}" aria-pressed="${versionField === key}"`)).join("")}</div>`;
  if (!versions.versions.length) return `<section class="panel result-section"><h2>Versions by context</h2>${picker}
    <p class="hint">No completed check-in records a ${captions[versionField].toLowerCase()}. Add session context in a check-in to see your versions side by side.</p></section>`;
  const columns = [...versions.versions.map(version => ({ label: `${version.label} (${version.count})`,
      cell: id => { const c = version.circles[id]; return c.score === null ? "—" : `${depth(c.degree)} <span class="hint">(${c.common})</span>`; } })),
    { label: `All check-ins (${finished.length})`,
      cell: id => { const c = versions.pooled.circles[id]; return c.score === null ? "—" : `${depth(c.degree)} <span class="hint">(${c.answered})</span>`; } }];
  return `<section class="panel result-section"><h2>Versions by context</h2>${picker}
    <p class="hint">Each column scores only the check-ins taken in that context, on the statements every context shares. Numbers in brackets count those statements. All check-ins come last.</p>
    <div class="table-wrap"><table class="result-table"><thead><tr><th scope="col">Circle</th>
      ${columns.map(column => `<th scope="col">${esc(column.label)}</th>`).join("")}</tr></thead><tbody>
      ${Object.keys(versions.pooled.circles).map(id => `<tr><th scope="row">${esc(circleCaption(id))}</th>
        ${columns.map(column => `<td>${column.cell(id)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    ${versions.pairs.length ? `<ul class="notes-list">${versions.pairs.map(pair =>
      `<li>${esc(pair.first)} and ${esc(pair.second)} share ${depth(pair.overlap)} of their depth.</li>`).join("")}</ul>` : ""}
    ${versions.unrecorded ? `<p class="hint">${versions.unrecorded} check-ins have no ${captions[versionField].toLowerCase()} recorded and appear only under all check-ins.</p>` : ""}
  </section>`;
}

function gripSummary(test) {
  if (!test.ready) return "The prediction comparison starts once every one of the eight strain circles has at least one answer.";
  if (!test.strength) return "The prediction comparison needs a complete latest visit.";
  const names = ids => ids.map(id => id.slice(5)).join(", ");
  const lead = `Your type circles predict ${names(test.predicted)} strain most strongly. The measured strongest ${test.observed.length > 1 ? "are" : "is"} ${names(test.observed)}.`;
  if (test.rho === null) return lead + " The eight predictions tie, so no rank comparison is possible.";
  return `${lead} Across all eight strain circles the rank agreement is ${test.rho.toFixed(2)}. With eight circles, values between −${test.chance} and ${test.chance} are within chance.`;
}

function bankPanel(profile) {
  const finished = state.checkins.filter(check => check.completed);
  const bank = model.checkinProfile(finished, profile);
  const startButton = finished.length === data.checks.length ? "" :
    button(currentCheckin() ? "Continue check-in" : "Start check-in", "new-check", "button");
  const circleRows = circles => circles.map(id => {
    const entry = bank.circles[id];
    const range = entry.band ? entry.band.map(value => clamp01((value - 1) / 4)) : null;
    return `<tr><th scope="row">${esc(circleCaption(id))}</th>
      <td>${entry.score === null ? "—" : `<div class="depth-cell">${depthBar(entry.degree, range, circleCaption(id))}<span>${depth(entry.degree)}</span></div>`}</td>
      <td>${decimal(entry.score)}</td><td>${entry.answered} / ${entry.total}</td><td>${entry.visits}</td></tr>`;
  }).join("");
  const table = circles => `<div class="table-wrap"><table class="result-table"><thead><tr><th scope="col">Circle</th><th scope="col">Depth and range</th>
    <th scope="col">Corrected score</th><th scope="col">Statements</th><th scope="col">Check-ins</th></tr></thead>
    <tbody>${circleRows(circles)}</tbody></table></div>`;
  return `<section class="panel"><h2>Check-ins</h2><p>${finished.length} of ${data.checks.length} completed. Each takes twelve statements and two short situations.
    Check-ins add the eight function circles and the nine strain circles, and show how you vary from one context to another.</p>${startButton}</section>
    ${bank ? `<section class="panel result-section"><h2>Function patterns</h2>
      <p class="hint">${bank.distinct} distinct statements rated. Repeated statements count once using their own average.</p>
      <p class="hint">${bank.acquiescence === null
        ? "Agreement habit not estimable yet. It needs a circle with both a forward and a reverse statement answered. No correction is applied."
        : `Agreement habit ${decimal(bank.acquiescence)}, read from ${bank.acquiescenceCircles} circles that carry forward and reverse statements. Every rating is shifted by ${signed(-bank.shift)}, so a corrected score can sit slightly past 1 or 5. The strain circles never enter this estimate.`}</p>
      ${table(Object.keys(data.functionNames))}
      ${Object.keys(bank.fits).length ? `<details class="example"><summary>Explore sixteen function fits</summary>
        <p>Each fit compares the eight function scores with one prototype on a 0 to 1 scale.</p>
        <p>${bank.completeFunctions ? (bank.fitsTied ? "All prototype fits tie." : "The prototype fit is provisional.")
          : "Complete all 48 function statements to evaluate a close match."}</p>
        <div class="pill-list">${data.types.slice().sort((a, b) => bank.fits[b] - bank.fits[a]).map(code => `<span>${code} ${decimal(bank.fits[code])}</span>`).join("")}</div></details>` : ""}
      </section><section class="panel result-section"><h2>Shadow family</h2>
      <p class="hint">Reactions under strain: one general circle and one for each function’s clumsy, overloaded form.</p>
      ${table(Object.keys(bank.circles).filter(id => !Object.hasOwn(data.functionNames, id)))}
      <p class="hint">${esc(gripSummary(bank.gripTest))}</p></section>
      ${nestingSection(model.nesting(finished))}${versionsSection(finished)}` : ""}`;
}

function profile() {
  const visits = state.visits.filter(visit => visit.completed);
  const current = visits.at(-1);
  if (!current) return home();
  const score = model.scenarioProfile(current.rows);
  const bank = state.itemSet === "site5" ? "Revised Site 5 question bank" : "Original V5.6 question bank";
  return `<div class="result-top"><div class="intro"><p class="kicker">Pilot profile · Site ${model.siteBuild}</p><h1>Your patterns</h1>
    <p>Visit ${visits.length}. You rated both options on ${score.pairs} of ${current.rows.length} questions.</p>
    <p class="hint">${bank} · ${current.rows.length} situations per visit · Site 5 circle scoring</p></div>
    <div class="button-row">${canSend() ? button(state.sent ? "Send again" : "Send my responses", "send-dialog", "button") : ""}${button("Print profile", "print")}${button("Export responses", "exports")}</div></div>
    ${resultTabs()}${resultPanel === "overview" ? overview(score) + recordNotes(current.rows)
      : resultPanel === "visits" ? visitPanel(visits) : bankPanel(score)}
    <div class="session-actions"><p class="hint">Use these results for self-understanding and dialogue.</p>
    ${button("Clear this browser’s pilot data", "confirm-reset", "text-button")}</div>`;
}

function caseStudy() {
  const person = portrayalProfile(portrayal);
  const firstName = { Maguire: "Tobey", Garfield: "Andrew", Holland: "Tom" };
  const cases = ArchetypeNotes.filter(entry => entry.portrayal);
  const selected = cases.find(entry => entry.portrayal === portrayal);
  return `<section class="page-intro"><div><p class="folio-label">V5.6 film exercise</p>
    <h1>The film compass</h1><p>Three film portrayals of Peter Parker on the same axes. One analyst estimated each portrayal’s ratings from scenes. Each portrayal has one profile, and each decision below names the role he was in.</p></div></section>
    <div class="film-picker" aria-label="Choose a portrayal">${cases.map(entry =>
      `<button type="button" data-action="portrayal" data-value="${entry.portrayal}" aria-pressed="${entry.portrayal === portrayal}" class="tone-${entry.color}">
      ${painting(entry)}<span>${firstName[entry.portrayal]} ${entry.portrayal}</span></button>`).join("")}</div>
    ${compassSection(cases.map(entry => ({name: entry.portrayal, profile: portrayalProfile(entry.portrayal),
      tone: entry.color, focus: entry.portrayal === portrayal})), "Three Peter Parkers")}
    <div class="section-heading case-details-heading"><h2>${firstName[portrayal]} ${portrayal}</h2>
      ${button("Read the illustrated entry", "archetype", "button quiet", `data-value="${selected.id}"`)}</div>
    <p class="hint">${person.pairs} of 80 scenarios could be rated on both options.</p>
    ${overview(person, false, false)}
    <section class="panel result-section"><h2>Decisions in context</h2><p class="hint">These are projected choices based on individual scenes.</p>
      <ul class="notes-list">${person.decisions.map(row => `<li><strong>${esc(row.context === "spider-man" ? "Spider-Man" : "Civilian")}.</strong>
      ${esc(row.reason.replace(/ \[[^\]]+\]/g, ""))}</li>`).join("")}</ul></section>`;
}

function method() {
  return `<div class="method-opening"><div class="intro"><p class="folio-label">Research pilot · V5.6</p><h1>How it works</h1>
    <p>The pilot explores how a person’s choices and preferences recur across situations.</p></div>
    <div class="formula-leaf"><span class="folio-label">Independent appeal ratings</span><strong>(A + B) ÷ 2</strong><span>Joint appeal</span></div></div>
    <section class="panel prose"><h2>Choice and appeal</h2><p>Choose what you would do, then rate the appeal of each option on its own. The four pair scores use the scenarios where you rated both options. Your reasons and examples describe the choices in context.</p>
    <h3>What the percentages represent</h3><p>The percentages describe fit to the ratings you gave. The chance of getting the same result on a later visit is a separate question. An average appeal of 1 gives a pole 0% depth and an average of 5 gives it 100%. A type circle is how far you sit inside all four of its poles at once: the four pole depths multiplied, the product fuzzy AND, so every letter counts. Nothing is divided up, so the sixteen circles share no fixed total. Strong appeal on both sides of a pair puts you deep inside both poles at once, and little appeal on either leaves you near the edge of both.</p>
    <p>${data.calibration ? `The ranges are calibrated from ${data.calibration.people} takers (${esc(data.calibration.date)}).`
      : `The ranges assume an average correlation of ${data.planning.scenarioInterItem} between single scenarios and narrow as more questions are rated. Retest data from real takers replace these assumptions through the calibration step.`}</p>
    <h3>Change between visits</h3><p>The comparison simulates two retests that differ only by measurement error. The circles count as moved only when they keep less depth than 95 of 100 such retests. Each pole counts as changed only when its change exceeds 1.96 times its combined error.</p>
    <h3>Circles inside circles</h3><p>Each check-in ends with two scenarios: your E/I situation every time and your S/N or T/F situation on alternate check-ins. Across the check-ins where both were measured, the profile shows how far each function sits inside its process pole and its attitude pole, and how far each strain circle sits inside its own function. The degree is the sum of min(inner, outer) divided by the sum of inner.</p>
    <h3>Visits and check-ins</h3><p>New sessions cover twenty facets, five for each preference pair. The second visit switches to the alternate situation for each facet, keeps the assigned fact and wording conditions, and reverses the option order. Saved twelve-question sessions repeat the situations in their original option order. Their question wording may change. Check-ins sample eight function patterns and nine circles for reactions under strain, and every strain statement appears twice. The agreement habit is read only from circles that carry both forward and reverse statements. Check-ins taken in different contexts appear as separate versions, scored on the statements they share, before the combined scores.</p>
    <h3>Question and scoring versions</h3><p>The research kit scores paired contrasts and reports type overlap on its own scale. This site scores each pole independently and multiplies four pole depths into a circle. Interpret the two kinds of scores on their own scales.</p>
    <p>The Site 5 bank revises four T/F situations (TF02A, TF02B, TF05A, TF05B) so that both options have a stated cost. JP02A now introduces its clicks before referring to them. Earlier responses keep their original question bank. The calibration cohort uses the revised bank and the 20-situation plan.</p>
    <h3>Where your data go</h3><p>Your responses are kept in the current browser. You can export them or clear them here. The downloaded JSON is the file the calibration step reads.${canSend() ? " “Send my responses” delivers the same file to the researcher, and only when you press it." : ""}</p></section>
    <section class="panel prose"><h2>Question bank</h2><p>Each family has two factual versions and two wordings.</p>
    ${data.axes.map(axis => `<details class="example"><summary>${names[axis]} · ${axis[0]} / ${axis[1]}</summary>
      ${Object.values(data.items).filter(item => item.axis === axis).map(item => `<details class="example"><summary>${esc(item.facet)} · ${item.id}</summary>
        <div><p>${esc(item.stem)}</p><ul><li>${esc(item.condition0)}</li><li>${esc(item.condition1)}</li></ul>
        <ul><li>${esc(item.prompt_a)}</li><li>${esc(item.prompt_b)}</li></ul>
        <p>${esc(item.option_a)}<br>${esc(item.option_b)}</p></div></details>`).join("")}</details>`).join("")}</section>
    <a href="https://seminarschools.com/polymyth/methodologylist/">Polymyth Methodologylist</a>`;
}

function activeQuestion() {
  if (view === "quiz") {
    const visit = unfinishedVisit();
    return visit.rows[visit.position];
  }
  const check = currentCheckin();
  return check.scenarios[check.scenarioIndex];
}

const needsRating = row => Boolean(row.choice) && row.choice !== "skip" && !(model.rating(row.appealA) && model.rating(row.appealB));

/* Updates counters, petals and prompts in place, without redrawing the page. */
function refreshCounts() {
  if (view === "quiz") {
    const visit = unfinishedVisit();
    const status = rowState(visit.rows[visit.position]);
    const navButton = document.querySelector('.question-nav [aria-current="step"]');
    if (navButton) {
      navButton.classList.toggle("answered", status === "filled");
      navButton.classList.toggle("partial", status === "partial");
    }
    const petal = document.querySelectorAll(".answer-bloom i")[visit.position];
    if (petal) {
      petal.classList.toggle("filled", status === "filled");
      petal.classList.toggle("partial", status === "partial");
    }
    const count = document.querySelector(".progress-panel .rated-count");
    if (count) count.textContent = `${ratedCount(visit)} of ${visit.rows.length} rated on both options`;
    const advance = document.querySelector("#advance");
    if (advance) advance.textContent = advanceLabel(visit);
  }
  const check = view === "checkin" ? currentCheckin() : null;
  if (view === "quiz" || check?.stage === "scenario") {
    const block = document.querySelector("#appeal-section");
    if (block) block.classList.toggle("needs-rating", needsRating(activeQuestion()));
  }
  if (check?.stage === "statements") {
    const counter = document.querySelector("#statement-count");
    if (counter) counter.textContent = `${check.ids.filter(id => model.rating(check.answers[id])).length} of ${check.ids.length} rated`;
  }
}

app.addEventListener("change", event => {
  if (event.target.matches("[data-import]")) {
    const file = event.target.files?.[0];
    if (file) importFile(file);
    return;
  }
  if (!event.target.matches("[data-atlas-filter]")) return;
  atlasPattern = event.target.value;
  show("atlas", false);
  app.querySelector("#atlas-pattern").focus({preventScroll: true});
});

app.addEventListener("input", event => {
  const el = event.target;
  if (el.dataset.context) {
    const session = view === "quiz" ? unfinishedVisit() : currentCheckin();
    session.context[el.dataset.context] = el.value;
  } else if (el.dataset.bank) {
    currentCheckin().answers[el.dataset.bank] = Number(el.value);
    document.querySelector("#row-" + el.dataset.bank)?.classList.toggle("done", true);
  } else if (el.dataset.field) {
    activeQuestion()[el.dataset.field] = el.dataset.field.startsWith("appeal") ? Number(el.value) : el.value;
  } else return;
  save();
  refreshCounts();
});

function changePosition(index) {
  unfinishedVisit().position = index;
  save();
  show("quiz");
}

function completeVisit() {
  const visit = unfinishedVisit();
  if (visit.position < visit.rows.length - 1) return changePosition(visit.position + 1);
  visit.completed = new Date().toISOString();
  resultPanel = state.visits.length === 1 ? "overview" : "visits";
  save();
  show("profile");
}

function saveCheckinStage(stage) {
  currentCheckin().stage = stage;
  save();
  show("checkin");
}

function importMarkup() {
  return `<p>Choose the JSON file you downloaded with Export responses. Importing replaces the test responses saved here. Download the current responses first if you want to keep them.</p>
    <label class="small-button quiet file-pick">Choose a file<input type="file" accept="application/json,.json" data-import></label>
    <p class="import-status hint" role="status"></p>`;
}

function dialog(title, markup) {
  const panel = document.createElement("dialog");
  panel.setAttribute("aria-label", title);
  panel.innerHTML = `<h2>${esc(title)}</h2>${markup}`;
  panel.addEventListener("close", () => panel.remove(), { once: true });
  app.append(panel);
  panel.showModal();
}

function download(filename, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

const actions = {
  home: () => show("home"),
  method: () => show("method"),
  case: () => show("case"),
  atlas: () => { atlasPattern = ""; show("atlas"); },
  archetype: el => { selectedArchetype = el.dataset.value; show("archetype"); },
  "archetype-type": el => { atlasPattern = el.dataset.value; show("atlas"); },
  start,
  jump: el => changePosition(Number(el.dataset.index)),
  previous: () => changePosition(Math.max(0, unfinishedVisit().position - 1)),
  advance: completeVisit,
  "clear-choice": () => {
    activeQuestion().choice = "";
    const selected = app.querySelector('input[name="choice"]:checked');
    if (selected) selected.checked = false;
    save();
    refreshCounts();
  },
  "clear-appeal": el => {
    const key = "appeal" + el.dataset.key;
    activeQuestion()[key] = null;
    const selected = app.querySelector('input[name="' + key + '"]:checked');
    if (selected) selected.checked = false;
    save();
    refreshCounts();
  },
  "clear-statement": el => {
    delete currentCheckin().answers[el.dataset.id];
    document.querySelector("#row-" + el.dataset.id)?.classList.toggle("done", false);
    const selected = app.querySelector('input[name="' + el.dataset.id + '"]:checked');
    if (selected) selected.checked = false;
    save();
    refreshCounts();
  },
  profile: () => show("profile"),
  "result-panel": el => { resultPanel = el.dataset.value; show("profile"); },
  "version-field": el => { versionField = el.dataset.value; show("profile", false); },
  "circle-sort": el => { circleSort = el.dataset.value; show("profile", false); },
  "flash-circle": el => {
    const card = document.querySelector("#circle-" + el.dataset.value);
    if (!card) return;
    card.scrollIntoView?.({ behavior: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    card.classList.remove("is-flash");
    void card.offsetWidth;
    card.classList.add("is-flash");
  },
  portrayal: el => {
    const changing = view === "case";
    portrayal = el.dataset.value;
    show("case", !changing);
    if (changing) app.querySelector('.film-picker [aria-pressed="true"]').focus({preventScroll: true});
  },
  retest: () => {
    if (state.visits.length === 1) { state.visits.push(newVisit(1)); save(); }
    show("quiz");
  },
  "new-check": startCheckin,
  "check-statements": () => saveCheckinStage("statements"),
  "check-scenario": () => { currentCheckin().scenarioIndex = 0; saveCheckinStage("scenario"); },
  "next-scenario": () => {
    const check = currentCheckin();
    check.scenarioIndex = Math.min(check.scenarios.length - 1, check.scenarioIndex + 1);
    saveCheckinStage("scenario");
  },
  "previous-scenario": () => {
    const check = currentCheckin();
    check.scenarioIndex = Math.max(0, check.scenarioIndex - 1);
    saveCheckinStage("scenario");
  },
  "finish-check": () => {
    currentCheckin().completed = new Date().toISOString();
    resultPanel = "checkins";
    save();
    show("profile");
  },
  print: () => window.print(),
  "import-dialog": () => dialog("Import your responses", importMarkup()),
  exports: () => dialog("Export your responses", `<p>Download the JSON file to save your place or continue on another device. It contains your private answers, visits, check-ins, context and version information. Keep it with the CSVs to identify which questions were shown.</p>
    <div class="button-row">${button("Download JSON", "json", "small-button")}
    ${button("Scenario CSV", "scenario-csv", "small-button quiet")}
    ${state.checkins.length ? button("Check-in ratings CSV", "bank-csv", "small-button quiet") +
      button("Check-in scenario CSV", "checkin-csv", "small-button quiet") : ""}${button("Close", "close-dialog", "small-button quiet")}</div>
    <h3 class="dialog-sub">Continue on another device</h3>${importMarkup()}`),
  "close-dialog": el => el.closest("dialog").close(),
  "send-dialog": () => dialog("Send your responses", `<p>This sends your answers, ratings, notes, dates, contexts and your random ID (${esc(state.id)}). It sends no name.</p>
    ${collectConfig().collectUrl ? "" : "<p>Your file downloads first. An email draft then opens: attach the downloaded file and send it.</p>"}
    ${state.sent ? `<p class="hint">Last sent ${esc(dateLabel(state.sent))}.</p>` : ""}
    <div class="button-row">${button("Send", "send", "small-button")}${button("Cancel", "close-dialog", "small-button quiet")}</div>`),
  send: async el => {
    const config = collectConfig();
    const panel = el.closest("dialog");
    const body = responseJson();
    const done = () => {
      state.sent = new Date().toISOString();
      save();
      panel?.close();
      show("profile", false);
    };
    if (config.collectUrl) {
      el.disabled = true;
      el.textContent = "Sending…";
      try {
        const response = await fetch(config.collectUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body });
        if (!response.ok) throw new Error(String(response.status));
        done();
        notice.textContent = "Sent. Thank you.";
      } catch {
        el.disabled = false;
        el.textContent = "Try again";
        notice.textContent = "Sending failed. Use Export responses to download your file instead.";
        panel?.querySelector(".send-error")?.remove();
        panel?.insertAdjacentHTML("beforeend", '<p class="send-error hint" role="alert">Sending failed. Check your connection, or download your file with Export responses.</p>');
      }
      return;
    }
    download(`polymyth-pilot-${state.id}.json`, body, "application/json");
    const subject = encodeURIComponent("Polymythpersonalitytest responses " + state.id);
    const text = encodeURIComponent(`My responses are attached: polymyth-pilot-${state.id}.json`);
    const link = document.createElement("a");
    link.href = `mailto:${encodeURIComponent(config.collectEmail).replace(/%40/g, "@")}?subject=${subject}&body=${text}`;
    document.body.append(link);
    link.click();
    link.remove();
    done();
  },
  json: () => download(`polymyth-pilot-${state.id}.json`, responseJson(), "application/json"),
  "scenario-csv": () => download("responses.csv", model.exportData(state).responsesCsv, "text/csv"),
  "bank-csv": () => download("checkin_ratings.csv", model.exportData(state).checkinRatingsCsv, "text/csv"),
  "checkin-csv": () => download("checkin_scenarios.csv", model.exportData(state).checkinScenariosCsv, "text/csv"),
  "confirm-reset": () => dialog("Clear saved responses?", `<p>This removes your visits and check-ins from this browser.</p>
    <div class="button-row">${button("Keep responses", "close-dialog")}${button("Clear responses", "reset", "button")}</div>`),
  reset: () => {
    try { localStorage.removeItem(storageKey); localStorage.removeItem(storageKey + ".unreadable"); } catch { /* Storage is already unavailable. */ }
    state = null;
    resultPanel = "overview";
    show("home");
  }
};

document.addEventListener("click", event => {
  const el = event.target.closest("button[data-action]");
  if (el && Object.hasOwn(actions, el.dataset.action)) actions[el.dataset.action](el);
});

if (canRoute) {
  addEventListener("popstate", () => show(viewForHash(location.hash), true, true));
  show(viewForHash(location.hash), false, true);
} else {
  show("home", false);
}
