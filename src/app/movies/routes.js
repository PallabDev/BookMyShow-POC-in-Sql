import express from "express";
import { bookSeat, createTable, listSeats } from "./controller.js";
import { requireAuth } from "../auth/middleware.js";

const router = express.Router();

router.post("/createtable", requireAuth, createTable);
router.get("/seats", requireAuth, listSeats);
router.post("/book/:id", requireAuth, bookSeat);

export default router;
