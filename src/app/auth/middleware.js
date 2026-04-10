import jwt from "jsonwebtoken";
import { ApiError } from "../core/ApiError.js";

const requireAuth = (req, res, next) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7)
    : null;

  if (!token) {
    next(new ApiError(401, "Access token missing"));
    return;
  }

  try {
    const payload = jwt.verify(
      token,
      process.env.ACCESS_TOKEN_SECRET || "access-secret"
    );
    req.user = payload;
    next();
  } catch (error) {
    next(new ApiError(401, "Invalid or expired access token"));
  }
};

export { requireAuth };
