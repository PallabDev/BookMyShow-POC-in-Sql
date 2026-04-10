const messageEl = document.getElementById("message");
const form = document.getElementById("signupForm");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  messageEl.textContent = "";

  const fullname = document.getElementById("fullname").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try {
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ fullname, email, password })
    });

    const payload = await response.json();
    if (!response.ok || !payload.success) {
      messageEl.textContent =
        payload.error?.message || payload.message || "Registration failed";
      return;
    }

    const { accessToken, refreshToken, user } = payload.data;
    localStorage.setItem("accessToken", accessToken);
    localStorage.setItem("refreshToken", refreshToken);
    localStorage.setItem("user", JSON.stringify(user));
    window.location.href = "/movies";
  } catch (error) {
    messageEl.textContent = "Server error during registration";
  }
});
