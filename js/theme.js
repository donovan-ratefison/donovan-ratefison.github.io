// Bascule jour / soir : bouton de l'en-tete et lampe posee sur le meuble (scene). Le script de tête applique le choix enregistré avant l'affichage.
for (const b of document.querySelectorAll('#theme, #lamp')) b.addEventListener('click', () => {
  const next = document.documentElement.classList.toggle('dark') ? 'dark' : 'light';
  try { localStorage.setItem('dr-theme', next); } catch (err) {}
});

// Pages de lecture : main défile (pas la page). Le focus va sur main pour que Espace et les flèches marchent sans clic.
const reading = document.querySelector('main.folio, main.quotes, main.page');
if (reading && !document.activeElement.closest('main') && !location.hash) {
  reading.tabIndex = -1;
  reading.focus({ preventScroll: true });
}
