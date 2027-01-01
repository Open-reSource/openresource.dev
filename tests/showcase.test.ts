import { faker } from '@faker-js/faker';
import fs from 'node:fs/promises';
import gh from 'parse-github-url';
import { afterAll, assert, beforeAll, describe, expect, test, vi } from 'vitest';

import { ShowcaseScraper } from '../scripts/libs/showcaseScrapper';
import type { ShowcaseGitHubRepoLink } from '../src/content.config';

// Define mocks used by the GraphQL client during tests.
const { MockGraphqlResponseError, queryMock } = vi.hoisted(() => ({
	queryMock: vi.fn(),
	MockGraphqlResponseError: class extends Error {
		errors: Array<{ type?: string }>;

		constructor(errors: Array<{ type?: string }>) {
			super('Mock GraphQL response error');
			this.errors = errors;
		}
	},
}));

// Mock the entire GraphQL client to avoid hitting the GitHub API.
vi.mock('@octokit/graphql', () => ({
	GraphqlResponseError: MockGraphqlResponseError,
	graphql: { defaults: () => queryMock },
}));

// Mock the fs module to avoid writing showcase files to the file system during tests.
vi.mock('node:fs/promises');

beforeAll(() => {
	// Set a fake GitHub token as it's required by the scrapper.
	vi.stubEnv('GITHUB_TOKEN', 'test-fake-token');

	// Prevent informative logs from the scrapper to be displayed during tests.
	vi.spyOn(console, 'info').mockImplementation(() => {});
});

afterAll(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});

test('should collect links', async () => {
	const author_1 = faker.internet.username();
	const author_1_links = [getTestGitHubProfileLink(), getTestGitHubProfileLink()];
	const author_2 = faker.internet.username();
	const author_2_links: string[] = [];
	const author_3 = faker.internet.username();
	const author_3_links = [getTestGitHubProfileLink()];

	const scraper = getTestScrapper([
		{ author: author_1, links: author_1_links },
		{ author: author_2, links: author_2_links },
		{ author: author_3, links: author_3_links },
	]);

	const showcases = await scraper.run();

	expect(showcases).toHaveLength(2);

	const showcase_1 = showcases.at(0);
	const showcase_2 = showcases.at(1);

	expect(showcase_1?.author).toBe(author_1);
	expect(showcase_1?.links).toHaveLength(2);
	expect(showcase_1?.links).toMatchObject(author_1_links.map((link) => ({ url: link, type: 'github' })));

	expect(showcase_2?.author).toBe(author_3);
	expect(showcase_2?.links).toHaveLength(1);
	expect(showcase_2?.links).toMatchObject(author_3_links.map((link) => ({ url: link, type: 'github' })));
});

test('should not add links that are neither GitHub nor GitLab links to the showcase', async () => {
	const author_1 = faker.internet.username();
	const author_1_links = [getTestUnsupportedLink(), getTestGitHubProfileLink(), getTestUnsupportedLink()];
	const author_2 = faker.internet.username();
	const author_2_links = [getTestUnsupportedLink()];

	const scraper = getTestScrapper([
		{ author: author_1, links: author_1_links },
		{ author: author_2, links: author_2_links },
	]);

	const showcases = await scraper.run();

	// author_2 only had an unsupported link so they should not appear in the showcase at all.
	expect(showcases).toHaveLength(1);

	const showcase_1 = showcases.at(0);

	expect(showcase_1?.author).toBe(author_1);
	expect(showcase_1?.links).toMatchObject([{ url: author_1_links[1], type: 'github' }]);
});

test('should skip non-absolute hrefs without throwing', async () => {
	const author_1 = faker.internet.username();
	const author_1_links = ['#', getTestGitHubProfileLink()];
	const author_2 = faker.internet.username();
	const author_2_links = ['#'];

	const scraper = getTestScrapper([
		{ author: author_1, links: author_1_links },
		{ author: author_2, links: author_2_links },
	]);

	const showcases = await scraper.run();

	// author_2 only had an in-page anchor link so they should not appear in the showcase at all.
	expect(showcases).toHaveLength(1);
	expect(showcases.at(0)?.author).toBe(author_1);
	expect(showcases.at(0)?.links).toMatchObject([{ url: author_1_links[1], type: 'github' }]);
});

test('should identify GitHub links', async () => {
	const link = getTestGitHubLink('user');

	const scraper = getTestScrapper([[link]]);

	const showcases = await scraper.run();

	expect(showcases.at(0)?.links).toMatchObject([{ url: link, type: 'github' }]);
});

