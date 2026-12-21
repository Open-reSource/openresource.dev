// This script is based on the one from Astro:
// https://github.com/withastro/astro.build/blob/main/scripts/update-showcase.mjs#L48

import * as dotenv from 'dotenv';

import { ShowcaseScraper } from './libs/showcaseScrapper';

dotenv.config();

// Repositories we don't send visitors to, as `owner/name`, each with its reason.
const blockedRepos = [
	// Blackcoin More warns against installing it: https://blog.blackcoin.nl/important-warning-about-qq-fork/
	'Blackcoin-Dev/Blackcoin',
	// Its README pipes an install script to `sh` from a GitHub account that now returns a 404.
	'k0rgg/Go-Hybrid',
];

const blockedOrigins = [
	'https://user-images.githubusercontent.com',
	'https://camo.githubusercontent.com',
	'https://raw.githubusercontent.com',
	'https://openresource.dev',
	'https://www.openresource.dev',
];

const scraper = new ShowcaseScraper('Open-reSource', 'openresource.dev', 3, blockedOrigins, blockedRepos);

await scraper.run();
