import jwt from "jsonwebtoken";

function optionalAuthMiddleware(req, res, next) {
  const accessToken = req.cookies?.accessToken;

  if (!accessToken) {
    return next();
  }

  try {
    const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);

    req.user = {
      userId: decoded.userId,
    };
  } catch {
    // Continue as an unauthenticated visitor
  }

  return next();
}

export default optionalAuthMiddleware;
