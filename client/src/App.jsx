import { useState } from 'react';
import axios from 'axios';

const api = axios.create({ baseURL: 'http://localhost:5000/api' });

function errorText(e) {
	if (!e) { return 'Request failed'; }
	if (e.response && e.response.data && e.response.data.message) { return e.response.data.message; }
	if (e.message) { return e.message; }
	return 'Request failed';
}

function tokenSet(text) {
	const tokens = text.toLowerCase().match(/[a-z0-9]+/g);
	return new Set(tokens ? tokens : []);
}

function markSharedWords(baseSentence, otherSentence) {
	const shared = tokenSet(otherSentence);
	const chunks = baseSentence.split(/(\s+|[^A-Za-z0-9\s]+)/);
	return chunks.map(function (chunk, index) {
		if (/^[A-Za-z0-9]+$/.test(chunk) && shared.has(chunk.toLowerCase())) {
			return <mark key={String(index) + chunk}>{chunk}</mark>;
		}
		return <span key={String(index) + chunk}>{chunk}</span>;
	});
}

function scoreClass(score) {
	if (score >= 75) { return 'score-high'; }
	if (score >= 40) { return 'score-mid'; }
	return 'score-low';
}

function hostFromUrl(url) {
	if (!url) { return ''; }
	try {
		return new URL(url).hostname;
	} catch (_error) {
		return url;
	}
}

function formatBytes(size) {
	if (!size || size <= 0) { return '0 B'; }
	const units = ['B', 'KB', 'MB', 'GB'];
	let value = size;
	let unitIndex = 0;
	while (value >= 1024 && unitIndex < units.length - 1) {
		value = value / 1024;
		unitIndex += 1;
	}
	return (value >= 100 ? value.toFixed(0) : value.toFixed(1)) + ' ' + units[unitIndex];
}

function MatchedSections(props) {
	const sections = props.sections ? props.sections : [];
	const targetName = props.targetName ? props.targetName : 'Matched file';
	if (sections.length === 0) {
		return <p className='muted'>No consolidated matching section was found.</p>;
	}
	return (
		<div className='section-list'>
			{sections.map(function (section, index) {
				const ref = section.reference ? section.reference : null;
				const start = ref && ref.startSentence ? ref.startSentence : null;
				const end = ref && ref.endSentence ? ref.endSentence : null;
				return (
					<article key={String(index) + section.sectionText.slice(0, 24)} className='section-card'>
						<header className='section-card-head'>
							<p className='label'>Matching section</p>
							<p className={'score-pill ' + scoreClass(section.sectionScore ? section.sectionScore : 0)}>{section.sectionScore ? section.sectionScore : 0}% peak sentence</p>
						</header>
						<p className='matched-text'>{section.sectionText}</p>
						<p className='reference-meta'>Reference: {targetName}{start && end ? ' (sentences ' + start + '-' + end + ')' : ''}</p>
					</article>
				);
			})}
		</div>
	);
}

function EvidenceList(props) {
	const evidence = props.evidence ? props.evidence : [];
	const leftTitle = props.leftTitle ? props.leftTitle : 'Your uploaded file';
	const rightTitle = props.rightTitle ? props.rightTitle : 'Matched file';
	const matchedSections = props.matchedSections ? props.matchedSections : [];
	const targetUrl = props.targetUrl ? props.targetUrl : null;
	if (evidence.length === 0) {
		return (
			<div className='evidence-list'>
				<MatchedSections sections={matchedSections} targetName={rightTitle} />
				{targetUrl ? <a href={targetUrl} target='_blank' rel='noreferrer' className='source-link'>Open reference source</a> : null}
				<p className='muted'>No strong sentence-level overlap was detected for this match.</p>
			</div>
		);
	}
	return (
		<div className='evidence-list side-by-side'>
			<MatchedSections sections={matchedSections} targetName={rightTitle} />
			{targetUrl ? <a href={targetUrl} target='_blank' rel='noreferrer' className='source-link'>Open reference source</a> : null}
			<header className='lane-head'>
				<div className='lane-title-wrap'>
					<p className='label'>Left Document</p>
					<p className='lane-title'>{leftTitle}</p>
				</div>
				<div className='lane-title-wrap align-right'>
					<p className='label'>Right Document</p>
					<p className='lane-title'>{rightTitle}</p>
				</div>
			</header>
			{evidence.slice(0, 5).map(function (row, i) {
				return (
					<article key={String(i) + row.sourceSentence} className='evidence-card'>
						<header className='evidence-header'>
							<p className='label'>Aligned Similar Portion</p>
							<p className={'score-pill ' + scoreClass(row.similarity)}>Sentence similarity: {row.similarity}%</p>
						</header>
						<div className='evidence-grid'>
							<div className='sentence-panel'>
								<p className='label'>Uploaded (Left)</p>
								<p>{markSharedWords(row.sourceSentence, row.targetSentence)}</p>
							</div>
							<div className='sentence-panel'>
								<p className='label'>Match (Right)</p>
								<p>{markSharedWords(row.targetSentence, row.sourceSentence)}</p>
							</div>
						</div>
					</article>
				);
			})}
		</div>
	);
}

