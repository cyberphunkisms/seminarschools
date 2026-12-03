(() => {
  const printButton = document.querySelector('.print-button');
  if (printButton) {
    printButton.hidden = false;
    printButton.addEventListener('click', () => window.print());
  }

  // Keep typed work in the current page and include it in a printout.
  function updateResponse(field) {
    const response = field.closest('.response');
    const value = field.value.trim();
    response.classList.toggle('has-answer', Boolean(value));
    response.querySelector('.printed-response').textContent = value;
  }
  document.querySelectorAll('.response textarea').forEach(field => {
    field.addEventListener('input', () => updateResponse(field));
    updateResponse(field);
  });
  window.addEventListener('beforeprint', () => {
    document.querySelectorAll('.response textarea').forEach(updateResponse);
  });
})();
