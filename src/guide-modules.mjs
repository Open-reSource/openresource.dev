import { statusOf } from './chapter-status.mjs';

// Guide modules, in sidebar order. `oldDir` is the folder a module had before the short slugs (2026-09): every page
// under it gets a 301 to its new URL. `merged` maps a page that was folded into another one to where it lives now
// (`<dir>/<page>`, with an optional `#anchor`): its URLs, old folder included, get a 301 there.
export const modules = [
	{
		label: 'What Is Open Source?',
		dir: 'what-is-open-source',
		pages: [
			'definition-of-open-source',
			'brief-history-of-open-source',
			'the-significance-of-open-source',
			'examples-of-successful-open-source-projects',
			'types-of-open-source-projects',
			'benefits-of-open-source',
		],
		merged: {
			'types-of-open-source-software-projects':
				'what-is-open-source/types-of-open-source-projects#zoom-on-open-source-software',
		},
	},
	{
		label: 'Getting Started',
		dir: 'getting-started',
		oldDir: 'getting-started-with-open-source',
		pages: [
			'source-code-hosting-platforms',
			'finding-open-source-projects',
			'reading-a-repository',
			'open-source-etiquette',
			'git-and-github-basics',
		],
	},
	{
		label: 'Contributing',
		dir: 'contributing',
		oldDir: 'contributing-to-open-source-projects',
		pages: [
			'finding-open-source-projects',
			'contributing-to-open-source',
			'writing-a-bug-report',
			'non-code-contributions',
			'getting-involved-in-the-open-source-community',
			'building-a-portfolio-with-open-source-contributions',
			'overcoming-challenges-in-open-source-contributions',
		],
	},
	{
		label: 'Creating',
		dir: 'creating',
		oldDir: 'creating-your-own-open-source-project',
		pages: [
			'choosing-a-project-idea',
			'planning-your-project',
			'creating-your-project',
			'repository-files',
			'building-and-engaging-your-community',
		],
		merged: {
			'legal-considerations': 'licensing/choosing-a-license',
			'developing-your-project': 'creating/repository-files',
		},
	},
	{
		label: 'Licensing & Legal',
		dir: 'licensing',
		pages: [
			'choosing-a-license',
			'license-compatibility',
			'relicensing',
			'cla-vs-dco',
			'non-code-licenses',
			'trademarks',
		],
	},
	{
		label: 'Maintaining',
		dir: 'maintaining',
		oldDir: 'maintaining-open-source-projects',
		pages: [
			'introduction-to-open-source-project-maintenance',
			'managing-contributions-and-community-engagement',
			'saying-no',
			'reviewing-pull-requests',
			'community',
			'governance',
			'security-for-maintainers',
			'ai-crawlers-and-your-infrastructure',
			'managing-project-dependencies',
			'burnout-succession-and-the-end',
		],
		merged: {
			'ensuring-project-sustainability': 'maintaining/burnout-succession-and-the-end',
			'fostering-a-strong-and-inclusive-community': 'maintaining/community',
		},
	},
	{
		label: 'Promoting',
		dir: 'promoting',
		oldDir: 'promoting-open-source-projects',
		pages: [
			'introduction-to-project-promotion',
			'building-a-strong-project-identity',
			'crafting-an-engaging-project-website',
		],
	},
	{
		label: 'Financing',
		dir: 'financing',
		oldDir: 'financing-open-source-projects',
		pages: [
			'importance-and-challenges-of-financing-open-source-projects',
			'understanding-funding-models',
			'effective-fundraising-strategies',
			'resource-allocation-and-budgeting',
			'fostering-a-sustainable-ecosystem',
			'transparency-accountability-and-community-involvement',
		],
	},
	{
		label: 'Open Source at Work',
		dir: 'at-work',
		pages: ['license-compliance', 'vulnerabilities-and-the-cra'],
	},
	{
		label: 'Open Source & AI',
		dir: 'ai',
		pages: ['contribution-policy', 'contributing-with-ai-tools', 'open-source-ai'],
	},
];

const docs = new URL('content/docs/', import.meta.url);

/** Whether a guide page is a stub: planned, not written. Stubs still build, but stay out of the sidebar. */
export const isStub = (dir, page) => statusOf(new URL(`guide/${dir}/${page}.mdx`, docs)) === 'stub';

export const guide = ({ label, dir, pages }) => ({
	label,
	items: [`guide/${dir}`, ...pages.filter((page) => !isStub(dir, page)).map((page) => `guide/${dir}/${page}`)],
});

// One redirect per page, not `[...slug]`: the Vercel adapter writes a dynamic redirect's target literally.
/** @type {Record<string, string>} */
export const moved = Object.fromEntries(
	modules.flatMap(({ dir, oldDir, pages, merged = {} }) => [
		...(oldDir
			? [
					[`/guide/${oldDir}`, `/guide/${dir}`],
					...pages.map((page) => [`/guide/${oldDir}/${page}`, `/guide/${dir}/${page}`]),
				]
			: []),
		...Object.entries(merged).flatMap(([page, to]) => [
			[`/guide/${dir}/${page}`, `/guide/${to}`],
			...(oldDir ? [[`/guide/${oldDir}/${page}`, `/guide/${to}`]] : []),
		]),
	])
);
