const first = document.getElementById('short-first');
const priorAnswer = document.querySelector('[data-short-first-review]');

if (first && priorAnswer) {
  const reportFirstAnswer = () => {
    priorAnswer.textContent = first.value.trim() || 'Your first answer appears here when you enter it.';
  };

  first.addEventListener('input', reportFirstAnswer);
  priorAnswer.closest('details').addEventListener('toggle', reportFirstAnswer);
  window.addEventListener('pageshow', reportFirstAnswer);
  reportFirstAnswer();
}
