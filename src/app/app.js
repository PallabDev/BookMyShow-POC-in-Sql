import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import authRoutes from "./auth/routes.js";
import movieRoutes from "./movies/routes.js";
import { ApiError } from "./core/ApiError.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, "../../public");

const app = express();

app.use(
  cors({
    origin: true,
    credentials: true
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(publicDir));

app.get("/", (_, res) => {
  res.sendFile(path.join(publicDir, "login.html"));
});

app.get("/login", (_, res) => {
  res.sendFile(path.join(publicDir, "login.html"));
});

app.get("/signup", (_, res) => {
  res.sendFile(path.join(publicDir, "signup.html"));
});

app.get("/movies", (_, res) => {
  res.sendFile(path.join(publicDir, "movies.html"));
});

app.get("/health", (_, res) => {
  res.status(200).json({
    success: true,
    message: "Server is healthy"
  });
});



app.use("/api/auth", authRoutes);
app.use("/api/movies", movieRoutes);

app.use((req, res, next) => {
  next(new ApiError(404, "Route not found"));
});

app.use((error, _, res, next) => {
  const statusCode = error.statusCode || 500;
  const message = error.message || "Internal server error";
  res.status(statusCode).json({
    success: false,
    error: {
      statusCode,
      message,
      details: error.details || null
    }
  });
});

export { app };
