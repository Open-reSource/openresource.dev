// The guide's side nav is a scroll box on a desktop. It opens on the current chapter rather than on its first item, so
// the reader sees where they are; at once, without a scroll animation.
export function revealCurrent() {
	const side = document.querySelector<HTMLElement>('.d-pdocs__side');
	const current = side?.querySelector<HTMLElement>('[aria-current="page"]');
	if (!side || !current || side.scrollHeight <= side.clientHeight) return;
	const offset = current.getBoundingClientRect().top - side.getBoundingClientRect().top;
	side.scrollTop += offset - side.clientHeight / 3;
}
