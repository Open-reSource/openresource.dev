// A code listing wider than its box scrolls sideways, and on a phone nothing showed it: its lines were simply cut at the
// edge. Each such `pre` gets data-scrolls="more" while there is more to its right, which fades its right edge
// (src/styles/site.css); scrolled to the end, the fade goes.
export function cueScrolling() {
	const update = (pre: HTMLElement) => {
		const more = pre.scrollWidth - pre.clientWidth - pre.scrollLeft > 2;
		if (more) pre.dataset.scrolls = 'more';
		else delete pre.dataset.scrolls;
	};
	const pres = [...document.querySelectorAll<HTMLElement>('main pre')];
	for (const pre of pres) {
		update(pre);
		pre.addEventListener('scroll', () => update(pre), { passive: true });
	}
	addEventListener('resize', () => pres.forEach(update), { passive: true });
}
