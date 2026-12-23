import json, unittest
from pathlib import Path
import semantic_align as sa
HERE=Path(__file__).parent
class T(unittest.TestCase):
 def test_mounts(self):
  v=[s for s in sa.SEMANTIC_SOURCES if s["status"]=="verified"]
  self.assertEqual(len(v),8)
  self.assertTrue(all(s["registry_id"] in sa.REG_IDS for s in sa.SEMANTIC_SOURCES))
 def test_long_en_blocked(self):
  with self.assertRaises(ValueError): sa.make_card("long-en","x"*500)
 def test_edges22(self):
  e=sa.edges(); self.assertEqual(len(e),22)
  self.assertTrue(all(x["from_exists"] and x["to_exists"] for x in e))
 def test_card_and_search(self):
  c=sa.make_card("cn-tax","个人所得税法居民个人综合所得 "*30)
  self.assertEqual(c["registry_id"],"semantic-legal")
  self.assertIn(c["card_id"],sa.search([c],"个人所得税"))
  with self.assertRaises(ValueError): sa.make_card("cn-tax","短")
 def test_live_sample_cards(self):
  cards=json.loads((HERE/"sample-cards.json").read_text())
  self.assertEqual(len(cards),2)
  self.assertTrue(all(c["chars"]>1000 and len(c["sha256"])==64 for c in cards))
 def test_conflict_audit(self):
  ok=sa.audit_new_source({"id":"new-x","bawei_dims":["财"],"overlap_engine":"aladdin","division":"原文语义","same_indicator_as":"wb-ids","calibre_edge":"禁混算"})
  self.assertTrue(ok["admit"])
  bad=sa.audit_new_source({"id":"wb-ids","claims_bawei_verdict":True})
  self.assertFalse(bad["admit"]); self.assertGreaterEqual(len(bad["issues"]),3)
if __name__=="__main__": unittest.main()
