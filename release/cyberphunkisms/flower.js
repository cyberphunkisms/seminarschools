(() => {
  'use strict';
  const mount = document.getElementById('collection-flower');
  const intro = mount?.closest('.garden-intro');
  const rows = [...document.querySelectorAll('li.post-entry[data-section]')];
  if (!intro || !rows.length || mount.querySelector('button')) return;

  const groups = new Map();
  for (const row of rows) {
    const id = row.dataset.section;
    if (!groups.has(id)) groups.set(id, {label: row.querySelector('a.post-section').textContent.trim(), count: 0});
    groups.get(id).count++;
  }

  function button(text) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    return b;
  }
  const toggle = button('Collections');
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 204;
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('2d');
  if (context) {
    // The same seven petals and orbital paths as the homepage project circle.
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
    context.scale(2, 2);
    flower({x: 80, y: 51}, 42);
    toggle.prepend(canvas);
  }
  const chooser = document.createElement('div');
  chooser.id = 'flower-collections';
  chooser.setAttribute('role', 'group');
  chooser.setAttribute('aria-label', 'Filter by collection');
  toggle.setAttribute('aria-controls', chooser.id);
  const summary = document.createElement('div');
  summary.className = 'flower-summary';
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  const reset = button('Show all');
  summary.append(status, reset);
  summary.hidden = true;
  mount.append(toggle);
  intro.after(chooser, summary);

  let selected = '';
  function expand(open) {
    toggle.setAttribute('aria-expanded', String(open));
    chooser.hidden = !open;
    summary.hidden = open || !selected;
  }
  function filter(id) {
    selected = id;
    for (const row of rows) row.hidden = Boolean(id && row.dataset.section !== id);
    for (const choice of chooser.children) choice.setAttribute('aria-pressed', String(choice.value === id));
    const group = groups.get(id);
    status.textContent = group ? group.label + ' · ' + group.count + (group.count === 1 ? ' post' : ' posts') : '';
  }
  const tints = ['#f6cd9b', '#e9aa9f', '#c8d69b', '#eac686', '#a5cfb7', '#c2b7e2', '#f1bfac'];
  for (const [id, group] of [['', {label: 'Show all', count: rows.length}], ...groups]) {
    const choice = button(group.label);
    choice.value = id;
    const count = document.createElement('span');
    count.textContent = group.count;
    choice.append(count);
    choice.style.setProperty('--petal', tints[chooser.children.length % tints.length]);
    choice.addEventListener('click', () => filter(id));
    chooser.append(choice);
  }
  filter('');
  expand(false);
  reset.addEventListener('click', () => {
    filter('');
    summary.hidden = true;
    toggle.focus({preventScroll: true});
  });
  // Use the homepage direction. A swipe left opens the flower, right retracts it.
  let start, swiped = false;
  toggle.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    swiped = false;
    start = e;
    toggle.setPointerCapture(e.pointerId);
  });
  toggle.addEventListener('pointercancel', () => { start = null; });
  toggle.addEventListener('pointerup', e => {
    if (start?.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.clientX, dy = e.clientY - start.clientY;
    start = null;
    swiped = Math.abs(dx) > Math.max(26, Math.abs(dy) * 1.25);
    if (swiped) expand(dx < 0);
  });
  toggle.addEventListener('click', e => {
    if (!swiped || !e.detail) expand(chooser.hidden);
    swiped = false;
  });
  toggle.addEventListener('keydown', e => {
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.altKey && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      expand(e.key === 'ArrowLeft');
    }
  });
  for (const target of [toggle, chooser]) {
    target.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !chooser.hidden) {
        expand(false);
        toggle.focus({preventScroll: true});
      }
    });
  }
})();
