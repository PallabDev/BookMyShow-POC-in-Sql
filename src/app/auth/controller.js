import crypto from "crypto";
import jwt from "jsonwebtoken";
import { pool } from "../core/db.js";
import { ApiError } from "../core/ApiError.js";
import { ApiResponse } from "../core/ApiResponse.js";
import { asyncHandler } from "../core/asyncHandler.js";

const accessTokenSecret = process.env.ACCESS_TOKEN_SECRET || "access-secret";
const refreshTokenSecret =
  process.env.REFRESH_TOKEN_SECRET || "refresh-secret";
const accessExpiresIn = process.env.ACCESS_TOKEN_EXPIRES_IN || "15m";
const refreshExpiresIn = process.env.REFRESH_TOKEN_EXPIRES_IN || "7d";

const createSalt = () => crypto.randomBytes(16).toString("hex");

const createSha256 = (value) =>
  crypto.createHash("sha256").update(value).digest("hex");

const hashPassword = (password, salt) => createSha256(`${password}${salt}`);

const createAccessToken = (user) =>
  jwt.sign(
    {
      id: user.id,
      email: user.email,
      fullname: user.fullname
    },
    accessTokenSecret,
    { expiresIn: accessExpiresIn }
  );

const createRefreshToken = (user) =>
  jwt.sign({ id: user.id }, refreshTokenSecret, { expiresIn: refreshExpiresIn });

const ensureUsersTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      fullname TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      refresh_token_hash TEXT
    )
  `);
};

const register = asyncHandler(async (req, res) => {
  await ensureUsersTable();
  const fullname = (req.body.fullname || "").trim();
  const email = (req.body.email || "").trim().toLowerCase();
  const password = req.body.password || "";

  if (!fullname || !email || !password) {
    throw new ApiError(400, "fullname, email and password are required");
  }

  const existing = await pool.query("SELECT id FROM users WHERE email = $1", [
    email
  ]);
  if (existing.rowCount > 0) {
    console.log("User already exists");
    // throw new Api
    throw new ApiError(409, "Email already registered");
  }



  const salt = createSalt();
  const passwordHash = hashPassword(password, salt);
  const created = await pool.query(
    "INSERT INTO users (fullname, email, password_hash, salt) VALUES ($1, $2, $3, $4) RETURNING id, fullname, email",
    [fullname, email, passwordHash, salt]
  );

  const user = created.rows[0];
  const accessToken = createAccessToken(user);
  const refreshToken = createRefreshToken(user);
  const refreshTokenHash = createSha256(refreshToken);

  await pool.query("UPDATE users SET refresh_token_hash = $2 WHERE id = $1", [
    user.id,
    refreshTokenHash
  ]);

  res
    .status(201)
    .json(
      new ApiResponse(201, "User registered", { user, accessToken, refreshToken })
    );
});

const login = asyncHandler(async (req, res) => {
  await ensureUsersTable();
  const email = (req.body.email || "").trim().toLowerCase();
  const password = req.body.password || "";

  if (!email || !password) {
    throw new ApiError(400, "email and password are required");
  }

  const found = await pool.query(
    "SELECT id, fullname, email, password_hash, salt FROM users WHERE email = $1",
    [email]
  );

  if (found.rowCount === 0) {
    throw new ApiError(401, "Invalid credentials");
  }

  const userRecord = found.rows[0];
  const incomingHash = hashPassword(password, userRecord.salt);

  if (incomingHash !== userRecord.password_hash) {
    throw new ApiError(401, "Invalid credentials");
  }

  const user = {
    id: userRecord.id,
    fullname: userRecord.fullname,
    email: userRecord.email
  };

  const accessToken = createAccessToken(user);
  const refreshToken = createRefreshToken(user);
  const refreshTokenHash = createSha256(refreshToken);

  await pool.query("UPDATE users SET refresh_token_hash = $2 WHERE id = $1", [
    user.id,
    refreshTokenHash
  ]);

  res
    .status(200)
    .json(
      new ApiResponse(200, "Login successful", { user, accessToken, refreshToken })
    );
});

const me = asyncHandler(async (req, res) => {
  await ensureUsersTable();
  const found = await pool.query(
    "SELECT id, fullname, email FROM users WHERE id = $1",
    [req.user.id]
  );

  if (found.rowCount === 0) {
    throw new ApiError(404, "User not found");
  }

  res.status(200).json(new ApiResponse(200, "Current user", found.rows[0]));
});

const refreshToken = asyncHandler(async (req, res) => {
  await ensureUsersTable();
  const token = req.body.refreshToken;

  if (!token) {
    throw new ApiError(400, "refreshToken is required");
  }

  let decoded;
  try {
    decoded = jwt.verify(token, refreshTokenSecret);
  } catch (error) {
    throw new ApiError(401, "Invalid or expired refresh token");
  }

  const found = await pool.query(
    "SELECT id, fullname, email, refresh_token_hash FROM users WHERE id = $1",
    [decoded.id]
  );

  if (found.rowCount === 0) {
    throw new ApiError(401, "Invalid refresh token");
  }

  const user = found.rows[0];
  const incomingHash = createSha256(token);

  if (!user.refresh_token_hash || incomingHash !== user.refresh_token_hash) {
    throw new ApiError(401, "Invalid refresh token");
  }

  const cleanUser = { id: user.id, fullname: user.fullname, email: user.email };
  const newAccessToken = createAccessToken(cleanUser);
  const newRefreshToken = createRefreshToken(cleanUser);
  const newRefreshHash = createSha256(newRefreshToken);

  await pool.query("UPDATE users SET refresh_token_hash = $2 WHERE id = $1", [
    user.id,
    newRefreshHash
  ]);

  res.status(200).json(
    new ApiResponse(200, "Tokens refreshed", {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken
    })
  );
});

const logout = asyncHandler(async (req, res) => {
  await ensureUsersTable();
  await pool.query("UPDATE users SET refresh_token_hash = NULL WHERE id = $1", [
    req.user.id
  ]);
  res.status(200).json(new ApiResponse(200, "Logged out"));
});

export { register, login, me, refreshToken, logout };
