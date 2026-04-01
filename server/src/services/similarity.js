const STOPWORDS = new Set([
	'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'else', 'for', 'to', 'of', 'in', 'on', 'at', 'by', 'with',
	'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'it', 'its', 'that', 'this', 'these', 'those',
	'we', 'you', 'they', 'he', 'she', 'them', 'his', 'her', 'our', 'your', 'their', 'not', 'no', 'do', 'does', 'did'
]);

function tokenize(text) {
	const tokens = text.toLowerCase().match(/[a-z0-9]+/g);
	if (!tokens) { return []; }
	return tokens.filter(function (t) { return t.length > 1 && !STOPWORDS.has(t); });
}

function vectorizeTokens(tokens) {
	const map = new Map();
	let normSquare = 0;
	tokens.forEach(function (token) {
		const next = (map.get(token) ? map.get(token) : 0) + 1;
		map.set(token, next);
	});
	map.forEach(function (count) {
		normSquare += count * count;
	});
	return { tf: map, norm: Math.sqrt(normSquare) };
}

function cosineFromVectors(vecA, vecB) {
	if (vecA.norm === 0 || vecB.norm === 0) { return 0; }
	let dot = 0;
	vecA.tf.forEach(function (countA, term) {
		if (vecB.tf.has(term)) {
			dot += countA * vecB.tf.get(term);
		}
	});
	return dot / (vecA.norm * vecB.norm);
}

function lexicalOverlapFromTokens(tokensA, tokensB) {
	if (tokensA.length === 0 || tokensB.length === 0) { return 0; }
	return jaccardFromArrays(tokensA, tokensB);
}

function sentenceSimilarityPair(a, b) {
	const cosine = cosineFromVectors(a.vector, b.vector);
	const overlap = lexicalOverlapFromTokens(a.tokens, b.tokens);
	return (cosine * 0.8) + (overlap * 0.2);
}

function prepareSentences(sentences) {
	return sentences.map(function (sentence) {
		const tokens = tokenize(sentence);
		return {
			text: sentence,
			tokens: tokens,
			vector: vectorizeTokens(tokens)
		};
	});
}
function ngrams(tokens, n) { const out = []; let i = 0; while (i <= tokens.length - n) { out.push(tokens.slice(i, i + n).join(' ')); i += 1; } return out; } 
function jaccardFromArrays(a, b) { const aSet = new Set(a); const bSet = new Set(b); let inter = 0; aSet.forEach(function (item) { if (bSet.has(item)) { inter += 1; } }); const union = aSet.size + bSet.size - inter; if (union === 0) { return 0; } return inter / union; } 
function cosineTokens(aTokens, bTokens) {
	const vecA = vectorizeTokens(aTokens);
	const vecB = vectorizeTokens(bTokens);
	return cosineFromVectors(vecA, vecB);
}
function sentenceMaxSimilarity(sentencesA, sentencesB) {
	if (sentencesA.length === 0) { return 0; }
	if (sentencesB.length === 0) { return 0; }
	const preparedA = prepareSentences(sentencesA);
	const preparedB = prepareSentences(sentencesB);
	let total = 0;
	preparedA.forEach(function (sourceSentence) {
		let local = 0;
		preparedB.forEach(function (targetSentence) {
			const sim = sentenceSimilarityPair(sourceSentence, targetSentence);
			if (sim > local) { local = sim; }
		});
		total += local;
	});
	return total / preparedA.length;
}
function structural(sentencesA, sentencesB) { const lenA = sentencesA.length; const lenB = sentencesB.length; if (lenA === 0) { return 0; } if (lenB === 0) { return 0; } const sizePenalty = 1 - Math.min(Math.abs(lenA - lenB) / Math.max(lenA, lenB), 1); const overlap = jaccardFromArrays(sentencesA.map(function (s) { return s.slice(0, 40).toLowerCase(); }), sentencesB.map(function (s) { return s.slice(0, 40).toLowerCase(); })); return (sizePenalty * 0.5) + (overlap * 0.5); } 
function toSectionText(sentences) {
	if (sentences.length === 0) { return ''; }
	return sentences.map(function (sentence) {
		const trimmed = sentence.trim();
		if (!trimmed) { return ''; }
		if (/[.!?]$/.test(trimmed)) { return trimmed; }
		return trimmed + '.';
	}).filter(Boolean).join(' ');
}

function mergeNearbyRanges(indices, maxGap) {
	if (indices.length === 0) { return []; }
	const ranges = [];
	let start = indices[0];
	let end = indices[0];
	for (let i = 1; i < indices.length; i += 1) {
		const idx = indices[i];
		if (idx - end <= maxGap) {
			end = idx;
			continue;
		}
		ranges.push({ start: start, end: end });
		start = idx;
		end = idx;
	}
	ranges.push({ start: start, end: end });
	return ranges;
}

