const welcomeEl = document.getElementById("welcome");
const messageEl = document.getElementById("message");
const seatTableEl = document.getElementById("seatTable");
const selectedSeatEl = document.getElementById("selectedSeat");
const confirmBtn = document.getElementById("confirmBtn");
const logoutBtn = document.getElementById("logoutBtn");

let selectedSeatId = null;

const getAccessToken = () => localStorage.getItem("accessToken");
const getRefreshToken = () => localStorage.getItem("refreshToken");

const saveTokens = (accessToken, refreshToken) => {
  localStorage.setItem("accessToken", accessToken);
  localStorage.setItem("refreshToken", refreshToken);
};

const clearSession = () => {
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("user");
  window.location.href = "/login";
};

const refreshAccessToken = async () => {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    return false;
  }

  const response = await fetch("/api/auth/refreshtoken", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ refreshToken })
  });

  const payload = await response.json();
  if (!response.ok || !payload.success) {
    return false;
  }

  saveTokens(payload.data.accessToken, payload.data.refreshToken);
  return true;
};

const authFetch = async (url, options = {}) => {
  const headers = {
    ...(options.headers || {}),
    Authorization: `Bearer ${getAccessToken()}`
  };

  let response = await fetch(url, { ...options, headers });

  if (response.status === 401) {
    const refreshed = await refreshAccessToken();
    if (!refreshed) {
      clearSession();
      return response;
    }

    const retryHeaders = {
      ...(options.headers || {}),
      Authorization: `Bearer ${getAccessToken()}`
    };
    response = await fetch(url, { ...options, headers: retryHeaders });
  }

  return response;
};

const setMessage = (text, isError = false) => {
  messageEl.textContent = text;
  messageEl.className = isError
    ? "text-sm text-rose-400 mb-4"
    : "text-sm text-emerald-400 mb-4";
};

const renderSeats = (seats) => {
  seatTableEl.innerHTML = "";
  selectedSeatId = null;
  selectedSeatEl.textContent = "No seat selected";
  confirmBtn.disabled = true;

  let row = null;
  seats.forEach((seat, index) => {
    if (index % 5 === 0) {
      row = document.createElement("tr");
      seatTableEl.appendChild(row);
    }

    const cell = document.createElement("td");
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.seatId = String(seat.id);
    button.className =
      "w-28 h-24 rounded-2xl border text-sm font-semibold transition duration-200";

    if (seat.taken === 1) {
      button.className +=
        " bg-rose-500/20 border-rose-400 text-rose-200 cursor-not-allowed";
      button.disabled = true;
      button.innerHTML = `<div>Seat ${seat.id}</div><div class="text-xs mt-1 opacity-80">${seat.name || "Booked"}</div>`;
    } else {
      button.className +=
        " bg-emerald-500 border-emerald-300 text-slate-950 hover:bg-emerald-400";
      button.innerHTML = `<div>Seat ${seat.id}</div><div class="text-xs mt-1">Available</div>`;
      button.addEventListener("click", () => {
        selectedSeatId = seat.id;
        selectedSeatEl.textContent = `Selected seat: ${seat.id}`;
        confirmBtn.disabled = false;
        document
          .querySelectorAll("#seatTable button")
          .forEach((item) =>
            item.classList.remove("ring-4", "ring-cyan-300", "ring-offset-2", "ring-offset-slate-900")
          );
        button.classList.add("ring-4", "ring-cyan-300", "ring-offset-2", "ring-offset-slate-900");
      });
    }

    cell.appendChild(button);
    row.appendChild(cell);
  });
};

const loadProfile = async () => {
  const response = await authFetch("/api/auth/me");
  const payload = await response.json();

  if (!response.ok || !payload.success) {
    clearSession();
    return;
  }

  welcomeEl.textContent = `Logged in as ${payload.data.fullname} (${payload.data.email})`;
  localStorage.setItem("user", JSON.stringify(payload.data));
};

const loadSeats = async () => {
  const response = await authFetch("/api/movies/seats");
  const payload = await response.json();

  if (!response.ok || !payload.success) {
    setMessage(payload.error?.message || "Could not fetch seats", true);
    return;
  }

  renderSeats(payload.data);
  setMessage("Seats loaded");
};

const ensureTable = async () => {
  const response = await authFetch("/api/movies/createtable", {
    method: "POST"
  });
  const payload = await response.json();

  if (!response.ok || !payload.success) {
    setMessage(payload.error?.message || "Create table failed", true);
    return false;
  }

  return true;
};

confirmBtn.addEventListener("click", async () => {
  if (!selectedSeatId) {
    return;
  }

  const accept = window.confirm(`Confirm booking seat ${selectedSeatId}?`);
  if (!accept) {
    return;
  }

  const response = await authFetch(`/api/movies/book/${selectedSeatId}`, {
    method: "POST"
  });
  const payload = await response.json();

  if (!response.ok || !payload.success) {
    setMessage(payload.error?.message || "Booking failed", true);
    return;
  }

  setMessage(`Seat ${payload.data.id} booked by ${payload.data.name}`);
  await loadSeats();
});

logoutBtn.addEventListener("click", async () => {
  await authFetch("/api/auth/logout", { method: "POST" });
  clearSession();
});

const bootstrap = async () => {
  if (!getAccessToken() || !getRefreshToken()) {
    clearSession();
    return;
  }

  await loadProfile();
  const ready = await ensureTable();
  if (!ready) {
    return;
  }
  await loadSeats();
};

bootstrap();
