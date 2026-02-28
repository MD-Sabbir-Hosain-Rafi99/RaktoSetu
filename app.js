// --------- Utilities ----------
const $ = (id) => document.getElementById(id);
const LS = {
    get(key, fallback) {
        try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
        catch { return fallback; }
    },
    set(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
};

function uid() {
    return Math.random().toString(16).slice(2) + Date.now().toString(16);
}

function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => t.classList.add("hidden"), 2200);
}

function maskPhone(phone) {
    if (!phone) return "Hidden";
    const s = String(phone);
    if (s.length < 6) return "Hidden";
    return s.slice(0, 2) + "*****" + s.slice(-3);
}

// --------- Data Model (Front-end Demo) ----------
const DB_KEYS = {
    users: "rs_users",
    session: "rs_session",
    requests: "rs_requests",
    visits: "rs_visits"
};

// Seed donors/users if empty
function ensureInitialData() {
    const users = LS.get(DB_KEYS.users, []);
    if (users.length === 0) {
        LS.set(DB_KEYS.users, [
            { id: uid(), name: "Rahim", phone: "01711112222", pass: "123456", role: "user", canDonate: true, blood: "O+", district: "Dhaka", avail: "available" },
            { id: uid(), name: "Karim", phone: "01899990000", pass: "123456", role: "user", canDonate: true, blood: "A+", district: "Chattogram", avail: "available" },
            { id: uid(), name: "Mim", phone: "01933334444", pass: "123456", role: "user", canDonate: true, blood: "B-", district: "Sylhet", avail: "unavailable" },
            { id: uid(), name: "Admin", phone: "01000000000", pass: "123456", role: "admin", canDonate: false, blood: "", district: "Dhaka", avail: "available" }
        ]);
    }
    const requests = LS.get(DB_KEYS.requests, []);
    if (requests.length === 0) {
        LS.set(DB_KEYS.requests, []);
    }
}

// Visits count (demo)
function trackVisit() {
    const day = new Date().toISOString().slice(0, 10);
    const visits = LS.get(DB_KEYS.visits, {});
    visits[day] = (visits[day] || 0) + 1;
    LS.set(DB_KEYS.visits, visits);
}

// --------- Session ----------
function getSession() {
    return LS.get(DB_KEYS.session, { mode: "anonymous", userId: null });
}
function setSession(s) {
    LS.set(DB_KEYS.session, s);
    renderTopbar();
}
function currentUser() {
    const s = getSession();
    if (!s.userId) return null;
    const users = LS.get(DB_KEYS.users, []);
    return users.find(u => u.id === s.userId) || null;
}

// --------- Views ----------
const views = {
    home: $("viewHome"),
    search: $("viewSearch"),
    admin: $("viewAdmin")
};

function showView(name) {
    Object.entries(views).forEach(([k, el]) => {
        el.classList.toggle("hidden", k !== name);
    });
    if (name === "search") renderDonors();
    if (name === "admin") renderAdmin();
    window.scrollTo({ top: 0, behavior: "smooth" });
}

// --------- Rendering ----------
function renderTopbar() {
    const s = getSession();
    const u = currentUser();
    const pill = $("sessionPill");
    const logout = $("btnLogout");

    if (u) {
        pill.textContent = `${u.role.toUpperCase()} • ${u.name}`;
        logout.classList.remove("hidden");
        $("btnAuth").textContent = "Account";
    } else {
        pill.textContent = "Anonymous";
        logout.classList.add("hidden");
        $("btnAuth").textContent = "Register / Login";
    }
}

