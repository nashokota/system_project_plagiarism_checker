import pdf from 'pdf-parse/lib/pdf-parse.js'; 
import mammoth from 'mammoth'; 
 
function normalizeWhitespace(value) { 
  return value.replace(/\s+/g, ' ').trim(); 
} 
 
export async function extractTextFromFile(file) { 
  if (!file) { 
    throw new Error('No file received'); 
  } 
 
  const lower = file.originalname.toLowerCase(); 
  let text = ''; 
 
  if (lower.endsWith('.txt')) { 
    text = file.buffer.toString('utf-8'); 
  } else if (lower.endsWith('.pdf')) { 
    const result = await pdf(file.buffer); 
    text = result.text; 
  } else if (lower.endsWith('.docx')) { 
    const result = await mammoth.extractRawText({ buffer: file.buffer }); 
    text = result.value; 
  } else if (lower.endsWith('.doc')) { 
    text = file.buffer.toString('utf-8'); 
  } else { 
    throw new Error('Unsupported file type. Use txt, pdf, doc, docx'); 
  } 
 
  text = normalizeWhitespace(text); 
  if (!text) { 
    throw new Error('Could not extract text from file'); 
  } 
 
  return text; 
}
