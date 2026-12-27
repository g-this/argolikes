import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import diavgeia  # noqa: E402


class DiavgeiaTest(unittest.TestCase):
    def test_orgs(self):
        orgs = {"organizations": [
            {"uid": "6104", "label": "ΔΗΜΟΣ ΑΡΓΟΥΣ - ΜΥΚΗΝΩΝ", "status": "active"},
            {"uid": "6105", "label": "ΔΗΜΟΣ ΝΑΥΠΛΙΕΩΝ", "status": "active"},
            {"uid": "9", "label": "ΔΗΜΟΣ ΑΡΓΟΣΤΟΛΙΟΥ", "status": "active"},
            {"uid": "7", "label": "ΔΗΜΟΣ ΕΠΙΔΑΥΡΟΥ", "status": "inactive"}]}
        self.assertEqual(diavgeia.pick_orgs(orgs), {"argous-mykinon": "6104", "nafplieon": "6105"})

    def test_types(self):
        types = {"decisionTypes": [{"uid": "Δ.1", "label": "ΠΕΡΙΛΗΨΗ ΔΙΑΚΗΡΥΞΗΣ"},
                                   {"uid": "Δ.2.2", "label": "ΚΑΤΑΚΥΡΩΣΗ"}, {"uid": "Β.1.3", "label": "ΑΝΑΛΗΨΗ ΥΠΟΧΡΕΩΣΗΣ"},
                                   {"uid": "2.4.7.1", "label": "ΣΥΜΒΑΣΗ"}, {"uid": "Γ.3.4", "label": "ΑΝΑΘΕΣΗ ΕΡΓΟΥ"}]}
        self.assertEqual(sorted(diavgeia.pick_types(types)), ["2.4.7.1", "Γ.3.4", "Δ.1", "Δ.2.2"])

    def test_decisions(self):
        data = {"decisions": [
            {"ada": "ΨΑ1ΩΗ-ΧΧΧ", "subject": "Ανάθεση εργασιών ασφαλτόστρωσης", "issueDate": 1798326000000,
             "decisionTypeId": "Γ.3.4", "extraFieldValues": {"awardAmount": {"amount": 24800.5}}},
            {"ada": "ΑΛΛΟ", "subject": "Ανάληψη υποχρέωσης", "issueDate": 1798326000000, "decisionTypeId": "Β.1.3"}]}
        rows = diavgeia.parse_decisions(data, {"Γ.3.4"})
        self.assertEqual(rows, [{"ada": "ΨΑ1ΩΗ-ΧΧΧ", "subject": "Ανάθεση εργασιών ασφαλτόστρωσης", "day": "2026-12-27",
                                 "type": "Γ.3.4", "amount": 24800.5}])


if __name__ == "__main__":
    unittest.main()
