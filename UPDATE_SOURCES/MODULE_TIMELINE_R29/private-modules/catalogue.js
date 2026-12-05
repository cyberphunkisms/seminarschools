const list = document.getElementById('catalogue-list');
const filters = document.getElementById('catalogue-filters');
const browseBy = document.getElementById('browse-by');
const browseChoice = document.getElementById('browse-choice');
const browseLabel = document.getElementById('browse-label');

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

  for (const module of ordered) {
    module.card.hidden = !!selected && !module[view].includes(selected);
    list.append(module.card);
  }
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
  changeView();
  filters.hidden = false;
}