test('should identify GitHub repo links', async () => {
	const link = getTestGitHubLink('user', 'repo');

	const scraper = getTestScrapper([[link]]);

	const showcases = await scraper.run();

	expect(showcases.at(0)?.links).toMatchObject([{ url: link, type: 'github_repo' }]);
});

test('should skip GitHub repo links when repository is not found', async () => {
	const missingRepoLink = getTestGitHubLink('user_1', 'repo_missing');
	const validRepoLink = getTestGitHubLink('user_2', 'repo_valid');

	const scraper = getTestScrapper([[{ notFound: true, url: missingRepoLink }, validRepoLink]]);

	const showcases = await scraper.run();

	expect(showcases).toHaveLength(1);
	expect(showcases.at(0)?.links).toHaveLength(1);
	expect(showcases.at(0)?.links.at(0)).toMatchObject({ type: 'github_repo', url: validRepoLink });
});

test('should skip blocked GitHub repositories, whatever the case of the link', async () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const blockedLink = getTestGitHubLink('User_1', 'Blocked');
	const otherRepoLink = getTestGitHubLink('user_1', 'allowed');

	const scraper = getTestScrapper([[blockedLink], [blockedLink, otherRepoLink]], ['user_1/blocked']);

	const showcases = await scraper.run();

	// The first author only had a blocked repository so they should not appear in the showcase at all.
	expect(showcases).toHaveLength(1);
	expect(showcases.at(0)?.links).toHaveLength(1);
	expect(showcases.at(0)?.links.at(0)).toMatchObject({ type: 'github_repo', url: otherRepoLink });
	expect(warn).toHaveBeenCalledWith(`Repository blocked, skipping ${blockedLink}.`);
});

test('should identify GitLab links', async () => {
	const link = getTestGitLabLink('user');

	const scraper = getTestScrapper([[link]]);

	const showcases = await scraper.run();

	expect(showcases.at(0)?.links).toMatchObject([{ url: link, type: 'gitlab' }]);
});

test('should sanitize GitHub repo links', async () => {
	const link_1 = getTestGitHubLink('user_1', 'repo');
	const link_2 = `${getTestGitHubLink('user_2', 'repo')}/issues`;
	const link_3 = `${getTestGitHubLink('user_3', 'repo')}/blob/main/README.md`;
	const link_4 = `${getTestGitHubLink('user_4', 'repo')}/pulls?q=is%3Apr+is%3Aopen`;

	const scraper = getTestScrapper([[link_1, link_2, link_3, link_4]]);

	const showcases = await scraper.run();

	expect(showcases.at(0)?.links.every((link) => link.type === 'github_repo')).toBe(true);
	expect(showcases.at(0)?.links.every((link) => link.url.match(/^https:\/\/github\.com\/\w+\/repo$/))).toBe(true);
});

test('should sanitize URLs', async () => {
	const queryString = `?utm_source=test_source&utm_campaign=test-campaign&utm_medium=test_medium#ads`;
	const ghLink = getTestGitHubLink('user');
	const ghRepoLink = getTestGitHubLink('user', 'repo');
	const glLink = getTestGitLabLink('user');

	const scraper = getTestScrapper([
		[`${ghLink}${queryString}`, `${ghRepoLink}${queryString}`, `${glLink}${queryString}`],
	]);

	const showcases = await scraper.run();

	const links = showcases.at(0)?.links;

	expect(links?.at(0)?.url).toBe(ghLink);
	expect(links?.at(1)?.url).toBe(ghRepoLink);
	expect(links?.at(2)?.url).toBe(glLink);
});

test('should pass the next discussion cursor as a variable and include both pages', async () => {
	const cursor = 'page-two==';
	const scraper = new ShowcaseScraper('test-org', 'test-repo', 3, []);
	const page = (login: string, endCursor: string | null) => ({
		repository: {
			discussion: {
				comments: {
					pageInfo: { endCursor, hasNextPage: endCursor !== null },
					nodes: [{ author: { login }, bodyHTML: `<a href="https://github.com/${login}">profile</a>` }],
				},
			},
		},
	});
	queryMock
		.mockClear()
		.mockResolvedValueOnce(page('first-user', cursor))
		.mockResolvedValueOnce(page('last-user', null));

	const entries = await scraper.run();

	expect(queryMock).toHaveBeenCalledTimes(2);
	expect(queryMock.mock.calls[0][1]).toMatchObject({ first: 100, after: null });
	expect(queryMock.mock.calls[1][1]).toMatchObject({ first: 100, after: cursor });
	expect(queryMock.mock.calls[1][0]).toContain('after: $after');
	expect(queryMock.mock.calls[1][0]).not.toContain(cursor);
	expect(entries.map((entry) => entry.author)).toEqual(['first-user', 'last-user']);
});

