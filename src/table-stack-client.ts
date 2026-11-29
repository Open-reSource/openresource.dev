// A table of three columns or more doesn't fit a phone: it scrolled sideways with its last column cut at the screen's
// edge. With the package's `d-table--stack`, under 761 px each row becomes a block and each cell a line after its column's
// name (`data-label`). Done here, on the reader's side, because the package wraps Markdown tables itself; without
// JavaScript the table keeps its scroll. A table whose first row has no header cell is left alone.
export function stackTables() {
	for (const wrapper of document.querySelectorAll<HTMLElement>('.d-prose .d-table:not(.d-table--stack)')) {
		const heads = [...wrapper.querySelectorAll('thead th')].map((th) => th.textContent?.trim() ?? '');
		if (heads.length < 3 || heads.some((label) => !label)) continue;
		for (const row of wrapper.querySelectorAll('tbody tr')) {
			[...row.children].forEach((cell, i) => {
				if (i > 0 && heads[i]) cell.setAttribute('data-label', heads[i]);
			});
		}
		wrapper.classList.add('d-table--stack');
	}
}
