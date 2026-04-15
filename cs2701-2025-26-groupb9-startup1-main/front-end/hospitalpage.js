const API_BASE = "http://localhost:8080";

document.addEventListener("DOMContentLoaded", () => {
  const totalPatients = document.getElementById("total-patients");
  const onTheWayCount = document.getElementById("on-the-way-count");
  const waitingNotesCount = document.getElementById("waiting-notes-count");
  const statusFilter = document.getElementById("status-filter");
  const tableBody = document.querySelector(".table tbody");
  const modal = document.getElementById("patient-modal");
  const modalTitle = document.getElementById("patient-modal-title");
  const modalMeta = document.getElementById("patient-meta");
  const notesList = document.getElementById("patient-notes-list");
  const noteForm = document.getElementById("patient-note-form");
  const noteInput = document.getElementById("patient-note-input");
  const closeModalButton = document.getElementById("close-patient-modal");

  let patients = [];
  let selectedPatient = null;

  function normalizeStatus(status) {
    const value = (status || "").trim().toUpperCase().replace(/\s+/g, "_");
    if (value === "ON_THE_WAY" || value === "PENDING") {
      return "ON_THE_WAY";
    }
    if (value === "WAITING_FOR_NOTES") {
      return "WAITING_FOR_NOTES";
    }
    if (value === "ARRIVED" || value === "ACCEPTED") {
      return "ARRIVED";
    }
    return value || "ON_THE_WAY";
  }

  function displayStatus(status) {
    switch (normalizeStatus(status)) {
      case "WAITING_FOR_NOTES":
        return "Waiting for notes";
      case "ARRIVED":
        return "Arrived";
      default:
        return "On the way";
    }
  }

  function statusClass(status) {
    switch (normalizeStatus(status)) {
      case "WAITING_FOR_NOTES":
        return "waiting";
      case "ARRIVED":
        return "arrived";
      default:
        return "onway";
    }
  }

  function formatEta(etaMinutes, status) {
    const normalizedStatus = normalizeStatus(status);
    if (normalizedStatus === "WAITING_FOR_NOTES" || normalizedStatus === "ARRIVED") {
      return "--";
    }
    if (etaMinutes == null || Number.isNaN(Number(etaMinutes))) {
      return "--";
    }
    return `${etaMinutes} Minutes`;
  }

  function formatDateTime(value) {
    if (!value) {
      return "Date not available";
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }
    return date.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function isWaitingForNotes(patient) {
    return normalizeStatus(patient.status) === "WAITING_FOR_NOTES";
  }

  function updateOverview(allPatients) {
    const total = allPatients.length;
    const onTheWay = allPatients.filter((patient) => normalizeStatus(patient.status) === "ON_THE_WAY").length;
    const waiting = allPatients.filter(isWaitingForNotes).length;

    totalPatients.textContent = String(total);
    onTheWayCount.textContent = String(onTheWay);
    waitingNotesCount.textContent = String(waiting);
  }

  function getFilteredPatients() {
    const selectedStatus = statusFilter.value;
    if (selectedStatus === "ALL") {
      return patients;
    }
    return patients.filter((patient) => normalizeStatus(patient.status) === selectedStatus);
  }

  function renderTable() {
    const filteredPatients = getFilteredPatients();
    if (filteredPatients.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="4" class="empty-row">No patients match the selected filter.</td></tr>`;
      return;
    }

    tableBody.innerHTML = filteredPatients.map((patient) => {
      const actionLabel = isWaitingForNotes(patient) ? "Add Notes" : "View Details";
      return `
        <tr>
          <td>${patient.patient?.name || "Unknown patient"}</td>
          <td><span class="status ${statusClass(patient.status)}">${displayStatus(patient.status)}</span></td>
          <td class="eta-cell">${formatEta(patient.etaMinutes, patient.status)}</td>
          <td><button class="btn-primary view-btn" data-patient-id="${patient.id}">${actionLabel}</button></td>
        </tr>
      `;
    }).join("");

    tableBody.querySelectorAll("[data-patient-id]").forEach((button) => {
      button.addEventListener("click", () => {
        const patientId = Number(button.dataset.patientId);
        const patient = patients.find((entry) => entry.id === patientId);
        if (patient) {
          openPatientModal(patient);
        }
      });
    });
  }

  async function loadPatients() {
    try {
      const response = await fetch(`${API_BASE}/incoming-patients`);
      if (!response.ok) {
        throw new Error(`Unable to load patients (${response.status})`);
      }

      patients = await response.json();
      updateOverview(patients);
      renderTable();
    } catch (error) {
      console.error(error);
      tableBody.innerHTML = `<tr><td colspan="4" class="empty-row">Unable to load incoming patients.</td></tr>`;
    }
  }

  async function loadNotes(incomingPatientId) {
    const response = await fetch(`${API_BASE}/treatment-notes/incoming-patient/${incomingPatientId}`);
    if (!response.ok) {
      throw new Error(`Unable to load notes (${response.status})`);
    }
    return response.json();
  }

  function renderNotes(notes) {
    if (!Array.isArray(notes) || notes.length === 0) {
      notesList.innerHTML = `<p class="note-empty">No notes yet.</p>`;
      return;
    }

    notesList.innerHTML = notes.map((note) => `
      <article class="note-card">
        <p>${note.noteText || "Empty note"}</p>
        <span class="note-time">${formatDateTime(note.createdAt)}</span>
      </article>
    `).join("");
  }

  async function openPatientModal(patient) {
    selectedPatient = patient;
    modalTitle.textContent = patient.patient?.name || "Patient Details";
    modalMeta.textContent = `Status: ${displayStatus(patient.status)} • ETA: ${formatEta(patient.etaMinutes, patient.status)} • Created: ${formatDateTime(patient.createdAt)}`;
    noteInput.value = "";
    modal.classList.remove("hide");
    modal.setAttribute("aria-hidden", "false");

    try {
      const notes = await loadNotes(patient.id);
      renderNotes(notes);
    } catch (error) {
      console.error(error);
      notesList.innerHTML = `<p class="note-empty">Unable to load notes.</p>`;
    }
  }

  function closeModal() {
    modal.classList.add("hide");
    modal.setAttribute("aria-hidden", "true");
    selectedPatient = null;
    noteInput.value = "";
  }

  async function saveNote(event) {
    event.preventDefault();
    if (!selectedPatient) {
      return;
    }

    const noteText = noteInput.value.trim();
    if (!noteText) {
      return;
    }

    try {
      const noteResponse = await fetch(`${API_BASE}/treatment-notes/incoming-patient/${selectedPatient.id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ noteText }),
      });

      if (!noteResponse.ok) {
        throw new Error(`Unable to save note (${noteResponse.status})`);
      }

      if (isWaitingForNotes(selectedPatient)) {
        const updateResponse = await fetch(`${API_BASE}/incoming-patients/${selectedPatient.id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: "ARRIVED",
            etaMinutes: selectedPatient.etaMinutes,
          }),
        });

        if (!updateResponse.ok) {
          throw new Error(`Unable to update patient status (${updateResponse.status})`);
        }

        const updatedPatient = await updateResponse.json();
        patients = patients.map((patient) => patient.id === updatedPatient.id ? updatedPatient : patient);
        selectedPatient = updatedPatient;
      }

      const notes = await loadNotes(selectedPatient.id);
      renderNotes(notes);
      updateOverview(patients);
      renderTable();
      noteInput.value = "";
    } catch (error) {
      console.error(error);
      alert("Unable to save the note right now.");
    }
  }

  statusFilter.addEventListener("change", renderTable);
  closeModalButton.addEventListener("click", closeModal);
  noteForm.addEventListener("submit", saveNote);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      closeModal();
    }
  });

  loadPatients();
});
