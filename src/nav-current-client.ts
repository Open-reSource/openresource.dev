// The top bar's "Resources" links to its first page (/resources/books/), so the package marks it current there only.
// Every page under /resources/ is in that section: mark it current on all of them, in the bar and in the phone's menu.
export function markSection() {
	if (!/^\/resources\//.test(location.pathname)) return;
	for (const link of document.querySelectorAll<HTMLAnchorElement>(
		':is(.d-topbar__nav, .d-pmenu__nav) a[href="/resources/books/"]'
	)) {
		if (!link.hasAttribute('aria-current')) link.setAttribute('aria-current', 'true');
	}
}