test('should collect links from the same user spread across multiple comments', async () => {
	const author = faker.internet.username();
	const author_comment_1_links = [getTestGitHubProfileLink()];
	const author_comment_2_links = [getTestGitHubProfileLink(), getTestGitHubProfileLink()];

	const scraper = getTestScrapper([
		{ author: author, links: author_comment_1_links },
		[getTestGitHubProfileLink()],
		{ author: author, links: author_comment_2_links },
	]);

	const showcases = await scraper.run();

	expect(showcases.at(0)?.author).toBe(author);
	expect(showcases.at(0)?.links).toHaveLength(3);
	expect(showcases.at(0)?.links).toMatchObject(
		[...author_comment_1_links, ...author_comment_2_links].map((link) => ({ url: link, type: 'github' }))
	);
});

test('should dedupe identical links from the same user', async () => {
	const link = getTestGitHubProfileLink();

	const scraper = getTestScrapper([[link, link]]);

	const showcases = await scraper.run();

	expect(showcases.at(0)?.links).toHaveLength(1);
	expect(showcases.at(0)?.links.at(0)).toMatchObject({ url: link, type: 'github' });
});

test('should dedupe links to the same GitHub repo from the same comment', async () => {
	const repoLink = getTestGitHubLink('user', 'repo');

	const scraper = getTestScrapper([[repoLink, `${repoLink}/releases/tag/v1.0.0`, `${repoLink}/blob/main/README.md`]]);

	const showcases = await scraper.run();

	expect(showcases.at(0)?.links).toHaveLength(1);
	expect(showcases.at(0)?.links.at(0)).toMatchObject({ url: repoLink, type: 'github_repo' });
});

test('should dedupe identical links from multiple users', async () => {
	const link = getTestGitHubProfileLink();

	// The second comment from a different user should be ignored as it only contains a duplicate link.
	let scraper = getTestScrapper([[link], [link]]);

	let showcases = await scraper.run();

	expect(showcases).toHaveLength(1);

	expect(showcases.at(0)?.links).toHaveLength(1);
	expect(showcases.at(0)?.links.at(0)).toMatchObject({ url: link, type: 'github' });

	// The second comment from a different user should only contain a non-duplicate link.
	scraper = getTestScrapper([[link], [getTestGitHubProfileLink(), link]]);

	showcases = await scraper.run();

	expect(showcases).toHaveLength(2);

	expect(showcases.at(0)?.links).toHaveLength(1);
	expect(showcases.at(0)?.links.at(0)).toMatchObject({ url: link, type: 'github' });

	expect(showcases.at(1)?.links).toHaveLength(1);
	expect(showcases.at(1)?.links.at(0)).not.toMatchObject({ url: link, type: 'github' });
});

test('should delete the existing showcase content collection before saving showcases to handle deleted comments', async () => {
	const scraper = getTestScrapper([[getTestGitHubProfileLink(), getTestGitHubProfileLink()]]);

	const rmMock = vi.mocked(fs.rm).mockReset();
	const mkdirMock = vi.mocked(fs.mkdir).mockReset();
	const writeFileMock = vi.mocked(fs.writeFile).mockReset();

	await scraper.run();

	expect(rmMock).toHaveBeenCalledOnce();
	expect(mkdirMock).toHaveBeenCalledOnce();
	expect(writeFileMock).toHaveBeenCalledOnce();
	expect(rmMock.mock.invocationCallOrder < mkdirMock.mock.invocationCallOrder).toBe(true);
	expect(mkdirMock).toHaveBeenCalledBefore(writeFileMock);
});

test('should save a showcase file per user', async () => {
	const author_1 = faker.internet.username();
	const author_1_links = [getTestGitHubProfileLink(), getTestGitHubProfileLink()];
	const author_2 = faker.internet.username();
	const author_2_links = [getTestGitHubProfileLink()];

	const scraper = getTestScrapper([
		{ author: author_1, links: author_1_links },
		{ author: author_2, links: author_2_links },
	]);

	const writeFileMock = vi.mocked(fs.writeFile).mockReset();

	const showcases = await scraper.run();

	expect(writeFileMock).toHaveBeenCalledTimes(2);
	expect(writeFileMock).toHaveBeenNthCalledWith(
		1,
		`src/content/showcase/${author_1}.json`,
		JSON.stringify(showcases.at(0), null, 2),
		'utf8'
	);
	expect(writeFileMock).toHaveBeenNthCalledWith(
		2,
		`src/content/showcase/${author_2}.json`,
		JSON.stringify(showcases.at(1), null, 2),
		'utf8'
	);
});

