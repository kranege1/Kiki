/* "Ausprobieren" buttons on the reference page */
for (const button of document.querySelectorAll('[data-try]')) {
  button.addEventListener('click', () => {
    const code = button.parentElement.querySelector('pre')?.textContent || '';
    try {
      localStorage.setItem('ks_basic_program', code);
    } catch {}
    location.href = '/programmieren';
  });
}
