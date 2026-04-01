import { preprocessDocument } from './preprocess.js';
import { retrieveCandidates } from './retrieval.js';
import { comparePreparedDocs } from './similarity.js';

function decodeHtml(text) {
	return text
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'");
}

function normalizeText(text) {
	return text.replace(/\s+/g, ' ').trim();
}

function decodeDuckDuckGoRedirect(rawUrl) {
	try {
		const parsed = new URL(rawUrl, 'https://duckduckgo.com');
		if (parsed.hostname.includes('duckduckgo.com') && parsed.pathname === '/l/') {
			const target = parsed.searchParams.get('uddg');
			if (target) {
				return decodeURIComponent(target);
			}
		}
		return rawUrl;
	} catch (_error) {
		return rawUrl;
	}
}

function buildSearchQueries(sentences) {
	const ranked = sentences
		.slice()
		.sort(function (a, b) { return b.length - a.length; })
		.slice(0, 3)
		.map(function (item) {
			const terms = item.toLowerCase().match(/[a-z0-9]+/g);
			if (!terms) {
				return '';
			}
			return terms.slice(0, 12).join(' ');
		})
		.filter(Boolean);
	if (ranked.length === 0) {
		return [];
	}
	return ranked;
}

async function fetchWithTimeout(url, timeoutMs) {
	const controller = new AbortController();
	const timer = setTimeout(function () { controller.abort(); }, timeoutMs);
	try {
		return await fetch(url, {
			headers: {
				'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) SimilarityBot/1.0',
				'Accept-Language': 'en-US,en;q=0.9'
			},
			signal: controller.signal
		});
	} finally {
		clearTimeout(timer);
	}
}

function parseDuckDuckGoHtml(html, limitPerQuery) {
	const results = [];
	const linkRegex = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
	let match = linkRegex.exec(html);
	while (match && results.length < limitPerQuery) {
		const url = decodeDuckDuckGoRedirect(decodeHtml(match[1]));
		const title = normalizeText(decodeHtml(match[2].replace(/<[^>]+>/g, ' ')));
		if (url.startsWith('http')) {
			results.push({ url: url, title: title || 'Web result' });
		}
		match = linkRegex.exec(html);
	}
	return results;
}

async function searchDuckDuckGo(query, limitPerQuery) {
	const url = 'https://duckduckgo.com/html/?q=' + encodeURIComponent(query);
	const response = await fetchWithTimeout(url, 10000);
	if (!response.ok) {
		return [];
	}
	const html = await response.text();
	return parseDuckDuckGoHtml(html, limitPerQuery);
}

function htmlToText(html) {
	const withoutScripts = html
		.replace(/<script[\s\S]*?<\/script>/gi, ' ')
		.replace(/<style[\s\S]*?<\/style>/gi, ' ')
		.replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');
	const text = withoutScripts
		.replace(/<[^>]+>/g, ' ')
		.replace(/&nbsp;/g, ' ')
		.replace(/&amp;/g, '&')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>');
	return normalizeText(text);
}

async function fetchPageCandidate(entry) {
	try {
		const response = await fetchWithTimeout(entry.url, 10000);
		if (!response.ok) {
			return null;
		}
		const type = response.headers.get('content-type') || '';
		if (!type.includes('text/html')) {
			return null;
		}
		const html = await response.text();
		const text = htmlToText(html);
		if (text.length < 500) {
			return null;
		}
		const prep = preprocessDocument(text.slice(0, 40000));
		if (prep.cleanedText.length < 200 || prep.sentences.length < 2) {
			return null;
		}
		return {
			_id: entry.url,
			originalName: entry.title,
			url: entry.url,
			cleanedText: prep.cleanedText,
			sentences: prep.sentences
		};
	} catch (_error) {
		return null;
	}
}

async function collectInternetCandidates(sentences, options) {
	const queries = buildSearchQueries(sentences);
	if (queries.length === 0) {
		return [];
	}
	const perQuery = options.perQueryResults || 4;
	const maxPages = options.maxPages || 8;
	const searched = await Promise.all(queries.map(function (query) {
		return searchDuckDuckGo(query, perQuery);
	}));
	const unique = new Map();
	searched.flat().forEach(function (item) {
		if (!unique.has(item.url) && unique.size < maxPages) {
			unique.set(item.url, item);
		}
	});
	const pages = await Promise.all(Array.from(unique.values()).map(fetchPageCandidate));
	return pages.filter(Boolean);
}

export async function findInternetMatches(preparedDoc, options) {
	const candidates = await collectInternetCandidates(preparedDoc.sentences, {
		perQueryResults: options && options.perQueryResults ? options.perQueryResults : 4,
		maxPages: options && options.maxPages ? options.maxPages : 8
	});
	if (candidates.length === 0) {
		return [];
	}
	const retrieved = retrieveCandidates(preparedDoc.sentences, candidates, 12);
	const scored = retrieved.map(function (hit) {
		const verification = comparePreparedDocs(preparedDoc, hit.doc);
		return {
			doc: hit.doc,
			retrievalScore: hit.retrievalScore,
			verification: verification
		};
	});
	return scored
		.sort(function (a, b) { return b.verification.score - a.verification.score; })
		.slice(0, 5);
}