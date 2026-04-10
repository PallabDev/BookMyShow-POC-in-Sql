import express from "express";
import { login, logout, me, refreshToken, register } from "./controller.js";
import { requireAuth } from "./middleware.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/refreshtoken", refreshToken);
router.post("/refresh-token", refreshToken);
router.get("/me", requireAuth, me);
router.post("/logout", requireAuth, logout);

export default router;
