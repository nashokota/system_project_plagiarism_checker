function collapseWhitespace(value) { 
  return value.replace(/\s+/g, ' ').trim(); 
} 
 
function removeCitationPatterns(value) { 
  let text = value.replace(/\[[0-9,\s-]+\]/g, ' '); 
  text = text.replace(/\([A-Z][A-Za-z]+,\s*\d{4}\)/g, ' '); 
  return text; 
} 
 
function dropReferencesBlock(value) { 
  const marker = value.toLowerCase().indexOf('references'); 
  if (marker < 0) { return { text: value, removed: false }; } 
  const keep = value.slice(0, marker); 
  if (keep.length < 200) { return { text: value, removed: false }; } 
  return { text: keep, removed: true }; 
} 
 
export function splitSentences(value) { 
  const parts = value.replace(/\r/g, ' ').split(/[.!?]+/).map(function (item) { return collapseWhitespace(item); }); 
  return parts.filter(function (x) { return x.length >= 8; }); 
} 
 
function detectLanguageHeuristic(value) { 
  const letters = value.match(/[A-Za-z]/g); 
  if (!letters) { return 'unknown'; } 
  if (letters.length === 0) { return 'unknown'; } 
  const ascii = value.match(/[\x00-\x7F]/g); 
  let ratio = 0; 
  if (ascii) { ratio = ascii.length / value.length; } 
  if (ratio > 0.92) { return 'english-like'; } 
  return 'multilingual-like'; 
} 
 
export function preprocessDocument(rawText) { 
  const base = collapseWhitespace(rawText); 
  const refs = dropReferencesBlock(base); 
  const noCitations = removeCitationPatterns(refs.text); 
  const cleanedText = collapseWhitespace(noCitations); 
  const sentences = splitSentences(cleanedText); 
  const language = detectLanguageHeuristic(cleanedText); 
  return { cleanedText: cleanedText, sentences: sentences, language: language, referencesRemoved: refs.removed }; 
} 
