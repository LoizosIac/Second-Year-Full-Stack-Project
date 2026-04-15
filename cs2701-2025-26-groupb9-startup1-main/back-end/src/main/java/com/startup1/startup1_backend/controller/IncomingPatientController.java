package com.startup1.startup1_backend.controller;

import com.startup1.startup1_backend.entity.IncomingPatient;
import com.startup1.startup1_backend.repository.IncomingPatientRepository;
import com.startup1.startup1_backend.repository.TreatmentNoteRepository;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@RestController
@RequestMapping("/incoming-patients")
@CrossOrigin(origins = "*")
public class IncomingPatientController {

    private final IncomingPatientRepository incomingPatientRepository;
    private final TreatmentNoteRepository treatmentNoteRepository;

    public IncomingPatientController(IncomingPatientRepository incomingPatientRepository,
                                     TreatmentNoteRepository treatmentNoteRepository) {
        this.incomingPatientRepository = incomingPatientRepository;
        this.treatmentNoteRepository = treatmentNoteRepository;
    }

    @GetMapping
    public List<IncomingPatient> getIncomingPatients(@RequestParam(required = false) String status) {
        List<IncomingPatient> patients;
        if (status == null || status.equalsIgnoreCase("ALL")) {
            patients = incomingPatientRepository.findAll();
        } else {
            patients = incomingPatientRepository.findByStatus(status);
        }
        return patients.stream()
                .filter(this::isEligiblePatient)
                .toList();
    }

    @GetMapping("/{id}")
    public IncomingPatient getIncomingPatient(@PathVariable Long id) {
        IncomingPatient patient = incomingPatientRepository.findById(id).orElse(null);
        if (!isEligiblePatient(patient)) {
            return null;
        }
        return patient;
    }

    @PostMapping
    public IncomingPatient createIncomingPatient(@RequestBody IncomingPatient incomingPatient) {
        if (!isEligiblePatient(incomingPatient)) {
            return null;
        }
        return incomingPatientRepository.save(incomingPatient);
    }

    @PutMapping("/{id}")
    public IncomingPatient updateIncomingPatient(@PathVariable Long id, @RequestBody IncomingPatient updated) {
        IncomingPatient existing = incomingPatientRepository.findById(id).orElse(null);
        if (existing == null) return null;

        existing.setStatus(updated.getStatus());
        existing.setEtaMinutes(updated.getEtaMinutes());

        return incomingPatientRepository.save(existing);
    }

    @Transactional
    @DeleteMapping("/{id}")
    public void deleteIncomingPatient(@PathVariable Long id) {
        // delete notes first to avoid FK constraint issues
        treatmentNoteRepository.deleteByIncomingPatient_Id(id);
        incomingPatientRepository.deleteById(id);
    }

    private boolean isEligiblePatient(IncomingPatient incomingPatient) {
        if (incomingPatient == null || incomingPatient.getPatient() == null) {
            return false;
        }

        String role = incomingPatient.getPatient().getRole();
        if (role == null) {
            return false;
        }

        String normalizedRole = role.trim().toUpperCase(Locale.ROOT);
        return !normalizedRole.equals("DRIVER")
                && !normalizedRole.equals("HOSPITAL")
                && !normalizedRole.equals("PHARMACY");
    }
}
