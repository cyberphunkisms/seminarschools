const moduleId = document.querySelector('meta[name="seminar-self-review"]')?.content;
const clearChecks = [];

function savedChecks(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveChecks(key, values) {
  try {
    if (values.some(Boolean)) localStorage.setItem(key, JSON.stringify(values));
    else localStorage.removeItem(key);
  } catch {
    // Reviewing still works when the browser denies storage.
  }
}

function addReview(block) {
  const criteria = [...block.querySelectorAll(':scope > details')].find((detail) =>
    detail.querySelector('summary')?.textContent.trim() === 'Check your answer');
  const items = [...criteria?.querySelectorAll(':scope > ul > li') ?? []];
  if (!items.length) return;

  const key = `seminar-schools-self-review-v2/${moduleId}/${block.dataset.question}`;
  const saved = savedChecks(key);
  const instruction = document.createElement('p');
  instruction.className = 'self-review-instruction';
  instruction.textContent = 'Find a detail in your answer for each check you mark.';
  criteria.querySelector('summary').after(instruction);

  const checks = items.map((item, index) => {
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = saved[index] === true;
    const text = document.createElement('span');
    text.append(...item.childNodes);
    label.append(checkbox, text);
    item.append(label);
    return checkbox;
  });

  const status = document.createElement('p');
  status.className = 'self-review-status';
  status.setAttribute('role', 'status');
  criteria.append(status);
  criteria.classList.add('self-review');
  const fields = (block.dataset.answerFields ?? '').split(/\s+/).filter(Boolean)
    .map((id) => document.getElementById(id))
    .filter((field) => field?.matches('textarea[data-note]'));
  if (!fields.length && block.previousElementSibling?.matches('textarea[data-note]')) {
    fields.push(block.previousElementSibling);
  }
  const answerIsEmpty = () => fields.length > 0 && !fields.some((field) => field.value.trim());

  function updateStatus() {
    for (const checkbox of checks) checkbox.disabled = answerIsEmpty();
    if (answerIsEmpty()) {
      status.textContent = 'Write an answer here to mark the checks.';
    } else if (checks.every(({ checked }) => checked)) {
      status.textContent = 'Read your answer once more. Keep the evidence clear enough for someone else to find.';
    } else {
      status.textContent = 'Choose one unchecked point to improve before moving on.';
    }
  }

  function clearReview() {
    for (const checkbox of checks) checkbox.checked = false;
    saveChecks(key, []);
    updateStatus();
  }

  for (const checkbox of checks) {
    checkbox.addEventListener('change', () => {
      saveChecks(key, checks.map(({ checked }) => checked));
      updateStatus();
    });
  }
  for (const field of fields) field.addEventListener('input', clearReview);
  clearChecks.push(clearReview);
  if (answerIsEmpty()) clearReview();
  else updateStatus();
}

function attachReviews() {
  if (!moduleId) return;
  document.querySelectorAll('.question-support[data-question]').forEach(addReview);
  document.getElementById('confirm-clear')?.addEventListener('click', () => {
    for (const clear of clearChecks) clear();
  });
}

if (document.readyState === 'complete') attachReviews();
else document.addEventListener('DOMContentLoaded', attachReviews, { once: true });
