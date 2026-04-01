# Proposal-Aligned MERN Plagiarism Checker 
 
This implementation is aligned with your project proposal: two-stage retrieval + multi-layer verification + explainable reporting. 
 
## Implemented Alignment 
- Two-stage pipeline: candidate retrieval then deep verification 
- Multi-layer scoring: exact, structural, semantic, paraphrase-likelihood 
- Explainability: matched evidence sentences with per-sentence similarity 
- Preprocessing pipeline: normalization, citation-pattern cleanup, references block handling, sentence chunking 
- Batch analysis: among uploaded files and against previously stored submissions 
- 12-week roadmap endpoint: `GET /api/roadmap` 
 
## Stack 
- MongoDB + Mongoose 
- Express + Node.js 
- React + Vite 
 
## API 
- `GET /api/health` 
- `GET /api/documents` 
- `POST /api/upload` (multipart field: `files`, optional `sourceGroup`) 
- `POST /api/compare` with `{ \"documentIds\": [\"id1\", \"id2\"] }` 
- `GET /api/roadmap` 
 
## Setup 
1. Create `server/.env` from `server/.env.example`. 
2. Start MongoDB. 
3. Install dependencies: 
   - `cd server && npm install` 
   - `cd ../client && npm install` 
4. Run: 
   - `cd server && npm run dev` 
   - `cd client && npm run dev` 
 
## Notes on Scope vs Turnitin 
- This project follows Turnitin-like architecture patterns but not Turnitin-scale corpus size. 
- It is positioned as a strong academic prototype with novelty through layered scoring and explainable outputs.
# system_project_plagiarism_checker