describe('GitHub repo link languages', () => {
	test('should collect languages', async () => {
		const author = faker.internet.username();
		const link_1 = getTestGitHubLink(author, 'repo_1');
		const link_1_languages = [getTestRepoLanguage(), getTestRepoLanguage()];
		const link_2 = getTestGitHubLink(author, 'repo_2');
		const link_2_languages = [getTestRepoLanguage(), getTestRepoLanguage(), getTestRepoLanguage()];

		const scraper = getTestScrapper([
			{
				author,
				links: [
					{ languages: link_1_languages, url: link_1 },
					{ languages: link_2_languages, url: link_2 },
				],
			},
		]);

		const showcases = await scraper.run();

		const showcase = showcases.at(0);
		const showcase_link_1 = showcase?.links.at(0);
		const showcase_link_2 = showcase?.links.at(1);

		function expectLanguagesToMatch(languages: ShowcaseGitHubRepoLink['languages'], linkLanguages: TestRepoLanguage[]) {
			expect(languages).toEqual(linkLanguages.map((language) => language.node.name));
		}

		assert(showcase_link_1?.type === 'github_repo', 'Expected the first link to be a GitHub repo.');
		expect(showcase_link_1.languages).toHaveLength(2);
		expectLanguagesToMatch(showcase_link_1.languages, link_1_languages);

		assert(showcase_link_2?.type === 'github_repo', 'Expected the second link to be a GitHub repo.');
		expect(showcase_link_2.languages).toHaveLength(3);
		expectLanguagesToMatch(showcase_link_2.languages, link_2_languages);
	});

	test('should ignore languages with no color', async () => {
		const author = faker.internet.username();
		const link = getTestGitHubLink(author, 'repo');

		const scraper = getTestScrapper([
			{
				author,
				links: [{ languages: [{ node: { name: faker.lorem.word() }, size: getTestRepoLanguageSize() }], url: link }],
			},
		]);

		const showcases = await scraper.run();

		const showcase = showcases.at(0);
		const showcase_link = showcase?.links.at(0);

		assert(showcase_link?.type === 'github_repo', 'Expected the link to be a GitHub repo.');
		expect(showcase_link.languages).toHaveLength(0);
	});

	test('should ignore very small amount of Shell language', async () => {
		const author = faker.internet.username();
		const link = getTestGitHubLink(author, 'repo');
		const link_language_1 = getTestRepoLanguage();
		const link_language_2 = { node: { color: faker.color.rgb(), name: 'Shell' }, size: 200 };

		const scraper = getTestScrapper([
			{
				author,
				links: [{ languages: [link_language_1, link_language_2], url: link }],
			},
		]);

		const showcases = await scraper.run();

		const showcase = showcases.at(0);
		const showcase_link = showcase?.links.at(0);

		assert(showcase_link?.type === 'github_repo', 'Expected the link to be a GitHub repo.');
		expect(showcase_link.languages).toHaveLength(1);
		expect(showcase_link.languages.at(0)).toBe(link_language_1.node.name);
	});
});

/**
 * Return a test instance of the ShowcaseScraper class which will use the provided comments links as the data source.
 *
 * It takes an array of comments links as input, and each comment can be either a flat array of links or an object with
 * the comment author and an array of link objects containing the link and optionally the repo languages if the link is
 * a GitHub repo link.
 *
 * - To generate two comments with various links:
 *
 * ```ts
 * getTestScrapper([
 *  ["https://comment1-link1.com", "https://comment1-link2.com"],
 *  ["https://comment2-link1.com", "https://comment2-link2.com"],
 * ]);
 * ```
 *
 * - To generate two comments with various links and authors:
 *
 * ```ts
 * getTestScrapper([
 *  { author: "comment1-author", links: ["https://comment1-link1.com", "https://comment1-link2.com"] },
 *  { author: "comment2-author", links: ["https://comment2-link1.com", "https://comment2-link2.com"] },
 * ]);
 * ```
 *
 * - To generate one comments with a GitHub repo link with specified languages:
 *
 * ```ts
 * getTestScrapper([
 *  {
 *    author: "comment1-author",
 *    links: [{
 *      languages: […], // See the `TestRepoLanguage` type for the structure.
 *      url: "https://github.com/owner/repo"
 *    }]
 *    },
 * ]);
 * ```
 *
 * Note that all approaches can be mixed.
 */
