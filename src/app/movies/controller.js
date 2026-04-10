import { pool } from "../core/db.js";
import { ApiError } from "../core/ApiError.js";
import { ApiResponse } from "../core/ApiResponse.js";
import { asyncHandler } from "../core/asyncHandler.js";

const tableName = "movie_seats";

const createTable = asyncHandler(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`
      CREATE TABLE IF NOT EXISTS ${tableName} (
        id SERIAL PRIMARY KEY,
        name TEXT DEFAULT '',
        taken INT NOT NULL DEFAULT 0
      )
    `);

    const countResult = await client.query(
      `SELECT COUNT(*)::INT AS total FROM ${tableName}`
    );
    const currentTotal = countResult.rows[0].total;

    let inserted = 0;
    if (currentTotal === 0) {
      await client.query(`
        INSERT INTO ${tableName} (name, taken)
        SELECT '', 0
        FROM generate_series(1, 20)
      `);
      inserted = 20;
    }

    await client.query("COMMIT");
    res
      .status(200)
      .json(new ApiResponse(200, "Movie table is ready", { inserted }));
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const listSeats = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT id, name, taken FROM ${tableName} ORDER BY id ASC`
  );
  res.status(200).json(new ApiResponse(200, "Seats fetched", result.rows));
});

const bookSeat = asyncHandler(async (req, res) => {
  const seatId = Number(req.params.id);
  if (!Number.isInteger(seatId) || seatId <= 0) {
    throw new ApiError(400, "Seat id must be a positive integer");
  }

  const userName = req.user.fullname;
  if (!userName) {
    throw new ApiError(400, "User name not available");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const lockedSeat = await client.query(
      `SELECT id, name, taken FROM ${tableName} WHERE id = $1 AND taken = 0 FOR UPDATE`,
      [seatId]
    );

    if (lockedSeat.rowCount === 0) {
      throw new ApiError(409, "Seat already taken");
    }

    const updated = await client.query(
      `UPDATE ${tableName} SET name = $2, taken = 1 WHERE id = $1 RETURNING id, name, taken`,
      [seatId, userName]
    );

    await client.query("COMMIT");
    res
      .status(200)
      .json(new ApiResponse(200, "Seat booked successfully", updated.rows[0]));
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

export { createTable, listSeats, bookSeat };