function ExistingMatches(props) {
	const groups = props.groups ? props.groups : [];
	return (
		<section className='panel surface'>
			<div className='section-head'>
				<h2>Database Matches</h2>
				<p className='muted'>Each uploaded file is matched with stored documents. Highlighted words show overlap in sentence-level evidence.</p>
			</div>
			{groups.map(function (one) {
				return (
					<div key={one.sourceId} className='result-shell'>
						<div className='result-head'>
							<h3>{one.sourceName}</h3>
							<span className='meta-pill'>Top {Math.min(one.topMatches.length, 5)} linked documents</span>
						</div>
						{one.topMatches.slice(0, 5).map(function (match) {
							return (
								<div key={String(match.targetId) + match.targetName} className='match-block stack'>
									<div className='match-head'>
										<p>Matched with <strong>{match.targetName}</strong></p>
										<p className={'score-pill ' + scoreClass(match.score)}>{match.score}% overall</p>
									</div>
									<EvidenceList
										evidence={match.evidence}
										matchedSections={match.matchedSections}
										leftTitle={one.sourceName}
										rightTitle={match.targetName}
										targetUrl={match.targetUrl}
									/>
								</div>
							);
						})}
					</div>
				);
			})}
		</section>
	);
}

function InternetMatches(props) {
	const groups = props.groups ? props.groups : [];
	return (
		<section className='panel surface'>
			<div className='section-head'>
				<h2>Internet Matches</h2>
				<p className='muted'>Similarity checks against publicly available web pages discovered from your uploaded text.</p>
			</div>
			{groups.map(function (one) {
				return (
					<div key={'internet-' + one.sourceId} className='result-shell'>
						<div className='result-head'>
							<h3>{one.sourceName}</h3>
							<span className='meta-pill'>Top {Math.min(one.topMatches.length, 5)} web pages</span>
						</div>
						{one.topMatches.slice(0, 5).map(function (match) {
							return (
								<div key={'internet-' + String(match.targetId)} className='match-block stack'>
									<div className='match-head'>
										<div className='match-meta'>
											<p>Matched with <strong>{match.targetName}</strong></p>
											{match.targetUrl ? (
												<a href={match.targetUrl} target='_blank' rel='noreferrer' className='source-link'>
													{hostFromUrl(match.targetUrl)}
												</a>
											) : null}
										</div>
										<p className={'score-pill ' + scoreClass(match.score)}>{match.score}% overall</p>
									</div>
									<EvidenceList
										evidence={match.evidence}
										matchedSections={match.matchedSections}
										leftTitle={one.sourceName}
										rightTitle={match.targetName}
										targetUrl={match.targetUrl}
									/>
								</div>
							);
						})}
						{one.topMatches.length === 0 ? <p className='muted'>No confident internet match found for this file.</p> : null}
					</div>
				);
			})}
		</section>
	);
}

function UploadedMatches(props) {
	const pairs = props.pairs ? props.pairs : [];
	return (
		<section className='panel surface'>
			<div className='section-head'>
				<h2>Upload Batch Cross-Check</h2>
				<p className='muted'>Direct overlap among documents uploaded in this run.</p>
			</div>
			{pairs.map(function (pair, i) {
				return (
					<div key={String(i) + pair.sourceId + pair.targetId} className='result-shell'>
						<div className='match-head'>
							<p><strong>{pair.sourceName}</strong> vs <strong>{pair.targetName}</strong></p>
							<p className={'score-pill ' + scoreClass(pair.score)}>{pair.score}% overall</p>
						</div>
						<EvidenceList
							evidence={pair.evidence}
							matchedSections={pair.matchedSections}
							leftTitle={pair.sourceName}
							rightTitle={pair.targetName}
						/>
					</div>
				);
			})}
		</section>
	);
}