function getTestScrapper(commentsLinks: TestCommentLinks[], blockedRepos: string[] = []) {
	const scraper = new ShowcaseScraper('test-org', 'test-repo', 0, [], blockedRepos);

	let ghRepoLinks: { languages: TestRepoLanguage[]; name: string; notFound?: boolean; owner: string; url: string }[] =
		[];

	const commentsNodes = commentsLinks.map((commentLinks, commentIndex) => {
		const isFlatLinks = Array.isArray(commentLinks);
		const author = isFlatLinks ? `test-user-${commentIndex}` : commentLinks.author;
		const links = isFlatLinks ? commentLinks : commentLinks.links;

		return {
			author: { login: author },
			bodyHTML: links
				.map((link) => {
					const url = typeof link === 'string' ? link : link.url;
					const languages =
						typeof link === 'string'
							? Array.from({ length: faker.number.int(10) }, () => getTestRepoLanguage())
							: link.languages;

					const ghLink = gh(url);

					if (ghLink?.name && ghLink?.owner) {
						ghRepoLinks.push({
							languages: languages ?? [],
							name: ghLink.name,
							notFound: typeof link === 'string' ? false : link.notFound,
							owner: ghLink.owner,
							url,
						});
					}

					return `<a href="${url}">${url}</a>`;
				})
				.join(' '),
		};
	});

	// Mock the GraphQL query returning the discussion comments.
	queryMock.mockReturnValueOnce({
		repository: {
			discussion: {
				bodyHTML: 'Test discussion body',
				comments: { pageInfo: { endCursor: 'end-cursor', hasNextPage: false }, nodes: commentsNodes },
			},
		},
	});

	// Each GitHub repository link will trigger a GraphQL query to fetch the repository data so we mock each of them.
	for (const ghRepoLink of ghRepoLinks) {
		if (ghRepoLink.notFound) {
			queryMock.mockRejectedValueOnce(new MockGraphqlResponseError([{ type: 'NOT_FOUND' }]));
			continue;
		}

		queryMock.mockReturnValueOnce({
			repository: {
				description: faker.lorem.paragraph(),
				discussions: { totalCount: getTestRepoStatCount() },
				forkCount: getTestRepoStatCount(),
				issues: { totalCount: getTestRepoStatCount() },
				languages: { edges: ghRepoLink.languages },
				mentionableUsers: { totalCount: getTestRepoStatCount() },
				name: ghRepoLink.name,
				owner: { avatarUrl: faker.image.url(), login: ghRepoLink.owner },
				pullRequests: { totalCount: getTestRepoStatCount() },
				stargazerCount: getTestRepoStatCount(),
				url: getTestGitHubLink(ghRepoLink.owner, ghRepoLink.name),
			},
		});
	}

	return scraper;
}

function getTestRepoStatCount() {
	return faker.number.int(10_000);
}

/** Returns a URL that isn't a GitHub or GitLab link, e.g. to test that it's skipped by the scraper. */
function getTestUnsupportedLink() {
	return faker.internet.url({ appendSlash: true });
}

function getTestGitHubLink(owner: string, repo?: string) {
	return `https://github.com/${owner}${repo ? `/${repo}` : ''}`;
}

/** Returns a GitHub profile link, i.e. one that doesn't require mocking a repository GraphQL query. */
function getTestGitHubProfileLink() {
	return getTestGitHubLink(faker.internet.username());
}

function getTestGitLabLink(owner: string, repo?: string) {
	return `https://gitlab.com/${owner}${repo ? `/${repo}` : ''}`;
}

function getTestRepoLanguage(): TestRepoLanguage {
	return {
		node: {
			color: faker.color.rgb(),
			name: faker.lorem.word(),
		},
		size: getTestRepoLanguageSize(),
	};
}

function getTestRepoLanguageSize() {
	return faker.number.int(1_000_000);
}

type TestGithubRepoLinkOptions = {
	languages?: TestRepoLanguage[];
	notFound?: boolean;
	url: string;
};

type TestCommentLink = string | TestGithubRepoLinkOptions;
type TestCommentLinks = TestCommentLink[] | { author?: string; links: TestCommentLink[] };

interface TestRepoLanguage {
	node: {
		color?: string;
		name: string;
	};
	size: number;
}
