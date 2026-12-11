(function (factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
    return;
  }
  const data = document.getElementById('home-web-data');
  if (data) api.mount(JSON.parse(data.textContent), document, window);
})(function () {
  'use strict';

  function createNavigator(data) {
    const nodes = new Map(data.nodes.map(node => [node.id, node]));
    const parents = new Map();
    const seen = new Set();
    if (nodes.size !== data.nodes.length || !nodes.has(data.root)) throw new Error('Invalid project tree data');

    function visit(id) {
      if (seen.has(id) || !nodes.has(id)) throw new Error('Invalid project tree branch: ' + id);
      seen.add(id);
      for (const child of nodes.get(id).children) {
        parents.set(child, id);
        visit(child);
      }
    }
    visit(data.root);
    if (seen.size !== nodes.size) throw new Error('Unreachable project tree branch');

    const state = { groupId: data.root, selectedId: null };
    function open(id) {
      const node = nodes.get(id);
      if (!node) return false;
      state.groupId = node.children.length ? id : parents.get(id);
      state.selectedId = node.children.length ? null : id;
      return true;
    }
    function activeId() {
      return state.selectedId || state.groupId;
    }
    function path(id = activeId()) {
      const result = [];
      while (id && nodes.has(id)) {
        result.unshift(nodes.get(id));
        id = parents.get(id);
      }
      return result;
    }
    function stepUp() {
      const id = activeId();
      if (id === data.root) return null;
      open(parents.get(id));
      return id;
    }
    function toggle(id) {
      if (!nodes.get(id)?.children.length) return false;
      return open(path().some(node => node.id === id) ? parents.get(id) : id);
    }
    function restore(search) {
      const project = search.get('project');
      const branch = search.get('web');
      open(nodes.has(project) ? project : nodes.has(branch) ? branch : data.root);
    }
    return { nodes, parents, state, open, activeId, path, stepUp, toggle, restore };
  }

  function buildStems(stage, nav, win) {
    const canvas = stage.querySelector('canvas');
    const context = canvas.getContext('2d');
    if (!context) return () => {};
    const motion = win.matchMedia('(prefers-reduced-motion: reduce)');
    const contrast = win.matchMedia('(forced-colors: active)');
    const rootBloom = stage.querySelector('.branch-root-bloom');
    let frame = 0;
    let started = new Map();

    function centre(element, origin) {
      const rect = element.getBoundingClientRect();
      return { x: rect.left + rect.width / 2 - origin.left, y: rect.top + rect.height / 2 - origin.top };
    }
    function cubic([a, b, c, d], t) {
      const rest = 1 - t;
      return {
        x: rest ** 3 * a.x + 3 * rest ** 2 * t * b.x + 3 * rest * t ** 2 * c.x + t ** 3 * d.x,
        y: rest ** 3 * a.y + 3 * rest ** 2 * t * b.y + 3 * rest * t ** 2 * c.y + t ** 3 * d.y,
      };
    }
    function lit(color, fraction) {
      const parchment = [242, 222, 183];
      return '#' + parchment.map((value, i) => {
        const base = Number.parseInt(color.slice(1 + i * 2, 3 + i * 2), 16);
        return Math.round(base + fraction * (value - base)).toString(16).padStart(2, '0');
      }).join('');
    }
    function leaf(curve, position, size, side, color) {
      const here = cubic(curve, position);
      const next = cubic(curve, position + .025);
      context.save();
      context.translate(here.x, here.y);
      context.rotate(Math.atan2(next.y - here.y, next.x - here.x) + side * .45);
      context.scale(1, side);
      context.beginPath();
      context.moveTo(0, 0);
      context.quadraticCurveTo(size * .2, -size * .78, size, -size * .42);
      context.quadraticCurveTo(size * .75, size * .18, 0, 0);
      context.fillStyle = color;
      context.fill();
      context.strokeStyle = color;
      context.lineWidth = .65;
      context.stroke();
      context.restore();
    }
    function flower(bloom, radius) {
      context.save();
      context.translate(bloom.x, bloom.y);
      context.lineWidth = .8;
      for (const [orbit, tilt] of [[1.28, -.5], [1.64, .55], [1.98, -.4]]) {
        context.beginPath();
        context.ellipse(0, 0, radius * orbit, radius * orbit * .45, tilt, 0, 2 * Math.PI);
        context.strokeStyle = orbit < 1.4 ? '#edc78c6a' : '#d9d6aa36';
        context.stroke();
      }
      const petals = ['#f6cd9b', '#e9aa9f', '#c8d69b', '#eac686', '#a5cfb7', '#c2b7e2', '#f1bfac'];
      for (const [index, color] of petals.entries()) {
        context.save();
        context.rotate(index * 2 * Math.PI / petals.length + .11);
        context.beginPath();
        context.moveTo(0, 0);
        context.bezierCurveTo(radius * .63, -radius * .16, radius * .49, -radius * .82, 0, -radius);
        context.bezierCurveTo(-radius * .43, -radius * .8, -radius * .47, -radius * .35, 0, 0);
        const blush = context.createLinearGradient(0, 0, 0, -radius);
        blush.addColorStop(0, color + '0c');
        blush.addColorStop(1, color + '9a');
        context.fillStyle = blush;
        context.strokeStyle = color + 'cb';
        context.fill();
        context.stroke();
        context.restore();
      }
      context.shadowColor = '#ffe3ae';
      context.shadowBlur = 14;
      context.fillStyle = '#ffe3ae';
      context.beginPath();
      context.arc(0, 0, radius * .12, 0, 2 * Math.PI);
      context.fill();
      context.restore();
    }

    function measure(animate = false) {
      win.cancelAnimationFrame(frame);
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const scale = Math.min(win.devicePixelRatio || 1, 2, 4096 / Math.max(rect.width, rect.height));
      canvas.width = Math.ceil(rect.width * scale);
      canvas.height = Math.ceil(rect.height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);

      const root = centre(rootBloom, rect);
      const compact = rootBloom.getBoundingClientRect().width < 45;
      const anchors = new Map([[nav.path()[0].id, root]]);
      const active = new Set(nav.path().map(node => node.id));
      const edges = [];
      const spines = new Map();
      const now = win.performance.now();
      const nextStarted = new Map();
      for (const bloom of stage.querySelectorAll('[data-stem]')) {
        if (!bloom.getClientRects().length) continue;
        const id = bloom.dataset.stem;
        const node = nav.nodes.get(id);
        const parent = nav.parents.get(id);
        const from = anchors.get(parent);
        const to = centre(bloom, rect);
        anchors.set(id, to);
        const distance = to.x - from.x;
        const isTop = from === root;
        const selected = active.has(id);
        let stem = from;
        if (compact || !isTop) {
          const side = Math.min(distance * .36, 24);
          const spine = spines.get(parent) || {
            from, end: from.y, color: parent === nav.path()[0].id ? '#bfae82' : nav.nodes.get(parent).color,
            at: y => ({ x: from.x + side * (1 - Math.exp(-(y - from.y) / 57)), y }),
          };
          const join = Math.max(from.y, to.y - (compact ? 14 : 30));
          spine.end = Math.max(join, spine.end);
          stem = spine.at(join);
          spines.set(parent, spine);
        }
        const span = to.x - stem.x;
        const curve = [
          stem,
          { x: stem.x + span * (isTop && !compact ? .55 : .18), y: stem.y + (to.y - stem.y) * .09 },
          { x: to.x - span * .35, y: to.y },
          to,
        ];
        const start = started.get(id) ?? (animate && !motion.matches ? now : 0);
        nextStarted.set(id, start);
        edges.push({ curve, node, isTop, selected, start, distance });
      }
      started = nextStarted;

      function draw(time) {
        context.clearRect(0, 0, rect.width, rect.height);
        let growing = false;
        for (const spine of spines.values()) {
          context.strokeStyle = contrast.matches ? 'CanvasText' : lit(spine.color, .31);
          context.lineWidth = 1.25;
          context.globalAlpha = .52;
          context.beginPath();
          context.moveTo(spine.from.x, spine.from.y);
          for (let i = 1; i <= 18; i += 1) {
            const { x, y } = spine.at(spine.from.y + (spine.end - spine.from.y) * i / 18);
            context.lineTo(x, y);
          }
          context.stroke();
        }
        for (const { curve, node, isTop, selected, start, distance } of edges) {
          const elapsed = Math.max(0, time - start);
          const fraction = motion.matches || start === 0 ? 1 : Math.min(1, elapsed / 460);
          const progress = 1 - (1 - fraction) ** 3;
          growing ||= fraction < 1;
          const color = contrast.matches ? 'CanvasText' : lit(node.color, selected ? .43 : .22);
          context.lineCap = 'round';
          context.lineWidth = selected ? 2 : isTop ? 1.35 : 1;
          context.strokeStyle = color;
          context.globalAlpha = selected ? .98 : isTop ? .84 : .58;
          context.beginPath();
          context.moveTo(curve[0].x, curve[0].y);
          if (progress === 1) {
            context.bezierCurveTo(curve[1].x, curve[1].y, curve[2].x, curve[2].y, curve[3].x, curve[3].y);
          } else {
            for (let sample = 1; sample <= 18; sample += 1) {
              const { x, y } = cubic(curve, progress * sample / 18);
              context.lineTo(x, y);
            }
          }
          context.stroke();
          if (!contrast.matches && !compact && distance > 47 && progress > .73) {
            context.globalAlpha = selected ? .55 : .33;
            leaf(curve, isTop ? .57 : .69, isTop ? 20 : 12, isTop ? -1 : 1, color);
            if (isTop && distance > 100) leaf(curve, .73, 16, 1, color);
          }
        }
        context.globalAlpha = 1;
        if (!contrast.matches) flower(root, compact ? 11 : 28);
        if (growing) frame = win.requestAnimationFrame(draw);
      }
      draw(now);
    }

    const observer = new win.ResizeObserver(() => measure());
    observer.observe(stage);
    motion.addEventListener('change', () => measure());
    contrast.addEventListener('change', () => measure());
    stage.ownerDocument.fonts?.ready.then(() => measure());
    return measure;
  }

  function mount(data, doc, win) {
    const section = doc.getElementById('project-web');
    const explorer = doc.getElementById('branch-explorer');
    const list = doc.getElementById('branch-list');
    const trail = explorer.querySelector('.branch-path');
    const crumbs = trail.querySelector('ol');
    const status = doc.getElementById('branch-status');
    const nav = createNavigator(data);
    const items = new Map();

    function element(tag, className, text) {
      const result = doc.createElement(tag);
      if (className) result.className = className;
      if (text) result.textContent = text;
      return result;
    }
    function mark(className, text) {
      const span = element('span', className, text);
      span.setAttribute('aria-hidden', 'true');
      return span;
    }
    function pathUrl(id) {
      const url = new URL(win.location.href);
      url.searchParams.delete('web');
      url.searchParams.delete('project');
      if (id !== data.root) {
        const group = nav.nodes.get(id).children.length ? id : nav.parents.get(id);
        if (group !== data.root) url.searchParams.set('web', group);
        if (group !== id) url.searchParams.set('project', id);
      }
      return url;
    }
    function change(callback, focusId) {
      if (!callback()) return;
      const url = pathUrl(nav.activeId());
      if (url.href !== win.location.href) win.history.pushState(null, '', url);
      render(true);
      if (focusId) items.get(focusId)?.control.focus({ preventScroll: true });
    }
    function relatedLinks(node) {
      const related = new Set();
      for (const [left, right] of data.related) {
        if (left === node.id) related.add(right);
        if (right === node.id) related.add(left);
      }
      if (!related.size) return null;
      const links = element('div', 'branch-related');
      links.hidden = true;
      links.append(element('span', 'branch-related-label', 'Related'));
      for (const id of related) {
        const link = element('a', '', nav.nodes.get(id).label);
        const url = pathUrl(id);
        url.hash = 'project-web';
        link.href = url;
        link.addEventListener('click', event => {
          if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
          event.preventDefault();
          change(() => nav.open(id));
          const control = items.get(id).control;
          control.focus({ preventScroll: true });
          control.scrollIntoView({ block: 'nearest' });
        });
        links.append(link);
      }
      return links;
    }
    function item(id, depth) {
      const node = nav.nodes.get(id);
      const li = element('li', 'branch-item');
      li.dataset.branch = id;
      li.dataset.depth = String(depth);
      li.style.setProperty('--branch-colour', node.color);
      const row = element('div', 'branch-row');
      const hasChildren = node.children.length > 0;
      const control = element(hasChildren ? 'button' : 'a', 'branch-control');
      const stem = mark('branch-bloom');
      stem.dataset.stem = id;
      const text = element('span', 'branch-text');
      const label = element('span', 'branch-label', node.label);
      label.id = 'branch-label-' + id;
      text.append(label);
      control.id = 'branch-control-' + id;
      control.setAttribute('aria-labelledby', label.id);
      if (node.description && !node.id.startsWith('lessons-')) {
        const description = element('span', 'branch-description', node.description);
        description.id = 'branch-description-' + id;
        text.append(description);
        control.setAttribute('aria-describedby', description.id);
      }
      const note = node.access || (node.prototype ? 'Prototype' : node.comingSoon ? 'Coming soon' : '');
      if (note) {
        const badge = element('span', 'branch-note', note);
        badge.id = 'branch-note-' + id;
        text.append(badge);
        control.setAttribute('aria-describedby', [control.getAttribute('aria-describedby'), badge.id].filter(Boolean).join(' '));
      }
      const sign = mark('branch-sign', hasChildren ? '+' : '↗');
      control.append(stem, text, sign);
      row.append(control);
      li.append(row);

      let children;
      if (hasChildren) {
        children = element('ul', 'branch-children');
        children.id = 'branch-children-' + id;
        control.type = 'button';
        control.setAttribute('aria-controls', children.id);
        control.addEventListener('click', () => change(() => nav.toggle(id)));
        if (node.href) {
          const visit = element('a', 'branch-visit', '↗');
          visit.href = node.href;
          visit.setAttribute('aria-label', 'Visit ' + node.label);
          visit.title = 'Visit ' + node.label;
          row.append(visit);
        }
        li.append(children);
        for (const child of node.children) children.append(item(child, depth + 1));
      } else {
        control.href = node.href;
      }
      const related = relatedLinks(node);
      if (related) row.after(related);
      items.set(id, { li, control, children, sign, related });
      return li;
    }
    function render(animate, announce = true) {
      const path = nav.path();
      const active = nav.activeId();
      const open = new Set(path.filter(node => node.children.length).map(node => node.id));
      for (const [id, { li, control, children, sign, related }] of items) {
        li.toggleAttribute('data-on-path', active !== data.root && path.some(node => node.id === id));
        if (id === data.about) li.hidden = !path.some(node => node.id === id);
        if (children) {
          children.hidden = !open.has(id);
          control.setAttribute('aria-expanded', String(!children.hidden));
          sign.textContent = children.hidden ? '+' : '−';
        }
        if (related) related.hidden = id !== active;
      }
      trail.hidden = path.length < 2;
      crumbs.replaceChildren();
      for (const [index, node] of path.entries()) {
        const crumb = element('li');
        if (node.id === active) {
          crumb.append(element('span', '', node.label));
          crumb.setAttribute('aria-current', 'location');
        } else {
          const button = element('button', '', node.id === data.root ? 'Project tree' : node.label);
          button.type = 'button';
          button.addEventListener('click', () => {
            const focusId = items.has(node.id) ? node.id : path[index + 1]?.id;
            change(() => nav.open(node.id), focusId === data.about ? null : focusId);
            if (focusId === data.about) section.focus();
          });
          crumb.append(button);
        }
        crumbs.append(crumb);
      }
      const node = nav.nodes.get(active);
      if (announce) {
        status.textContent = active === data.root ? 'All project branches' : node.children.length
          ? node.label + ' expanded. ' + node.children.length + (node.children.length === 1 ? ' branch.' : ' branches.')
          : node.label;
      }
      section.dataset.webGroup = nav.state.groupId;
      drawStems(animate);
    }

    nav.restore(new URL(win.location.href).searchParams);
    for (const id of nav.nodes.get(data.root).children) list.append(item(id, 1));
    explorer.hidden = false;
    const drawStems = buildStems(explorer.querySelector('.branch-stage'), nav, win);
    render(false, false);
    section.dataset.webReady = 'true';

    section.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || nav.activeId() === data.root) return;
      event.preventDefault();
      const focusId = nav.activeId();
      change(() => nav.stepUp(), focusId === data.about ? null : focusId);
      if (focusId === data.about) section.focus();
    });
    win.addEventListener('popstate', () => {
      const previousFocus = doc.activeElement;
      nav.restore(new URL(win.location.href).searchParams);
      render(false);
      if (section.contains(previousFocus) && !previousFocus.getClientRects().length) {
        (items.get(nav.activeId())?.control || section).focus({ preventScroll: true });
      }
    });
    return nav;
  }

  return { createNavigator, mount };
});
