const DRIVER_FLAG = "driverNavEnabled";
const AUTH_PAGES = new Set(["signin.html", "signup.html", "forgotpassword.html", "signup2.html"]);
const PROTECTED_HREFS = new Set([
  "medsearch.html",
  "emergency_request.html",
  "request.html",
  "profilepage.html",
  "driver.html",
  "hospitalpage.html",
  "medrequest.html"
]);

function getStoredRole() {
  return (localStorage.getItem("userRole") || "").trim().toUpperCase();
}

function currentPageName() {
  const parts = window.location.pathname.split("/");
  return (parts[parts.length - 1] || "").toLowerCase();
}

function isLoggedIn() {
  const loggedIn = localStorage.getItem("isLoggedIn") === "true"
    || Boolean(localStorage.getItem("authToken"))
    || Boolean(localStorage.getItem("userId"));

  if (loggedIn && localStorage.getItem("isLoggedIn") !== "true") {
    localStorage.setItem("isLoggedIn", "true");
  }

  return loggedIn;
}

function shouldShowDriverNav() {
  if (!isLoggedIn()) {
    return false;
  }

  if (AUTH_PAGES.has(currentPageName())) {
    return false;
  }

  return getStoredRole() === "DRIVER";
}

function updateProtectedNavLinks() {
  const loggedIn = isLoggedIn();

  document.querySelectorAll("a[href]").forEach((link) => {
    const href = ((link.getAttribute("href") || "").split("?")[0]).toLowerCase();
    if (!PROTECTED_HREFS.has(href)) {
      return;
    }

    if (loggedIn) {
      link.classList.remove("is-disabled");
      link.removeAttribute("aria-disabled");
      link.removeAttribute("data-auth-guard");
      return;
    }

    link.classList.add("is-disabled");
    link.setAttribute("aria-disabled", "true");
    link.setAttribute("data-auth-guard", "true");
  });
}

function attachProtectedNavHandlers() {
  document.querySelectorAll('a[data-auth-guard="true"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      if (isLoggedIn()) {
        return;
      }

      event.preventDefault();
      window.location.href = "SignIn.html";
    });
  });
}

function addDriverLinkToNav(nav) {
  if (!nav) return;
  const existing = nav.querySelector('a[href="driver.html"]');
  if (existing) return;

  const homeLink = nav.querySelector('a[href="homepage.html"]');
  if (!homeLink) return;

  const driverLink = document.createElement("a");
  driverLink.href = "driver.html";
  driverLink.textContent = "Driver";

  // copy classes from home to keep styling consistent
  driverLink.className = homeLink.className || "";

  homeLink.insertAdjacentElement("afterend", driverLink);
}

function dashboardHrefForRole(role) {
  if (role === "HOSPITAL") {
    return "hospitalpage.html";
  }
  if (role === "PHARMACY") {
    return "MedRequest.html";
  }
  return "homepage.html";
}

function applyRestrictedDashboardHomeNav() {
  if (currentPageName() !== "homepage.html" || !isLoggedIn()) {
    return;
  }

  const role = getStoredRole();
  if (role !== "HOSPITAL" && role !== "PHARMACY") {
    return;
  }

  const homeLink = document.querySelector('a[href="homepage.html"]');
  const medSearchLink = document.querySelector('a[href="MedSearch.html"]');
  const emergencyLink = document.querySelector('a[href^="emergency_request.html"]');
  const profileLink = document.querySelector('a[href="profilepage.html"]');
  const loginLink = document.querySelector('[data-role="login"]');

  if (homeLink) {
    homeLink.textContent = "Dashboard";
    homeLink.href = dashboardHrefForRole(role);
  }

  [medSearchLink, emergencyLink, profileLink].forEach((link) => {
    if (!link) return;
    const listItem = link.closest("li");
    if (listItem) {
      listItem.style.display = "none";
    } else {
      link.style.display = "none";
    }
  });

  if (loginLink) {
    loginLink.textContent = "Log out";
    loginLink.href = "SignIn.html";
  }
}

function isDriverSession() {
  return isLoggedIn() && getStoredRole() === "DRIVER";
}

function applyDriverNavRestrictions() {
  if (!isDriverSession()) {
    return;
  }

  const restrictedLinks = [
    document.querySelector('a[href="MedSearch.html"]'),
    document.querySelector('a[href="request.html"]'),
    document.querySelector('a[href^="emergency_request.html"]'),
  ];

  restrictedLinks.forEach((link) => {
    if (!link) return;
    link.classList.add("is-disabled");
    link.setAttribute("aria-disabled", "true");
    link.setAttribute("data-driver-locked", "true");
  });
}

function ensureDriverNav() {
  if (!shouldShowDriverNav()) return;
  document.querySelectorAll(".nav, nav").forEach(addDriverLinkToNav);
}

function attachLogoutClear() {
  const logoutLinks = document.querySelectorAll(
    'a[href="SignIn.html"], a[href="login.html"], a[href="logout.html"]'
  );
  logoutLinks.forEach((link) => {
    link.addEventListener("click", () => {
      localStorage.removeItem(DRIVER_FLAG);
      localStorage.removeItem("isLoggedIn");
      localStorage.removeItem("authToken");
      localStorage.removeItem("userId");
      localStorage.removeItem("userRole");
      localStorage.removeItem("userName");
      localStorage.removeItem("userEmail");
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  updateProtectedNavLinks();
  applyRestrictedDashboardHomeNav();
  ensureDriverNav();
  applyDriverNavRestrictions();
  attachProtectedNavHandlers();
  attachLogoutClear();

  document.querySelectorAll('a[data-driver-locked="true"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
    });
  });
});
