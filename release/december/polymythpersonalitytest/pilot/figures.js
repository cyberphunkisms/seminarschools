/* The shared sphere of figures, after design/prototypes/polymyth-venspheres.html.
   One shared sphere: Sensing to Intuition runs left to right, Thinking to Feeling top to bottom. Four overlapping group
   spheres (ST, NT, SF, NF) each hold four type spheres, offset by I/E across and J/P down. A figure sits where its
   circles pull it: the average of its type spheres' centres, weighted by how deep it sits in each. Myths have no
   responses, so their reading's type list weighs equally. Film portrayals use one analyst's scene ratings.
   The taker uses the circles from their own responses.
   Averages pull every figure toward the middle, so all positions are spread by the same factor (SPREAD) and kept inside
   the shared sphere; quadrants and relative placement do not change. */
const FigureSphere = (() => {
  const groups = { ST: [-0.34, -0.34], NT: [0.34, -0.34], SF: [-0.34, 0.34], NF: [0.34, 0.34] };
  const tones = { ST: "indigo", NT: "iris", SF: "verdigris", NF: "rose" };
  const centre = code => {
    const [gx, gy] = groups[code.slice(1, 3)];
    return [gx + (code[0] === "I" ? -0.17 : 0.17), gy + (code[3] === "J" ? -0.17 : 0.17)];
  };
  const types = Object.keys(groups).flatMap(group => ["I", "E"].flatMap(first => ["J", "P"].map(last => first + group + last)));
  const view = 1.12;
  const SPREAD = 1.6;
  const LIMIT = 0.93;
  const pct = value => ((value + view) / (2 * view) * 100).toFixed(3) + "%";

  function place(weights) {
    const entries = Object.entries(weights).filter(([, w]) => Number.isFinite(w) && w > 0);
    const total = entries.reduce((sum, [, w]) => sum + w, 0);
    if (!(total > 0)) return null;
    const [x, y] = entries.reduce(([sx, sy], [code, w]) => {
      const [cx, cy] = centre(code);
      return [sx + cx * w / total, sy + cy * w / total];
    }, [0, 0]);
    const r = Math.hypot(x, y) * SPREAD;
    const k = r > LIMIT ? LIMIT / r : 1;
    return [x * SPREAD * k, y * SPREAD * k];
  }

  /* Spread figures that land on the same spot. Labels sit on the outer side of their dot. */
  function arrange(points) {
    const placed = [];
    for (const point of points) {
      const twins = placed.filter(other => Math.hypot(other.x - point.x, other.y - point.y) < 0.03);
      if (twins.length) {
        const angle = (twins.length * 2.4) % (2 * Math.PI);
        point.x += 0.06 * Math.cos(angle);
        point.y += 0.06 * Math.sin(angle);
      }
      point.side = point.x < -0.02 ? "left" : "right";
      placed.push(point);
    }
    return placed;
  }

  /* Lays out the labels with their measured sizes, so they never overlap at any screen width.
     A label that has to move away from its dot gets a thin connector. */
  function settle(root) {
    const stage = root?.querySelector?.(".vs-stage");
    if (!stage || typeof stage.getBoundingClientRect !== "function") return;
    stage.querySelectorAll(".vs-link").forEach(link => link.remove());
    const labels = Array.from(stage.querySelectorAll(".vs-point"));
    labels.forEach(label => label.style.setProperty("--shift", "0px"));
    const frame = stage.getBoundingClientRect();
    const boxes = labels.map(label => {
      const r = label.getBoundingClientRect();
      return { label, top: r.top - frame.top, bottom: r.bottom - frame.top, left: r.left - frame.left, right: r.right - frame.left, shift: 0 };
    });
    for (let round = 0; round < 120; round++) {
      let moved = false;
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i], b = boxes[j];
          const at = a.top + a.shift, ab = a.bottom + a.shift, bt = b.top + b.shift, bb = b.bottom + b.shift;
          if (a.left < b.right + 2 && b.left < a.right + 2 && at < bb + 2 && bt < ab + 2) {
            const push = (Math.min(ab, bb) - Math.max(at, bt)) / 2 + 2;
            const up = at + ab <= bt + bb;
            a.shift += up ? -push : push;
            b.shift += up ? push : -push;
            moved = true;
          }
        }
      }
      for (const box of boxes) box.shift = Math.max(-box.top, Math.min(frame.height - box.bottom, box.shift));
      if (!moved) break;
    }
    for (const box of boxes) {
      box.label.style.setProperty("--shift", box.shift.toFixed(1) + "px");
      const dot = box.label.previousElementSibling;
      if (Math.abs(box.shift) < 9 || !dot) continue;
      const d = dot.getBoundingClientRect();
      const x1 = d.left + d.width / 2 - frame.left, y1 = d.top + d.height / 2 - frame.top;
      const x2 = box.label.classList.contains("vs-left") ? box.right : box.left;
      const y2 = (box.top + box.bottom) / 2 + box.shift;
      const link = document.createElement("span");
      link.className = "vs-link";
      link.setAttribute("aria-hidden", "true");
      link.style.cssText = `left:${x1}px;top:${y1}px;width:${Math.hypot(x2 - x1, y2 - y1)}px;transform:rotate(${Math.atan2(y2 - y1, x2 - x1)}rad)`;
      stage.append(link);
    }
  }

  function figures(userProfile) {
    const points = ArchetypeNotes.map(entry => {
      const weights = entry.portrayal
        ? PilotModel.profileFromAxes(PILOT_DATA.portrayals[entry.portrayal].axes).memberships
        : Object.fromEntries(entry.patterns.map(code => [code, 1]));
      const spot = place(weights);
      return spot && { id: entry.id, name: entry.portrayal ? entry.portrayal : entry.name, tone: entry.color,
        kind: entry.portrayal ? "film" : "myth", x: spot[0], y: spot[1] };
    }).filter(Boolean);
    const you = userProfile ? place(userProfile.memberships) : null;
    if (you) points.push({ id: "you", name: "You", tone: "rose", kind: "you", x: you[0], y: you[1] });
    return arrange(points);
  }

  function svg() {
    const ring = (cx, cy, r, tone, fill, extra = "") => `<g class="vs-sphere tone-${tone}" ${extra}>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#vs-light-${tone})" fill-opacity="${fill}" stroke="var(--paint)" stroke-opacity=".55" stroke-width=".006"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${(r * 0.53).toFixed(3)}" ry="${r}" transform="rotate(-19 ${cx} ${cy})" fill="none" stroke="var(--paint)" stroke-opacity=".2" stroke-width=".004"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${(r * 0.29).toFixed(3)}" transform="rotate(-19 ${cx} ${cy})" fill="none" stroke="var(--paint)" stroke-opacity=".2" stroke-width=".004"/></g>`;
    const gradients = ["indigo", "iris", "verdigris", "rose", "marigold"].map(tone => `<radialGradient id="vs-light-${tone}" cx="34%" cy="30%" r="75%">
      <stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="var(--${tone})" stop-opacity=".35"/><stop offset="1" stop-color="var(--${tone})" stop-opacity=".55"/></radialGradient>`).join("");
    return `<svg class="vs-svg" viewBox="${-view} ${-view} ${2 * view} ${2 * view}" aria-hidden="true" focusable="false">
      <defs>${gradients}</defs>
      ${ring(0, 0, 1, "marigold", 0.18)}
      <line x1="-1" y1="0" x2="1" y2="0" stroke="#71515d" stroke-opacity=".35" stroke-width=".005"/>
      <line x1="0" y1="-1" x2="0" y2="1" stroke="#71515d" stroke-opacity=".35" stroke-width=".005"/>
      ${Object.entries(groups).map(([code, [x, y]], i) => ring(x, y, 0.455, tones[code], 0.45, `style="--i:${i}"`)).join("")}
      ${types.map((code, i) => { const [x, y] = centre(code); return ring(x.toFixed(3), y.toFixed(3), 0.202, tones[code.slice(1, 3)], 0.35, `style="--i:${i + 4}"`); }).join("")}
      ${types.map(code => { const [x, y] = centre(code); return `<text x="${x.toFixed(3)}" y="${(y + 0.022).toFixed(3)}" class="vs-type">${code}</text>`; }).join("")}
      ${Object.keys(groups).map(code => `<text x="${Math.sign(groups[code][0]) * 0.86}" y="${Math.sign(groups[code][1]) * 0.86 + 0.02}" class="vs-group">${code}</text>`).join("")}
    </svg>`;
  }

  function render(userProfile, button) {
    const points = figures(userProfile);
    const evidence = { myth: "mythic interpretation", film: "analyst’s scene estimates", you: "your responses" };
    const summary = points.map(point => `${point.name}, ${evidence[point.kind]}, nearest ${nearest(point)}`).join(". ");
    return `<section class="panel result-section vs-panel" aria-labelledby="vs-title">
      <div class="section-head"><h2 id="vs-title">Figures in the shared sphere</h2></div>
      <p class="hint">Sensing to Intuition runs left to right, Thinking to Feeling top to bottom. Each figure sits where its circles pull it, so figures fall between types and overlap freely. Select one to open its entry.</p>
      <div class="vs-stage" role="group" aria-label="${esc(summary)}">
        <span class="vs-axis vs-s">S</span><span class="vs-axis vs-n">N</span><span class="vs-axis vs-t">T</span><span class="vs-axis vs-f">F</span>
        ${svg()}
        ${points.map((point, i) => `<span class="vs-dot-point vs-${point.kind} tone-${point.tone}" aria-hidden="true" style="--left:${pct(point.x)};--top:${pct(point.y)};--i:${i}"></span>` +
          button(point.name, point.kind === "you" ? "profile" : "archetype",
          `vs-point vs-${point.kind} vs-${point.side} tone-${point.tone}`,
          `${point.kind === "you" ? "" : `data-value="${point.id}"`} style="--left:${pct(point.x)};--top:${pct(point.y)};--i:${i}"
          aria-label="${esc(point.name)}, ${evidence[point.kind]}, nearest ${nearest(point)}"`)).join("")}
      </div>
      <p class="vs-key"><span><i class="vs-dot vs-myth"></i>Myth · types from the illustrated interpretation</span>
        <span><i class="vs-dot vs-film"></i>Film portrayal · one analyst’s estimates from scenes</span>
        ${userProfile ? '<span><i class="vs-dot vs-you"></i>You · responses from your latest completed visit</span>' : ""}</p>
    </section>`;
  }

  function nearest(point) {
    return types.slice().sort((a, b) => {
      const [ax, ay] = centre(a); const [bx, by] = centre(b);
      return Math.hypot(ax - point.x, ay - point.y) - Math.hypot(bx - point.x, by - point.y);
    })[0];
  }

  return { render, figures, centre, place, settle };
})();
