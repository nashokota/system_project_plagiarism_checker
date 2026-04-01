import express from 'express'; 
import cors from 'cors'; 
import dotenv from 'dotenv'; 
import documentRoutes from './routes/documentRoutes.js'; 
import { connectDB } from './config/db.js'; 
import { notFound, errorHandler } from './middleware/errorHandler.js'; 
dotenv.config(); 
const app = express(); 
const port = process.env.PORT ? Number(process.env.PORT) : 5000; 
const origin = process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN : 'http://localhost:5173'; 
app.use(cors({ origin: origin })); 
app.use(express.json()); 
app.get('/api/health', function (_req, res) { res.json({ status: 'ok' }); }); 
app.use('/api', documentRoutes); 
app.use(notFound); 
app.use(errorHandler); 

async function start() {
	await connectDB();
	app.listen(port, function () {
		console.log('Server listening on port ' + port);
	});
}

start().catch(function (error) {
	console.error('Failed to start server:', error.message);
	process.exit(1);
});
