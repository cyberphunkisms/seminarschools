(() => {
  const notice = document.querySelector('.home-first-class');
  const dismiss = notice?.querySelector('.home-first-class-dismiss');
  if (!notice || !dismiss) return;

  const key = 'seminar-first-class-notice-dismissed';
  try {
    if (sessionStorage.getItem(key) === 'yes') {
      notice.hidden = true;
      return;
    }
  } catch {
    // The invitation and dismiss button still work with storage disabled.
  }

  dismiss.hidden = false;
  dismiss.addEventListener('click', () => {
    notice.hidden = true;
    try {
      sessionStorage.setItem(key, 'yes');
    } catch {
      // Dismissal remains in effect on the current page.
    }
    document.querySelector('.home-wordmark')?.focus({ preventScroll: true });
  });
})();
