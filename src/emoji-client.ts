// An emoji in the text is the only colour a page would print besides the highlighter: a 👍 in its own yellow next to
// the one yellow the page spends. Each emoji in the main content is wrapped in `.emoji`, printed in gray
// (src/styles/site.css). Code is left alone.
const EMOJI = /\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*/gu;

export function grayEmoji() {
	const main = document.querySelector('main');
	if (!main) return;
	const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT, {
		acceptNode: (node) =>
			node.parentElement?.closest('code, pre, script, style, .emoji') || !EMOJI.test(node.nodeValue ?? '')
				? NodeFilter.FILTER_REJECT
				: NodeFilter.FILTER_ACCEPT,
	});
	const nodes: Text[] = [];
	while (walker.nextNode()) nodes.push(walker.currentNode as Text);
	for (const node of nodes) {
		const text = node.nodeValue ?? '';
		const fragment = document.createDocumentFragment();
		let last = 0;
		for (const match of text.matchAll(EMOJI)) {
			fragment.append(text.slice(last, match.index));
			const span = document.createElement('span');
			span.className = 'emoji';
			span.textContent = match[0];
			fragment.append(span);
			last = match.index! + match[0].length;
		}
		fragment.append(text.slice(last));
		node.replaceWith(fragment);
	}
}
