"""Focused regression checks against original text sanitization."""
import unittest
from lube.tekstinhoud import schone_opmaak, schone_inhoud, MAX_VELD


class TextInputTests(unittest.TestCase):
    def test_supported_formatting_retained(self):
        self.assertEqual(schone_opmaak("Text <b>bold</b> <i>italic</i><br><u>underlined</u>"),
                         "Text <b>bold</b> <i>italic</i><br><u>underlined</u>")

    def test_active_markup_dropped(self):
        self.assertEqual(schone_opmaak('<img src=x onerror="alert(1)"><script>alert(1)</script><b>Safe</b>'), "<b>Safe</b>")
        self.assertEqual(schone_opmaak('<b onclick="alert(1)">text</b>'), "<b>text</b>")

    def test_void_element_does_not_swallow_following_text(self):
        self.assertEqual(schone_opmaak("Before <embed src=x> after"), "Before  after")
        self.assertEqual(schone_opmaak("Before <embed src=x/> <b>after</b>"), "Before  <b>after</b>")

    def test_entities_are_text(self):
        self.assertEqual(schone_opmaak("1 < 2 & 3 > 2"), "1 &lt; 2 &amp; 3 &gt; 2")
        self.assertEqual(schone_opmaak("&lt;img&gt;"), "&lt;img&gt;")

    def test_unknown_fields_discarded(self):
        result = schone_inhoud({"kop": "Example", "unknown": "omit",
                                "paras": [{"soort": "brood", "t": "Synthetic text", "unknown": "omit"}],
                                "rich": {"kop": "<b onclick='x()'>Example</b>"}})
        self.assertNotIn("unknown", result)
        self.assertNotIn("unknown", result["paras"][0])
        self.assertEqual(result["rich"]["kop"], "<b>Example</b>")

    def test_field_length_bound(self):
        self.assertEqual(len(schone_inhoud({"kop": "x" * (MAX_VELD + 1)})["kop"]), MAX_VELD)

    def test_malformed_input_has_safe_empty_result(self):
        self.assertEqual(schone_inhoud(None), {"kop": "", "chapeau": "", "auteur": "", "paras": []})