function donorCard(donor, canSeePhone) {
    const first = donor.name?.trim()?.[0]?.toUpperCase() || "D";
    const ok = donor.avail === "available";
    const phoneText = canSeePhone ? donor.phone : maskPhone(donor.phone);

    return `
    <div class="donor">
      <div class="donor-left">
        <div class="avatar">${first}</div>
        <div>
          <div class="donor-name">${donor.name}</div>
          <div class="donor-meta">${donor.district} • ${donor.canDonate ? "Donor" : "User"}</div>
          <div class="badges">
            <span class="badge">${donor.blood || "N/A"}</span>
            <span class="badge ${ok ? "ok" : "no"}">${ok ? "Available" : "Not Available"}</span>
          </div>
        </div>
      </div>

      <div class="donor-right">
        <div class="kv">Phone: <strong>${phoneText}</strong></div>
        ${canSeePhone
            ? `<button class="btn" data-call="${donor.phone}">Call / WhatsApp</button>`
            : `<button class="btn" data-need-auth="1">Unlock Phone (Register)</button>`
        }
      </div>
    </div>
  `;
}

function renderDonors() {
    const users = LS.get(DB_KEYS.users, []);
    const donors = users.filter(u => u.role !== "admin" && u.canDonate);

    const blood = $("filterBlood").value.trim();
    const district = $("filterDistrict").value.trim();
    const avail = $("filterAvail").value.trim();
    const nameq = $("filterName").value.trim().toLowerCase();

    let results = donors.slice();

    if (blood) results = results.filter(d => d.blood === blood);
    if (district) results = results.filter(d => d.district === district);
    if (avail) results = results.filter(d => d.avail === avail);
    if (nameq) results = results.filter(d => d.name.toLowerCase().includes(nameq));

    const u = currentUser();
    const canSeePhone = !!u; // Registered users can see phone (your requirement)

    $("resultMeta").textContent = `${results.length} results`;

    const html = results.map(d => donorCard(d, canSeePhone)).join("");
    $("donorList").innerHTML = html || `<div class="muted">No donors found. Try different filters.</div>`;

    // attach actions
    $("donorList").querySelectorAll("[data-need-auth]").forEach(btn => {
        btn.addEventListener("click", () => openModal("authModal"));
    });
    $("donorList").querySelectorAll("[data-call]").forEach(btn => {
        btn.addEventListener("click", () => {
            toast(`Demo: Calling ${btn.getAttribute("data-call")}`);
        });
    });
}