function Summary(props) {
	const result = props.result;
	if (!result) { return null; }
	const uploadedPairs = result.amongUploaded ? result.amongUploaded.length : 0;
	const existingGroups = result.retrievalAndVerification ? result.retrievalAndVerification.length : 0;
	const internetGroups = result.internetMatches ? result.internetMatches.length : 0;
	const allScores = [];
	if (result.amongUploaded) {
		result.amongUploaded.forEach(function (p) { allScores.push(p.score); });
	}
	if (result.retrievalAndVerification) {
		result.retrievalAndVerification.forEach(function (g) {
			(g.topMatches || []).forEach(function (m) { allScores.push(m.score); });
		});
	}
	if (result.internetMatches) {
		result.internetMatches.forEach(function (g) {
			(g.topMatches || []).forEach(function (m) { allScores.push(m.score); });
		});
	}
	const maxScore = allScores.length > 0 ? Math.max.apply(null, allScores) : 0;
	const totalRetrieved = result.retrievalAndVerification ? result.retrievalAndVerification.reduce(function (acc, group) {
		return acc + (group.topMatches ? group.topMatches.length : 0);
	}, 0) : 0;
	const totalInternet = result.internetMatches ? result.internetMatches.reduce(function (acc, group) {
		return acc + (group.topMatches ? group.topMatches.length : 0);
	}, 0) : 0;
	return (
		<section className='summary-grid'>
			<article className='metric-card strong'>
				<p className='label'>Uploaded Documents</p>
				<p className='metric'>{Math.max(existingGroups, internetGroups)}</p>
			</article>
			<article className='metric-card'>
				<p className='label'>Pairwise Checks</p>
				<p className='metric'>{uploadedPairs}</p>
			</article>
			<article className='metric-card'>
				<p className='label'>DB Matches</p>
				<p className='metric'>{totalRetrieved}</p>
			</article>
			<article className='metric-card'>
				<p className='label'>Internet Matches</p>
				<p className='metric'>{totalInternet}</p>
			</article>
			<article className='metric-card'>
				<p className='label'>Highest Similarity</p>
				<p className='metric'>{maxScore}%</p>
			</article>
		</section>
	);
}

export default function App() {
	const [files, setFiles] = useState([]);
	const [group, setGroup] = useState('batch-a');
	const [result, setResult] = useState(null);
	const [error, setError] = useState('');
	const [loading, setLoading] = useState(false);
	const [includeInternet, setIncludeInternet] = useState(true);

	async function onUpload(ev) {
		ev.preventDefault();
		if (files.length === 0) { return; }
		setLoading(true);
		setError('');
		try {
			const fd = new FormData();
			fd.append('sourceGroup', group);
			fd.append('includeInternet', includeInternet ? 'true' : 'false');
			files.forEach(function (file) { fd.append('files', file); });
			const response = await api.post('/upload', fd);
			setResult(response.data);
		} catch (e) {
			setError(errorText(e));
		}
		setLoading(false);
	}

	return (
		<main className='workspace'>
			<div className='hero-orbit' aria-hidden='true' />
			<header className='topbar panel'>
				<div>
					<p className='eyebrow'>Similarity Operations Console</p>
					<h1>Evidence Intelligence</h1>
					<p className='intro'>Analyze text overlap across uploaded and stored documents with explainable sentence-level evidence.</p>
				</div>
				<div className='status-tag'>
					<span className={loading ? 'status-dot active' : 'status-dot'} />
					{loading ? 'Analysis in progress' : 'Ready for upload'}
				</div>
			</header>

			<section className='panel control-grid'>
				<form onSubmit={onUpload} className='upload-grid'>
					<label className='field'>
						<span className='label'>Batch Label</span>
						<input
							value={group}
							onChange={function (e) { setGroup(e.target.value); }}
							placeholder='example: semester-1'
						/>
					</label>
					<label className='field'>
						<span className='label'>Documents</span>
						<input
							type='file'
							multiple
							accept='.txt,.pdf,.doc,.docx'
							onChange={function (e) { setFiles(e.target.files ? Array.from(e.target.files) : []); }}
						/>
					</label>
					<label className='toggle-field'>
						<input
							type='checkbox'
							checked={includeInternet}
							onChange={function (e) { setIncludeInternet(e.target.checked); }}
						/>
						<span>Check internet sources</span>
					</label>
					<button className='primary-btn' type='submit' disabled={loading || files.length === 0}>{loading ? 'Running Similarity Check...' : 'Run Similarity Analysis'}</button>
				</form>
				<aside className='selection-panel'>
					<p className='label'>Selected files</p>
					{files.length === 0 ? <p className='muted'>No documents selected.</p> : null}
					<ul className='file-list'>
						{files.map(function (f) {
							return <li key={f.name + String(f.size)}><span>{f.name}</span><span className='muted'>{formatBytes(f.size)}</span></li>;
						})}
					</ul>
				</aside>
			</section>

			{error ? <section className='error panel'>{error}</section> : null}
			<section className='results-zone'>
				<Summary result={result} />
				{result ? (
					<>
						<UploadedMatches pairs={result.amongUploaded} />
						<InternetMatches groups={result.internetMatches} />
						<ExistingMatches groups={result.retrievalAndVerification} />
					</>
				) : (
					<section className='panel empty-state'>
						<h2>No Analysis Yet</h2>
						<p className='muted'>Upload at least one document to generate overlap evidence, top matches, and sentence-level highlights.</p>
					</section>
				)}
			</section>
		</main>
	);
}
