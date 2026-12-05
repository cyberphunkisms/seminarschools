/* Painted entries cross-reference the sixteen patterns as reading prompts. */
function painting(entry, eager = false) {
  return `<img src="art/${entry.id}.webp" alt="${esc(entry.alt)}" width="444" height="444"
    ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

function archetypeCard(entry) {
  return `<article class="archetype-card tone-${entry.color}">
    <button type="button" data-action="archetype" data-value="${entry.id}">
      <span class="card-painting">${painting(entry)}</span>
      <span class="card-caption"><span class="card-tradition">${esc(entry.tradition)}</span>
      <strong>${esc(entry.name)}</strong><span>${esc(entry.subtitle)}</span></span>
    </button>
  </article>`;
}

function archetypesPage() {
  const entries = atlasPattern ? ArchetypeNotes.filter(entry => entry.patterns.includes(atlasPattern)) : ArchetypeNotes;
  return `<section class="atlas-intro page-intro">
    <div><p class="folio-label">Polymythpersonalitytest</p><h1>Archetypes</h1>
    <p>Read a figure through the objects, places, and choices that carry its story.</p></div>
    <div class="atlas-filter"><label for="atlas-pattern">Explore a type pattern</label>
      <select id="atlas-pattern" data-atlas-filter><option value="">All sixteen patterns</option>
      ${data.types.map(code => `<option value="${code}"${atlasPattern === code ? " selected" : ""}>${code}</option>`).join("")}
      </select><p class="hint" role="status">${entries.length} ${entries.length === 1 ? "entry" : "entries"}</p></div>
  </section>
  ${FigureSphere.render(latestProfile(), button)}
  <p class="atlas-note">Myth entries link to themes you can read in the stories. Film entries link to their three deepest circles. Their profiles show all sixteen circles and uncertainty ranges.</p>
  <div class="archetype-grid">${entries.map(archetypeCard).join("")}</div>`;
}

function archetypePage() {
  const entry = ArchetypeNotes.find(note => note.id === selectedArchetype);
  if (!entry) return archetypesPage();
  return `<article class="archetype-folio tone-${entry.color}">
    <div class="folio-path">${button("All archetypes", "atlas", "text-button")}</div>
    <section class="archetype-opening">
      <figure class="folio-art">${painting(entry, true)}<figcaption>Interpretive painting</figcaption></figure>
      <div class="archetype-history">
        <p class="folio-label">${esc(entry.tradition)}</p><h1>${esc(entry.name)}</h1>
        <p class="folio-subtitle">${esc(entry.subtitle)}</p>
        <h2>History</h2><p>${esc(entry.history)}</p>
        <h2>Reading the pattern</h2><p>${esc(entry.reading)}</p>
        <div class="pattern-links" aria-label="Related patterns">${entry.patterns.map(code =>
          button(code, "archetype-type", "small-button quiet", `data-value="${code}"`)).join("")}</div>
        ${entry.portrayal ? button("View the film profile", "portrayal", "button", `data-value="${entry.portrayal}"`) : ""}
      </div>
    </section>
    <section class="symbols-section"><h2>Symbols</h2>
      <div class="symbols-grid">${entry.symbols.map(([name, stamp, reading, source]) =>
        `<details class="symbol-leaf"><summary><span class="symbol-stamp" aria-hidden="true">${stamp}</span>
          <span>${esc(name)}</span></summary><div><p>${esc(reading)}</p>
          <a href="${esc(entry.sources[source][1])}">${esc(entry.sources[source][0])}</a></div></details>`).join("")}</div>
    </section>
    <section class="source-leaf"><h2>Sources</h2><ul>${entry.sources.map(([name, url]) =>
      `<li><a href="${esc(url)}">${esc(name)}</a></li>`).join("")}</ul></section>
  </article>`;
}