function renderAdmin() {
    const u = currentUser();
    // Admin view can be seen by anyone for demo, but show warning if not admin
    if (!u || u.role !== "admin") {
        toast("Admin view is demo. Login as Admin (phone: 01000000000, pass: 123456) for full control UI.");
    }

    const users = LS.get(DB_KEYS.users, []);
    const requests = LS.get(DB_KEYS.requests, []);

    $("statUsers").textContent = users.filter(x => x.role !== "admin").length;
    $("statDonors").textContent = users.filter(x => x.role !== "admin" && x.canDonate).length;
    $("statRequests").textContent = requests.length;
    $("statCompleted").textContent = requests.filter(r => r.status === "COMPLETED").length;

    // Users table
    const tbody = $("userTableBody");
    tbody.innerHTML = users
        .filter(x => x.role !== "admin")
        .map(x => `
      <tr>
        <td>${x.name}</td>
        <td>${x.canDonate ? "Donor/User" : "User"}</td>
        <td>${x.blood || "-"}</td>
        <td>${x.district || "-"}</td>
        <td>${x.avail || "-"}</td>
        <td class="right">
          <div class="action-row">
            <button class="btn ghost" data-toggle-avail="${x.id}">Toggle</button>
            <button class="btn danger" data-del-user="${x.id}">Delete</button>
          </div>
        </td>
      </tr>
    `).join("");

    tbody.querySelectorAll("[data-toggle-avail]").forEach(b => {
        b.addEventListener("click", () => {
            const id = b.getAttribute("data-toggle-avail");
            const all = LS.get(DB_KEYS.users, []);
            const idx = all.findIndex(a => a.id === id);
            if (idx >= 0) {
                all[idx].avail = all[idx].avail === "available" ? "unavailable" : "available";
                LS.set(DB_KEYS.users, all);
                renderAdmin();
                renderDonors();
            }
        });
    });

    tbody.querySelectorAll("[data-del-user]").forEach(b => {
        b.addEventListener("click", () => {
            const id = b.getAttribute("data-del-user");
            const all = LS.get(DB_KEYS.users, []);
            LS.set(DB_KEYS.users, all.filter(a => a.id !== id));
            toast("User deleted (demo).");
            renderAdmin();
            renderDonors();
        });
    });

    // Requests
    $("requestList").innerHTML = requests.map(r => {
        const statusClass = r.status === "COMPLETED" ? "done" : "pending";
        return `
      <div class="req">
        <div class="req-top">
          <div>
            <div class="req-title">${r.blood} needed in ${r.district}</div>
            <div class="req-sub">
              Hospital/Area: ${r.hospital || "-"} • Units: ${r.units} • Contact: ${r.contact}
            </div>
            <div class="req-sub">
              Matched Donor: <strong>${r.matchedDonorName || "Not selected"}</strong>
            </div>
          </div>
          <div class="req-status ${statusClass}">${r.status}</div>
        </div>

        <div class="action-row" style="margin-top:10px">
          <button class="btn" data-match="${r.id}">Select Donor</button>
          <button class="btn primary" data-complete="${r.id}">Mark Completed</button>
          <button class="btn danger" data-del-req="${r.id}">Delete</button>
        </div>
      </div>
    `;
    }).join("") || `<div class="muted">No requests yet. Create one from Search view.</div>`;

    $("requestList").querySelectorAll("[data-del-req]").forEach(b => {
        b.addEventListener("click", () => {
            const id = b.getAttribute("data-del-req");
            const all = LS.get(DB_KEYS.requests, []);
            LS.set(DB_KEYS.requests, all.filter(x => x.id !== id));
            toast("Request deleted (demo).");
            renderAdmin();
        });
    });

    $("requestList").querySelectorAll("[data-complete]").forEach(b => {
        b.addEventListener("click", () => {
            const id = b.getAttribute("data-complete");
            const all = LS.get(DB_KEYS.requests, []);
            const idx = all.findIndex(x => x.id === id);
            if (idx >= 0) {
                all[idx].status = "COMPLETED";
                LS.set(DB_KEYS.requests, all);
                toast("Marked as COMPLETED (demo tracking).");
                renderAdmin();
            }
        });
    });

    $("requestList").querySelectorAll("[data-match]").forEach(b => {
        b.addEventListener("click", () => {
            const id = b.getAttribute("data-match");
            const donors = LS.get(DB_KEYS.users, []).filter(u => u.role !== "admin" && u.canDonate);
            if (donors.length === 0) return toast("No donors available in demo data.");
            const pick = donors[Math.floor(Math.random() * donors.length)];
            const all = LS.get(DB_KEYS.requests, []);
            const idx = all.findIndex(x => x.id === id);
            if (idx >= 0) {
                all[idx].matchedDonorId = pick.id;
                all[idx].matchedDonorName = pick.name;
                all[idx].status = "MATCHED";
                LS.set(DB_KEYS.requests, all);
                toast(`Matched with donor: ${pick.name} (demo).`);
                renderAdmin();
            }
        });
    });
}

// --------- Modals ----------
function openModal(id) { $(id).classList.remove("hidden"); }
function closeModal(id) { $(id).classList.add("hidden"); }

// Close modal by backdrop or [data-close]
document.addEventListener("click", (e) => {
    const closeId = e.target.getAttribute?.("data-close");
    if (closeId) closeModal(closeId);
});

// --------- Auth Tabs ----------
document.querySelectorAll(".tab").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".tab").forEach(x => x.classList.remove("active"));
        btn.classList.add("active");
        const tab = btn.getAttribute("data-tab");
        $("tabRegister").classList.toggle("hidden", tab !== "register");
        $("tabLogin").classList.toggle("hidden", tab !== "login");
    });
});

// --------- Actions ----------
$("btnAuth").addEventListener("click", () => openModal("authModal"));
$("btnLogout").addEventListener("click", () => {
    setSession({ mode: "anonymous", userId: null });
    toast("Logged out.");
    renderDonors();
});

