"""Focused tests of original lube.ai using synthetic configuration/stubs."""
import sys
import types
import unittest
from unittest.mock import patch
from lube import ai


class PolicyTests(unittest.TestCase):
    def setUp(self):
        self.policy = {
            "features": {"structure": True, "shorten": True, "fill": False, "pagePlanning": True},
            "plaatsen": {"kopij": ["lokaal"], "gepubliceerd": ["extern", "lokaal"],
                         "bureaukopij": ["lokaal"]},
            "serverTerugval": False,
        }
        config = types.ModuleType("lube.beleid")
        config.load_ai_policy = lambda: self.policy
        self.modules = patch.dict(sys.modules, {"lube.beleid": config})
        self.modules.start()
        self.addCleanup(self.modules.stop)

    def test_confidential_input_requires_local_executor(self):
        self.assertEqual(ai.plaatsen_voor(self.policy, "structure", "kopij"), ["lokaal"])
        with ai.taak("structure", "kopij"):
            self.assertTrue(ai.mag("lokaal"))
            with self.assertRaises(ai.Geweigerd):
                ai.toestemming("extern")

    def test_only_external_shortening_denied_for_unpublished_copy(self):
        with self.assertRaises(ai.Geweigerd):
            with ai.taak("shorten", "kopij"):
                self.fail("Forbidden task admitted")

    def test_published_input_can_use_permitted_external_executor(self):
        with ai.taak("shorten", "gepubliceerd"):
            self.assertIsNotNone(ai.toestemming("extern"))
            self.assertFalse(ai.server_terugval())

    def test_disabled_feature_and_no_model_task(self):
        self.assertEqual(ai.plaatsen_voor(self.policy, "fill", "gepubliceerd"), [])
        self.assertEqual(ai.plaatsen_voor(self.policy, "pagePlanning", "kopij"), ["lokaal"])

    def test_task_without_model_never_authorizes_an_executor(self):
        for allowed in ([], ["lokaal"], ["extern", "lokaal"]):
            self.policy["plaatsen"]["kopij"] = allowed
            with ai.taak("pagePlanning", "kopij") as t:
                self.assertIsNone(t.reden)
                for place in ai.PLAATSEN:
                    with self.assertRaises(ai.Geweigerd):
                        ai.toestemming(place)

    def test_unknown_content_type_raises(self):
        with self.assertRaises(ValueError):
            with ai.taak("structure", "other"):
                pass

    def test_customer_environment_not_currently_implemented(self):
        self.policy["plaatsen"]["kopij"] = ["klantomgeving"]
        self.assertEqual(ai.plaatsen_voor(self.policy, "structure", "kopij"), [])

    def test_executor_cannot_bypass_context(self):
        with self.assertRaises(ai.Geweigerd):
            ai.toestemming("lokaal")
        with ai.taak("structure", "kopij"):
            self.assertIsNotNone(ai.toestemming("lokaal"))
        with self.assertRaises(ai.Geweigerd):
            ai.toestemming("lokaal")

    def test_no_model_fallback_never_grants_forbidden_location(self):
        with ai.taak("shorten", "kopij", weigeren=False) as t:
            self.assertEqual(t.plaatsen, [])
            self.assertTrue(t.reden)
            with self.assertRaises(ai.Geweigerd):
                ai.toestemming("extern")

    def test_mixed_classification_defaults_to_confidential(self):
        self.assertEqual(ai.soort_van(["a", "b"], {"a": {"gepubliceerd": True}}), "kopij")
        self.assertEqual(ai.soort_van(["a"], {"a": {"gepubliceerd": True}}), "gepubliceerd")

    def test_article_without_id_is_treated_as_confidential(self):
        published = {"a": {"gepubliceerd": True}}
        self.assertEqual(ai.soort_van(["a", None], published), "kopij")
        self.assertEqual(ai.soort_van(["", "a"], published), "kopij")
        self.assertEqual(ai.soort_van([], published), "kopij")

    def test_processing_event_does_not_store_example_input(self):
        events = []
        log = types.ModuleType("lube.logboek")
        log.STORE = types.SimpleNamespace(ai_verwerkt=lambda actor, data: events.append((actor, data)))
        fake_content = "fictional confidential sample"
        with patch.dict(sys.modules, {"lube.logboek": log}):
            with ai.taak("structure", "kopij", stukken=["synthetic-01"], door="test-user") as t:
                ai.vastleggen(t, "lokaal", "test-double", fake_content)
        self.assertEqual(len(events), 1)
        self.assertNotIn(fake_content, repr(events[0]))
        self.assertEqual(events[0][1]["vingerafdruk"], ai.vingerafdruk(fake_content))
