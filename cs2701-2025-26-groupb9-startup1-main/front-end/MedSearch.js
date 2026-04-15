const API_BASE = "http://localhost:8080";

const medicineInput = document.getElementById("medicine-input");
const cityInput = document.getElementById("city-input");
const searchButton = document.getElementById("search-button");
const searchMessage = document.getElementById("search-message");
const searchResults = document.getElementById("search-results");
const requestModal = document.getElementById("request-modal");
const selectedMedicationLabel = document.getElementById("selected-medication");
const requestForm = document.getElementById("request-form");
const requesterNameInput = document.getElementById("requester-name");
const requesterPhoneInput = document.getElementById("requester-phone");
const requesterEmailInput = document.getElementById("requester-email");
const requestNotesInput = document.getElementById("request-notes");
const closeRequestModalButton = document.getElementById("close-request-modal");
const cancelRequestButton = document.getElementById("cancel-request");

let selectedInventory = null;

function setMessage(message) {
  searchMessage.textContent = message;
}

function formatPharmacyLine(item) {
  const parts = [item.pharmacy?.addressLine, item.pharmacy?.city, item.pharmacy?.postcode].filter(Boolean);
  return parts.join(", ");
}

function formatStock(item) {
  const quantity = item.quantityInStock ?? 0;
  const status = item.availabilityStatus || "UNKNOWN";
  return `${quantity} in stock • ${status.replaceAll("_", " ")}`;
}

function renderResults(results) {
  if (!Array.isArray(results) || results.length === 0) {
    searchResults.innerHTML = "";
    setMessage("No medications matched your search.");
    return;
  }

  searchResults.innerHTML = results.map((item) => {
    const medicine = item.medication || {};
    const pharmacy = item.pharmacy || {};
    return `
      <article class="result-card">
        <h2>${medicine.medicineName || "Medication"}</h2>
        <p><strong>Pharmacy:</strong> ${pharmacy.pharmacyName || "Unknown pharmacy"}</p>
        <p><strong>Location:</strong> ${formatPharmacyLine(item) || "No address available"}</p>
        <p><strong>Phone:</strong> ${pharmacy.phone || "No phone available"}</p>
        <div class="pill-row">
          <span class="pill">${medicine.category || "General"}</span>
          <span class="pill">${medicine.dosageForm || "Form not set"}</span>
          <span class="pill">${medicine.strength || "Strength not set"}</span>
        </div>
        <p><strong>Availability:</strong> ${formatStock(item)}</p>
        <div class="card-actions">
          <button class="request-btn" type="button" data-inventory-id="${item.inventoryId}">Request Medication</button>
        </div>
      </article>
    `;
  }).join("");

  searchResults.querySelectorAll("[data-inventory-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const inventoryId = Number(button.dataset.inventoryId);
      selectedInventory = results.find((item) => item.inventoryId === inventoryId) || null;
      openRequestModal();
    });
  });

  setMessage(`Found ${results.length} result${results.length === 1 ? "" : "s"}.`);
}

async function runSearch() {
  const medicine = medicineInput.value.trim();
  const city = cityInput.value.trim();

  if (!medicine) {
    setMessage("Enter a medicine name before searching.");
    searchResults.innerHTML = "";
    return;
  }

  const params = new URLSearchParams({ medicine });
  if (city) {
    params.set("city", city);
  }

  setMessage("Searching...");

  try {
    const response = await fetch(`${API_BASE}/api/search?${params.toString()}`);
    if (!response.ok) {
      throw new Error(`Search failed with status ${response.status}`);
    }

    const data = await response.json();
    renderResults(data);
  } catch (error) {
    console.error(error);
    searchResults.innerHTML = "";
    setMessage("Unable to reach the medication search service.");
  }
}

function openRequestModal() {
  if (!selectedInventory) {
    return;
  }

  const medicineName = selectedInventory.medication?.medicineName || "medication";
  const pharmacyName = selectedInventory.pharmacy?.pharmacyName || "selected pharmacy";
  selectedMedicationLabel.textContent = `Requesting ${medicineName} from ${pharmacyName}`;
  requestModal.classList.remove("hidden");
  requestModal.setAttribute("aria-hidden", "false");
}

function closeRequestModal() {
  requestModal.classList.add("hidden");
  requestModal.setAttribute("aria-hidden", "true");
  requestForm.reset();
  selectedInventory = null;
}

async function submitRequest(event) {
  event.preventDefault();

  if (!selectedInventory) {
    return;
  }

  const payload = {
    requesterName: requesterNameInput.value.trim(),
    requesterPhone: requesterPhoneInput.value.trim(),
    requesterEmail: requesterEmailInput.value.trim(),
    pharmacyId: selectedInventory.pharmacy?.pharmacyId,
    medicationId: selectedInventory.medication?.medicationId,
    notes: requestNotesInput.value.trim(),
  };

  if (!payload.requesterName || !payload.pharmacyId || !payload.medicationId) {
    setMessage("Requester name and medication details are required.");
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/api/requests`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || `Request failed with status ${response.status}`);
    }

    closeRequestModal();
    setMessage("Medication request sent successfully.");
  } catch (error) {
    console.error(error);
    setMessage("Unable to send the medication request.");
  }
}

searchButton?.addEventListener("click", runSearch);
medicineInput?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    runSearch();
  }
});
cityInput?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    runSearch();
  }
});
requestForm?.addEventListener("submit", submitRequest);
closeRequestModalButton?.addEventListener("click", closeRequestModal);
cancelRequestButton?.addEventListener("click", closeRequestModal);
requestModal?.addEventListener("click", (event) => {
  if (event.target === requestModal) {
    closeRequestModal();
  }
});
