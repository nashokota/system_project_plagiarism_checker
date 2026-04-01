import { Document } from '../models/Document.js'; 
import { extractTextFromFile } from '../services/textExtraction.js'; 
import { preprocessDocument } from '../services/preprocess.js'; 
import { retrieveCandidates } from '../services/retrieval.js'; 
import { comparePreparedDocs, buildPairMatrix } from '../services/similarity.js'; 
import { findInternetMatches } from '../services/internetSimilarity.js'; 
 
function preparedFromStored(doc) { 
  const prep = preprocessDocument(doc.cleanedText); 
  return { _id: doc._id, originalName: doc.originalName, cleanedText: doc.cleanedText, sentences: prep.sentences }; 
} 

function uniqueTopMatches(scoredItems, limit) {
  const seen = new Set();
  const picked = [];
  for (const item of scoredItems) {
    const key = item.targetUrl ? String(item.targetUrl).toLowerCase() : String(item.targetId);
    if (seen.has(key)) { continue; }
    seen.add(key);
    picked.push(item);
    if (picked.length >= limit) { break; }
  }
  return picked;
}
 
function reportForOne(sourceDoc, scoredCandidates) { 
  const items = scoredCandidates.map(function (item) { 
    return {
      targetId: item.doc._id,
      targetName: item.doc.originalName,
      targetUrl: item.doc.url ? item.doc.url : null,
      sourceRetrievalScore: item.retrievalScore,
      score: item.verification.score,
      layers: item.verification.layers,
      evidence: item.verification.evidence,
      matchedSections: item.verification.matchedSections ? item.verification.matchedSections : []
    }; 
  }); 
  items.sort(function (a, b) { return b.score - a.score; }); 
  return { sourceId: sourceDoc._id, sourceName: sourceDoc.originalName, topMatches: uniqueTopMatches(items, 5) }; 
} 

function parseBoolean(input, fallback) {
  if (typeof input !== 'string') { return fallback; }
  const value = input.trim().toLowerCase();
  if (value === 'true' || value === '1' || value === 'yes' || value === 'on') { return true; }
  if (value === 'false' || value === '0' || value === 'no' || value === 'off') { return false; }
  return fallback;
}
 
export async function uploadAndAnalyze(req, res, next) { 
  try { 
    const files = req.files ? req.files : []; 
    if (files.length === 0) { return res.status(400).json({ message: 'Upload at least one file' }); } 
    const sourceGroup = req.body.sourceGroup ? req.body.sourceGroup : 'default'; 
    const includeInternet = parseBoolean(req.body.includeInternet, true);
    const saved = []; 
    const preparedUploaded = []; 
    for (const file of files) { 
      const rawText = await extractTextFromFile(file); 
      const prep = preprocessDocument(rawText); 
      const wordCount = prep.cleanedText.split(/\s+/).filter(Boolean).length; 
      const doc = await Document.create({ originalName: file.originalname, mimeType: file.mimetype, size: file.size, sourceGroup: sourceGroup, rawText: rawText, cleanedText: prep.cleanedText, language: prep.language, wordCount: wordCount, sentenceCount: prep.sentences.length, charCount: prep.cleanedText.length }); 
      saved.push(doc); 
      preparedUploaded.push({ _id: doc._id, originalName: doc.originalName, cleanedText: prep.cleanedText, sentences: prep.sentences }); 
    } 
    const existing = await Document.find({ _id: { $nin: saved.map(function (d) { return d._id; }) } }).select('_id originalName cleanedText').lean(); 
    const againstExisting = []; 
    for (const one of preparedUploaded) { 
      const retrieved = retrieveCandidates(one.sentences, existing, 80); 
      const verified = retrieved.map(function (hit) { 
        const prepTarget = preparedFromStored(hit.doc); 
        const verification = comparePreparedDocs(one, prepTarget); 
        return { doc: hit.doc, retrievalScore: hit.retrievalScore, verification: verification }; 
      }); 
      againstExisting.push(reportForOne(one, verified));
    }
    const internetMatches = [];
    if (includeInternet) {
      for (const one of preparedUploaded) {
        const internetScored = await findInternetMatches(one, {
          perQueryResults: Number(process.env.INTERNET_RESULTS_PER_QUERY ? process.env.INTERNET_RESULTS_PER_QUERY : 4),
          maxPages: Number(process.env.INTERNET_MAX_PAGES ? process.env.INTERNET_MAX_PAGES : 8)
        });
        internetMatches.push(reportForOne(one, internetScored));
      }
    }
    const amongUploaded = buildPairMatrix(preparedUploaded)
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, 5); 
    const uploaded = saved.map(function (d) { return { _id: d._id, originalName: d.originalName, sourceGroup: d.sourceGroup, language: d.language, wordCount: d.wordCount, sentenceCount: d.sentenceCount, charCount: d.charCount, createdAt: d.createdAt }; }); 
    return res.status(201).json({ uploaded: uploaded, retrievalAndVerification: againstExisting, internetMatches: internetMatches, amongUploaded: amongUploaded, scoringModel: 'weighted(exact, structural, semantic, paraphrase)' }); 
  } catch (error) { next(error); } 
} 
 
export async function listDocuments(req, res, next) { 
  try { 
    const filter = {}; 
    if (req.query.group) { filter.sourceGroup = req.query.group; } 
    const docs = await Document.find(filter).select('originalName sourceGroup language wordCount sentenceCount charCount createdAt').sort({ createdAt: -1 }).lean(); 
    res.json(docs); 
  } catch (error) { next(error); } 
} 
 
export async function compareByIds(req, res, next) { 
  try { 
    const ids = req.body.documentIds ? req.body.documentIds : []; 
    if (ids.length < 2) { return res.status(400).json({ message: 'Provide at least two documentIds' }); } 
    const docs = await Document.find({ _id: { $in: ids } }).select('_id originalName cleanedText'); 
    if (docs.length < 2) { return res.status(404).json({ message: 'Not enough documents found' }); } 
    const prepared = docs.map(preparedFromStored); 
    const pairs = buildPairMatrix(prepared); 
    res.json({ compared: docs.length, pairs: pairs }); 
  } catch (error) { next(error); } 
} 
 
export async function roadmap(req, res) { 
  res.json({ 
    weeks: 12, 
    highlights: ['Hybrid retrieval and verification', 'Paraphrase-aware layer', 'Explainable reports', 'Optional stylometry and cross-language modules'], 
    phases: ['Foundations + baseline', 'BM25 retrieval', 'Semantic search', 'Scoring', 'Paraphrase engine', 'Evaluation and polish'] 
  }); 

}
