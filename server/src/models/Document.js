import mongoose from 'mongoose'; 
 
const documentSchema = new mongoose.Schema({ 
  originalName: { type: String, required: true }, 
  mimeType: { type: String, required: true }, 
  size: { type: Number, required: true }, 
  sourceGroup: { type: String, default: 'default' }, 
  rawText: { type: String, required: true }, 
  cleanedText: { type: String, required: true }, 
  language: { type: String, default: 'unknown' }, 
  wordCount: { type: Number, required: true }, 
  sentenceCount: { type: Number, required: true }, 
  charCount: { type: Number, required: true } 
}, { timestamps: true }); 

export const Document = mongoose.model('Document', documentSchema);
 
