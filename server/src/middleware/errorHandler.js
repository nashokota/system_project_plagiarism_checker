export function notFound(_req, _res, next) { 
  const error = new Error('Route not found'); 
  error.statusCode = 404; 
  next(error); 
} 
 
export function errorHandler(err, _req, res, _next) { 
  const status = err.statusCode ? err.statusCode : 500; 
  const message = err.message ? err.message : 'Internal server error'; 
  res.status(status).json({ message: message }); 
} 
