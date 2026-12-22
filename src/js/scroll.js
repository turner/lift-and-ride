// Scrolling: adds earlier cycles before the athlete reaches the end of the list,
// and returns to today.
import { addCycles } from './render.js';

const grid = document.getElementById('grid');
const todayButton = document.getElementById('today-button');
const end = document.getElementById('grid-end');

addCycles(); // the first ones, on loading

// Three screens ahead, so that even a fast flick doesn't catch up with the end.
const nearEnd = new IntersectionObserver((entries) => {
  if (!entries.at(-1).isIntersecting) return;
  addCycles();
  // It reports only changes, so ask again in case the end is still near.
  nearEnd.unobserve(end);
  nearEnd.observe(end);
}, { rootMargin: '0px 0px 300% 0px' });
nearEnd.observe(end);

// Today is in the first cycle, at the top of the list.
function backToToday() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
}

document.getElementById('to-today').onclick = backToToday;

todayButton.onclick = () => {
  // The button is about to disappear, so focus goes ahead to the current cycle.
  grid.querySelector('h2').focus({ preventScroll: true });
  backToToday();
};

new IntersectionObserver((entries) => {
  todayButton.hidden = entries.at(-1).isIntersecting;
}).observe(grid.firstElementChild);
