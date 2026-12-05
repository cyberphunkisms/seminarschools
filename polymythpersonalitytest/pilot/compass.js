/* Two projections place each profile by its leans. Sphere size shows circle depth. */
const compassPlanes = [
  { title: "Information × judgment", x: "SN", flipX: true, y: "TF",
    west: "Sensing", east: "Intuition", north: "Thinking", south: "Feeling",
    groups: ["ST", "NT", "SF", "NF"] },
  { title: "Interaction × planning", x: "EI", flipX: false, y: "JP",
    west: "Introversion", east: "Extraversion", north: "Judging", south: "Perceiving",
    groups: ["IJ", "EJ", "IP", "EP"] },
];

const compassGroups = ["ST", "NT", "SF", "NF"];
const compassTones = ["indigo", "iris", "verdigris", "rose"];
const vensphereCodes = compassGroups.flatMap(pair =>
  ["I", "E"].flatMap(first => ["J", "P"].map(last => first + pair + last)));

function typeTone(code) {
  return compassTones[compassGroups.indexOf(code.slice(1, 3))];
}

function vensphere(profile) {
  return '<span class="vensphere" aria-hidden="true">' + vensphereCodes.map((code, index) => {
    const weight = profile.letter_circles[code].membership;
    if (!(weight > 0)) return "";
    const angle = Math.PI * index / 8;
    const left = (50 + 30 * Math.cos(angle)).toFixed(3);
    const top = (50 + 30 * Math.sin(angle)).toFixed(3);
    const size = (30 * Math.sqrt(weight)).toFixed(3);
    return `<i class="tone-${typeTone(code)}" style="--left:${left}%;--top:${top}%;--size:${size}%;--i:${index}"></i>`;
  }).join("") + '<b></b></span>';
}

function compassPoint(profile, plane) {
  const horizontal = profile.axes[plane.x]?.contrast;
  const vertical = profile.axes[plane.y]?.contrast;
  if (!Number.isFinite(horizontal) || !Number.isFinite(vertical)) return null;
  return { x: plane.flipX ? -horizontal : horizontal, y: vertical };
}

function compassSection(entries, title = "Your personality compass") {
  if (!entries.some(entry => compassPlanes.some(plane => compassPoint(entry.profile, plane)))) return "";
  const comparison = entries.length > 1;
  return `<section class="compass-folio result-section" aria-label="${esc(title)}">
    <div class="compass-intro"><div><h2>${esc(title)}</h2>
    <p>Two views show the same profile across all four preference pairs. Deeper circles make larger spheres, and spheres overlap freely.</p></div>
    <div class="compass-formula"><span>Preference score</span><strong>(A − B) ÷ 4</strong></div></div>
    ${comparison ? `<div class="compass-legend" aria-label="Plotted profiles">${entries.map(entry =>
      `<span class="tone-${entry.tone}"><i></i>${esc(entry.name)}</span>`).join("")}</div>` : ""}
    <div class="compass-book">${compassPlanes.map(plane => {
      const points = entries.map(entry => ({ ...entry, point: compassPoint(entry.profile, plane) }));
      const summary = points.map(({ name, point }) => point
        ? `${name}: horizontal ${decimal(point.x)}, vertical ${decimal(point.y)}`
        : `${name}: awaiting complete data`).join(". ");
      return `<figure class="compass-page">
        <figcaption>${plane.title}</figcaption>
        <div class="compass-north">${plane.north}</div>
        <div class="compass-field">
          <span class="compass-west">${plane.west}</span>
          <div class="compass-square" role="img" aria-label="${esc(summary)}">
            <div class="compass-quadrants" aria-hidden="true">${plane.groups.map((group, i) =>
              `<span class="tone-${compassTones[i]}">${group}</span>`).join("")}</div>
            ${points.filter(entry => entry.point).map(entry => {
              const left = (entry.point.x + 1) * 50;
              const top = (1 - entry.point.y) * 50;
              const complete = vensphereCodes.every(code => Number.isFinite(entry.profile.letter_circles[code].membership));
              return `<span class="compass-point tone-${entry.tone}${entry.focus ? " is-focus" : ""}"
                style="--left:${left}%;--top:${top}%"
                title="${esc(entry.name)} · ${decimal(entry.point.x)}, ${decimal(entry.point.y)}">
                ${entry.focus && complete ? vensphere(entry.profile) : '<i></i>'}</span>`;
            }).join("")}
          </div>
          <span class="compass-east">${plane.east}</span>
        </div>
        <div class="compass-south">${plane.south}</div>
        <div class="compass-values">${points.map(({name, point}) =>
          `<span>${comparison ? esc(name) + " " : ""}${point ? `(${decimal(point.x)}, ${decimal(point.y)})` : "More ratings needed"}</span>`).join("")}</div>
      </figure>`;
    }).join("")}</div>
    <p class="compass-caption">Axes run from −1 to +1. A midpoint can come from strong appeal on both sides or little appeal on either. The spheres tell those apart: both-sided appeal makes many large spheres, little appeal makes small ones.</p>
  </section>`;
}
