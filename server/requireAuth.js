import jwt from 'jsonwebtoken';

export default function requireAuth(req, res, next) {
  const match = /^Bearer (.+)$/.exec(req.headers.authorization ?? '');
  if (!match) return res.status(401).json({ error: 'Missing or malformed Authorization header' });

  try {
    const payload = jwt.verify(match[1], process.env.JWT_SECRET);
    req.userId = payload.user_id;
    next();
  } catch (err) {
    const error = err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token';
    res.status(401).json({ error });
  }
}
