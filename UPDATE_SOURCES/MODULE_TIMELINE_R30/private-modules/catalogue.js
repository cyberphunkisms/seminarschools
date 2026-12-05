const list = document.getElementById('catalogue-list');
const filters = document.getElementById('catalogue-filters');
const browseBy = document.getElementById('browse-by');
const browseChoice = document.getElementById('browse-choice');
const browseLabel = document.getElementById('browse-label');
const queryField = document.getElementById('catalogue-query');
const resultCount = document.getElementById('catalogue-count');

const modules = [...list.children].map((card) => {
  const { works, courses = '', skills, sequences, moduleId } = card.dataset;
  const positions = JSON.parse(sequences);
  return {
    card,
    number: Number(moduleId),
    works: works.split('|').filter(Boolean),
    courses: courses.split('|').filter(Boolean),
    skills: skills.split('|').filter(Boolean),
    sequences: Object.keys(positions),
    positions,
  };
});

function showModules() {
  const view = browseBy.value;
  const selected = browseChoice.value;
  const ordered = [...modules].sort((first, second) => {
    if (view === 'sequences') {
      const firstPosition = first.positions[selected] ?? Infinity;
      const secondPosition = second.positions[selected] ?? Infinity;
      if (firstPosition !== secondPosition) return firstPosition - secondPosition;
    }
    return first.number - second.number;
  });

  const terms = queryField.value.trim().toLocaleLowerCase('en-CA').split(/\s+/).filter(Boolean);
  let visible = 0;
  for (const module of ordered) {
    const record = [module.number, module.card.textContent, ...module.works, ...module.skills, ...module.courses]
      .join(' ').toLocaleLowerCase('en-CA');
    module.card.hidden = (selected && !module[view].includes(selected)) || terms.some(term => !record.includes(term));
    if (!module.card.hidden) visible++;

    list.append(module.card);
  }
  resultCount.textContent = visible === 1 ? '1 lesson' : `${visible} lessons`;
}

function changeView() {
  const view = browseBy.value;
  const label = browseBy.selectedOptions[0].text;
  const choices = [...new Set(modules.flatMap((module) => module[view]))].sort();
  browseLabel.textContent = label;
  browseChoice.replaceChildren(
    new Option(`All ${view === 'sequences' ? 'sequences' : view}`, ''),
    ...choices.map((choice) => new Option(choice, choice)),
  );
  showModules();
}

if (modules.length > 1) {
  browseBy.addEventListener('change', changeView);
  browseChoice.addEventListener('change', showModules);
  queryField.addEventListener('input', showModules);
  changeView();
  filters.hidden = false;
}
