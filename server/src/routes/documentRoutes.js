import { Router } from 'express'; 
import multer from 'multer'; 
import { uploadAndAnalyze, listDocuments, compareByIds, roadmap } from '../controllers/documentController.js'; 
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: Number(process.env.MAX_FILE_MB ? process.env.MAX_FILE_MB : 10) * 1024 * 1024 }, fileFilter: function (_req, file, cb) { const name = file.originalname.toLowerCase(); let ok = false; if (name.endsWith('.txt')) { ok = true; } if (name.endsWith('.pdf')) { ok = true; } if (name.endsWith('.doc')) { ok = true; } if (name.endsWith('.docx')) { ok = true; } if (!ok) { return cb(new Error('Only txt, pdf, doc, docx files are allowed')); } cb(null, true); } }); 
const router = Router(); 
router.get('/roadmap', roadmap); 
router.get('/documents', listDocuments); 
router.post('/upload', upload.array('files', 25), uploadAndAnalyze); 
router.post('/compare', compareByIds); 

export default router;
