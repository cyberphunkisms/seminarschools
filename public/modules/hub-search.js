(() => {
  'use strict';
  const form = document.querySelector('.module-search');
  if (!form) return;
  const search = form.querySelector('input');
  const results = form.querySelector('output');
  const sections = [...document.querySelectorAll('#catalogue > details')];
  const entries = [...document.querySelectorAll('#start article[id^="module-"], #catalogue article[id^="module-"]')];
  const labels = entries.map(article => ({
    item: article.closest('li'),
    number: article.id.slice('module-'.length),
    text: article.textContent.toLocaleLowerCase('en-CA'),
  }));
  const initiallyOpen = new Set(sections.filter(section => section.open));
  let filtering = false;
  form.hidden = false;
  form.addEventListener('submit', event => event.preventDefault());
  search.addEventListener('input', update);
  function update() {
    const query = search.value.trim().toLocaleLowerCase('en-CA');
    const words = query.split(/\s+/).filter(Boolean);
    const number = /^(?:module\s+)?(\d+)$/.exec(query);
    const active = new Set();
    const sectionsWithMatches = new Set();
    for (const entry of labels) {
      const match = number ? Number(entry.number) === Number(number[1]) : words.every(word => entry.text.includes(word));
      entry.item.hidden = !match;
      if (match) {
        active.add(entry.number);
        sectionsWithMatches.add(entry.item.closest('details'));
      }
    }
    for (const section of sections) {
      section.hidden = !sectionsWithMatches.has(section);
      if (query) section.open = !section.hidden;
      else if (filtering) section.open = initiallyOpen.has(section);
    }
    filtering = Boolean(query);
    results.textContent = active.size === 1 ? '1 numbered lesson' : `${active.size} numbered lessons`;
  }
  update();
})();