$("btnGoSearch").addEventListener("click", () => showView("search"));
$("btnHome").addEventListener("click", () => showView("home"));
$("btnSearch").addEventListener("click", () => showView("search"));
$("btnAdmin").addEventListener("click", () => showView("admin"));

$("btnEmergencyOpen").addEventListener("click", () => openModal("reqModal"));
$("btnEmergencyOpen2").addEventListener("click", () => openModal("reqModal"));

$("btnApplyFilters").addEventListener("click", renderDonors);
$("btnResetFilters").addEventListener("click", () => {
    $("filterBlood").value = "";
    $("filterDistrict").value = "";
    $("filterAvail").value = "";
    $("filterName").value = "";
    renderDonors();
});

// Register
$("btnRegister").addEventListener("click", () => {
    const name = $("regName").value.trim();
    const phone = $("regPhone").value.trim();
    const blood = $("regBlood").value.trim();
    const district = $("regDistrict").value.trim();
    const role = $("regRole").value.trim();
    const canDonate = $("regCanDonate").value === "yes";
    const avail = $("regAvail").value.trim();
    const pass = $("regPass").value.trim();

    if (!name || !phone || !pass) return toast("Name, Phone, Password required.");
    if (canDonate && (!blood || !district)) return toast("Donor registration needs Blood + District.");

    const users = LS.get(DB_KEYS.users, []);
    if (users.some(u => u.phone === phone)) return toast("This phone already exists. Try login.");

    const user = { id: uid(), name, phone, pass, role, canDonate, blood: canDonate ? blood : "", district, avail };
    users.push(user);
    LS.set(DB_KEYS.users, users);

    setSession({ mode: "registered", userId: user.id });
    closeModal("authModal");
    toast("Account created & logged in.");
    renderDonors();
});

// Login
$("btnLogin").addEventListener("click", () => {
    const phone = $("loginPhone").value.trim();
    const pass = $("loginPass").value.trim();
    const users = LS.get(DB_KEYS.users, []);
    const user = users.find(u => u.phone === phone && u.pass === pass);
    if (!user) return toast("Invalid phone/password.");
    setSession({ mode: "registered", userId: user.id });
    closeModal("authModal");
    toast("Logged in.");
    renderDonors();
});

// Create Request
$("btnCreateRequest").addEventListener("click", () => {
    const blood = $("reqBlood").value.trim();
    const district = $("reqDistrict").value.trim();
    const hospital = $("reqHospital").value.trim();
    const units = Number($("reqUnits").value || 1);
    const contact = $("reqContact").value.trim();
    const time = $("reqTime").value;
    const note = $("reqNote").value.trim();

    if (!blood || !district || !contact) return toast("Blood group, district, contact required.");

    const requests = LS.get(DB_KEYS.requests, []);
    requests.push({
        id: uid(),
        blood, district, hospital, units, contact, time, note,
        status: "PENDING",
        matchedDonorId: null,
        matchedDonorName: null,
        createdAt: Date.now()
    });
    LS.set(DB_KEYS.requests, requests);
    closeModal("reqModal");
    toast("Emergency request created (demo).");
    // Show admin for tracking demo
    showView("admin");
});

// Admin tools
$("btnSeedData").addEventListener("click", () => {
    ensureInitialData();
    toast("Seeded demo data.");
    renderDonors();
    renderAdmin();
});
$("btnClearData").addEventListener("click", () => {
    localStorage.removeItem(DB_KEYS.users);
    localStorage.removeItem(DB_KEYS.requests);
    localStorage.removeItem(DB_KEYS.session);
    localStorage.removeItem(DB_KEYS.visits);
    toast("All demo data cleared.");
    ensureInitialData();
    setSession({ mode: "anonymous", userId: null });
    renderDonors();
    renderAdmin();
});

// --------- Init ----------
trackVisit();
ensureInitialData();
renderTopbar();
showView("home");