function buildMatchedSections(sentencesA, sentencesB, evidenceRows) {
	if (sentencesB.length === 0 || evidenceRows.length === 0) { return []; }
	const sortedTargetIndices = Array.from(new Set(evidenceRows.map(function (row) { return row.targetIndex; }))).sort(function (a, b) { return a - b; });
	const merged = mergeNearbyRanges(sortedTargetIndices, 1);
	const sections = merged.map(function (range) {
		const expandedStart = Math.max(0, range.start - 2);
		const expandedEnd = Math.min(sentencesB.length - 1, range.end + 2);
		const sectionSentences = sentencesB.slice(expandedStart, expandedEnd + 1);
		const supportingRows = evidenceRows
			.filter(function (row) { return row.targetIndex >= range.start && row.targetIndex <= range.end; })
			.sort(function (a, b) { return b.similarity - a.similarity; });
		return {
			sectionText: toSectionText(sectionSentences),
			reference: {
				startSentence: expandedStart + 1,
				endSentence: expandedEnd + 1
			},
			sectionScore: supportingRows.length > 0 ? supportingRows[0].similarity : 0,
			supportingPairs: supportingRows.slice(0, 3).map(function (row) {
				return {
					sourceSentence: sentencesA[row.sourceIndex],
					targetSentence: sentencesB[row.targetIndex],
					similarity: row.similarity
				};
			})
		};
	});
	sections.sort(function (a, b) { return b.sectionScore - a.sectionScore; });
	return sections.slice(0, 3);
}

function evidence(sentencesA, sentencesB) {
	const preparedA = prepareSentences(sentencesA);
	const preparedB = prepareSentences(sentencesB);
	const rows = [];
	preparedA.forEach(function (sourceSentence, sourceIndex) {
		let bestTargetSentence = null;
		let bestTargetIndex = -1;
		let bestScore = 0;
		preparedB.forEach(function (targetSentence, targetIndex) {
			const sim = sentenceSimilarityPair(sourceSentence, targetSentence);
			if (sim > bestScore) {
				bestScore = sim;
				bestTargetSentence = targetSentence;
				bestTargetIndex = targetIndex;
			}
		});
		if (bestTargetSentence) {
			rows.push({
				sourceSentence: sourceSentence.text,
				targetSentence: bestTargetSentence.text,
				similarity: Number((bestScore * 100).toFixed(2)),
				sourceIndex: sourceIndex,
				targetIndex: bestTargetIndex,
				rawScore: bestScore
			});
		}
	});
	rows.sort(function (a, b) { return b.rawScore - a.rawScore; });
	const thresholdSeed = rows.slice(0, 4);
	const dynamicThreshold = thresholdSeed.length > 0
		? Math.max(0.45, Math.min(0.75, thresholdSeed.reduce(function (sum, row) { return sum + row.rawScore; }, 0) / thresholdSeed.length * 0.75))
		: 0.5;
	const filtered = rows.filter(function (row) { return row.rawScore >= dynamicThreshold; });
	const topRows = filtered.slice(0, 8).map(function (row) {
		return {
			sourceSentence: row.sourceSentence,
			targetSentence: row.targetSentence,
			similarity: row.similarity,
			sourceIndex: row.sourceIndex,
			targetIndex: row.targetIndex
		};
	});
	return {
		pairs: topRows.map(function (row) {
			return {
				sourceSentence: row.sourceSentence,
				targetSentence: row.targetSentence,
				similarity: row.similarity
			};
		}),
		sections: buildMatchedSections(sentencesA, sentencesB, topRows)
	};
}

export function comparePreparedDocs(docA, docB) { 
	const tokA = tokenize(docA.cleanedText); 
	const tokB = tokenize(docB.cleanedText); 
	const ngramSize = Math.max(2, Math.min(5, Math.floor(Math.min(tokA.length, tokB.length) / 8) || 2));
	const exact = jaccardFromArrays(ngrams(tokA, ngramSize), ngrams(tokB, ngramSize)); 
	const semantic = cosineTokens(tokA, tokB); 
	const structure = structural(docA.sentences, docB.sentences); 
	const paraphrase = (sentenceMaxSimilarity(docA.sentences, docB.sentences) + sentenceMaxSimilarity(docB.sentences, docA.sentences)) / 2; 
	const finalScore = (0.25 * exact) + (0.2 * structure) + (0.25 * semantic) + (0.3 * paraphrase); 
	const evidenceResult = evidence(docA.sentences, docB.sentences);
	return { 
		score: Number((finalScore * 100).toFixed(2)), 
		layers: { 
			exactMatch: Number((exact * 100).toFixed(2)), 
			structuralSimilarity: Number((structure * 100).toFixed(2)), 
			semanticSimilarity: Number((semantic * 100).toFixed(2)), 
			paraphraseLikelihood: Number((paraphrase * 100).toFixed(2)) 
		}, 
		evidence: evidenceResult.pairs,
		matchedSections: evidenceResult.sections
	}; 
} 

export function buildPairMatrix(preparedDocs) {
	const pairs = [];
	for (let i = 0; i < preparedDocs.length; i += 1) {
		for (let j = i + 1; j < preparedDocs.length; j += 1) {
			const source = preparedDocs[i];
			const target = preparedDocs[j];
			const cmp = comparePreparedDocs(source, target);
			pairs.push({
				sourceId: source._id,
				sourceName: source.originalName,
				targetId: target._id,
				targetName: target.originalName,
				score: cmp.score,
				layers: cmp.layers,
				evidence: cmp.evidence
			});
		}
	}
	pairs.sort(function (a, b) { return b.score - a.score; });
	return pairs;
}
