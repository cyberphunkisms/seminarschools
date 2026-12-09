(() => {
  'use strict';
  const root = document.querySelector('.cgc-shell');
  if (!root) return;
  const key = 'seminarschools.cgc1w.v1.';
  const get = name => {
    try { return JSON.parse(localStorage.getItem(key + name) || '{}'); }
    catch { return {}; }
  };
  const set = (name, value) => {
    try { localStorage.setItem(key + name, JSON.stringify(value)); return true; }
    catch { return false; }
  };
  const number = new Intl.NumberFormat('en-CA', { maximumFractionDigits: 2 });
  const filter = root.querySelector('#find-lesson');

  if (filter) {
    const levelFilter = root.querySelector('#lesson-level');
    filter.closest("form").hidden = false;
    const groups = [...root.querySelectorAll('[data-level]')];
    const filterStatus = root.querySelector('#found-lessons');
    const update = () => {
      const words = filter.value.toLocaleLowerCase('en-CA').trim().split(/\s+/u).filter(Boolean);
      let count = 0;
      for (const group of groups) {
        let groupCount = 0;
        for (const item of group.querySelectorAll('[data-course-row]')) {
          const match = (!levelFilter.value || levelFilter.value === group.dataset.level)
            && words.every(word => item.dataset.courseRow.includes(word));
          item.hidden = !match;
          if (match) groupCount++;
          const info = get(item.dataset.lesson);
          const flag = item.querySelector('[data-complete]');
          if (flag) flag.hidden = info?.finished !== Number(item.dataset.steps);
        }
        group.hidden = !groupCount;
        count += groupCount;
      }
      filterStatus.textContent = count === 1 ? '1 lesson' : `${count} lessons`;
    };
    filter.closest('form').addEventListener('submit', event => event.preventDefault());
    filter.addEventListener('input', update);
    levelFilter.addEventListener('change', update);
    window.addEventListener('pageshow', update);
    update();
  }

  const lesson = root.querySelector('[data-lesson-id]');
  if (!lesson) return;
  const lessonId = lesson.dataset.lessonId;
  const sections = [...lesson.querySelectorAll('[data-step]')];
  const outline = root.querySelector('.step-outline');
  if (outline && matchMedia('(max-width: 700px)').matches) outline.open = false;
  const saved = get(lessonId) || {};
  const state = {
    responses: saved.responses || {},
    completed: saved.completed || {},
    organizers: saved.organizers || {},
  };
  const progress = root.querySelector('#lesson-progress');
  const announce = () => {
    const finished = sections.filter(section => state.completed[section.id]).length;
    progress.textContent = `${finished} of ${sections.length} steps complete`;
    for (const link of root.querySelectorAll('[data-step-link]'))
      link.classList.toggle('complete', Boolean(state.completed[link.hash.slice(1)]));
    return set(lessonId, { ...state, finished });
  };

  for (const section of sections) {
    const response = section.querySelector('textarea');
    const organizer = [...section.querySelectorAll('[data-organizer]')];
    const done = section.querySelector('[data-mark]');
    const recordStatus = section.querySelector('[data-save-status]');
    for (const prior of section.querySelectorAll('[data-step-alias]')) {
      const notes = [];
      const previousResponse = state.responses[prior.id];
      if (previousResponse && previousResponse !== state.responses[section.id]) notes.push(previousResponse);
      for (const field of organizer) {
        const priorField = field.id.replace(section.id, prior.id);
        const value = state.organizers[priorField];
        if (value && !state.organizers[field.id]) state.organizers[field.id] = value;
        else if (value && value !== state.organizers[field.id]) notes.push(value);
        delete state.organizers[priorField];
      }
      if (notes.length) state.responses[section.id] = [
        state.responses[section.id], prior.dataset.oldTitle, ...notes,
      ].filter(Boolean).join('\n\n');
      if (state.completed[prior.id]) state.completed[section.id] = true;
      delete state.responses[prior.id];
      delete state.completed[prior.id];
    }
    response.value = state.responses[section.id] || '';
    for (const field of organizer) field.value = state.organizers[field.id] || '';
    done.hidden = false;
    const hasWork = () => response.value.trim() || organizer.some(field => field.value.trim());
    const showButton = () => {
      done.textContent = state.completed[section.id] ? 'Reopen step' : 'Mark step complete';
      done.disabled = !hasWork() && !state.completed[section.id];
    };
    const record = () => {
      state.responses[section.id] = response.value;
      for (const field of organizer) state.organizers[field.id] = field.value;
      if (!hasWork()) delete state.completed[section.id];
      recordStatus.textContent = announce() ? 'Saved on this device' : 'Kept for this visit';
      showButton();
    };
    response.addEventListener('input',record);
    for (const field of organizer) field.addEventListener('input',record);
    done.addEventListener('click', () => {
      if (state.completed[section.id]) delete state.completed[section.id];
      else if (hasWork()) state.completed[section.id] = true;
      announce();
      showButton();
    });
    showButton();
  }
  announce();
  const showActive = () => {
    const target = document.getElementById(location.hash.slice(1))?.closest('[data-step]');
    for (const link of root.querySelectorAll('[data-step-link]')) {
      if (target && link.hash === '#' + target.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  };
  window.addEventListener('hashchange', showActive);
  showActive();

  const models = {
    scale: { name: 'Scale calculator', fields: [['Map cm', 4], ['Scale denominator', 50000]], run: ([a, b]) => `${number.format(a * b / 100000)} km on the ground` },
    share: { name: 'Percentage calculator', fields: [['Group count', 100], ['Total population', 5000]], run: ([a, b]) => b > 0 && a <= b ? `${number.format(a / b * 100)}% of the total` : 'Enter a positive total at least as large as the group.' },
    water: { name: 'Water use calculator', fields: [['Litres per use', 8], ['Uses per week', 14], ['People sharing', 1]], run: ([a,b,c]) => c > 0 ? `${number.format(a * b / 7 / c)} litres per person per day` : 'Enter at least one person.' },
    population: { name: 'Population change calculator', fields: [['Births',120],['Deaths',85],['Arrivals',90],['Departures',55]], run: ([a,b,c,d]) => `Natural change ${number.format(a-b)}. Net migration ${number.format(c-d)}. Total change ${number.format(a-b+c-d)} people.` },
    budget: { name: 'Allocate ten tokens', fields:[['Table A',7],['Table B',2],['Table C',1]], run: values => {
      const delta = 10 - values.reduce((sum, value) => sum + value, 0);
      return delta === 0 ? 'All ten tokens allocated. Compare the three shares and explain your rule.' :
        delta > 0 ? `${number.format(delta)} tokens left to allocate.` : `Remove ${number.format(-delta)} tokens to meet the budget.`;
    } },
  };

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  for (const mount of lesson.querySelectorAll('[data-experiment]')) {
    if (mount.dataset.experiment === 'climate') {
      climate(mount);
      continue;
    }
    const model = models[mount.dataset.experiment];
    if (!model) continue;
    const box = element('fieldset');
    box.className = 'experiment';
    box.append(element('legend', model.name));
    const fields = element('div');
    fields.className = 'fields';
    const output = element('output');
    output.setAttribute('aria-live','polite');
    const inputs = model.fields.map(([label, sample]) => {
      const caption = element('label', label);
      const input = element('input');
      input.type = 'number';
      input.min = '0';
      input.step = 'any';
      input.value = sample;
      caption.append(input);
      fields.append(caption);
      return input;
    });
    const calculate = () => {
      const numbers = inputs.map(input => input.valueAsNumber);
      output.textContent = numbers.every(v => Number.isFinite(v) && v >= 0)
        ? model.run(numbers) : 'Enter a non-negative number in each field.';
    };
    box.append(fields, output);
    box.addEventListener('input', calculate);
    mount.append(box);
    calculate();
  }

  function climate(mount) {
    const stationData = {
      A: [[-5.8,-6,-1.7,3.6,9.4,14.7,18.3,18.1,13.8,8.5,3.4,-3],
           [146.9,119.1,122.6,124.4,110.5,98.4,96.8,109.6,94.9,128.9,154.4,167]],
      B: [[-17,-13,-5.8,4.4,11.5,16,18.2,17.3,11.2,4.5,-6.2,-14.3],
           [15.2,10.3,14.7,23.9,49.4,61.1,60.1,38.8,30.7,16.7,13.3,15.9]],
    };
    const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
    const box = element('fieldset');
    box.className = 'experiment';
    box.append(element('legend','Compare the two stations'));
    const select = element('select');
    select.append(new Option('Station A','A'), new Option('Station B','B'));
    const label = element('label','Climate station');
    label.append(select);
    const canvas = element('canvas');
    canvas.width = 640;
    canvas.height = 250;
    canvas.setAttribute('aria-hidden','true');
    const context = canvas.getContext('2d');
    const disclosure = element('details');
    const summary = element('summary','Read the monthly data');
    const table = element('table');
    const tableScroll = element('div');
    tableScroll.className = 'experiment-table-scroll';
    tableScroll.tabIndex = 0;
    tableScroll.setAttribute('role', 'region');
    tableScroll.setAttribute('aria-label', 'Monthly climate data');
    tableScroll.append(table);
    disclosure.append(summary, tableScroll);
    box.append(label, canvas, disclosure);
    mount.append(box);

    function render() {
      const [temps, rain] = stationData[select.value];
      const x = n => 67 + 45 * n;
      const wet = n => 205 - n;
      const hot = n => 115 - 4 * n;
      if (context) {
        context.clearRect(0,0,640,250);
        context.font = '12px sans-serif';
        context.fillStyle = '#a9ccde';
        context.fillText('mm',16,19);
        context.fillStyle = '#f2b987';
        context.fillText('°C',614,19);
        for (const level of [0,50,100,150]) {
          context.strokeStyle = '#735d52';
          context.beginPath();
          context.moveTo(47,wet(level));
          context.lineTo(603,wet(level));
          context.stroke();
          context.fillStyle = '#a9ccde';
          context.fillText(String(level),12,wet(level)+4);
        }
        for (const temp of [-20,-10,0,10,20]) {
          context.fillStyle = '#f2b987';
          context.fillText(String(temp),612,hot(temp)+4);
        }
        for (let month = 0; month < 12; month++) {
          context.fillStyle = '#79acc5';
          context.fillRect(x(month)-9,wet(rain[month]),18,rain[month]);
          context.fillStyle = '#f5eee2';
          context.fillText(months[month],x(month)-10,225);
        }
        context.beginPath();
        context.strokeStyle = '#f2b987';
        context.lineWidth = 3;
        for (let month = 0; month < 12; month++) {
          if (month === 0) context.moveTo(x(month),hot(temps[month]));
          else context.lineTo(x(month),hot(temps[month]));
        }
        context.stroke();
        context.lineWidth = 1;
      }
      table.replaceChildren();
      const head = table.createTHead().insertRow();
      for (const heading of ['Month','Temperature °C','Precipitation mm']) {
        const th = element('th',heading);
        th.scope = 'col';
        head.append(th);
      }
      const body = table.createTBody();
      months.forEach((month, i) => {
        const row = body.insertRow();
        for (const value of [month, temps[i], rain[i]]) row.insertCell().textContent = value;
      });
    }

    select.addEventListener('change', render);
    render();
  }
})();
