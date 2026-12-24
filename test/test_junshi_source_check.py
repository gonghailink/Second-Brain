import copy, hashlib, unittest
from datetime import datetime, timezone
import source_check as sc

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()

def entry(n=1, cls="official_stat", door="official_api", grp=None, **kw):
    e = {"source_id": f"S{n}", "source_class": cls, "door": door,
         "independence_group": grp or f"group-{n}",
         "locator_hash": H(f"loc-{n}"), "snapshot_hash": H(f"snap-{n}"),
         "snapshot_bytes": 4096, "original_language": "en",
         "scopes": ["national"],
         "published_at": "2026-12-24T08:00:00+08:00",
         "captured_at": "2026-12-24T10:00:00+08:00",
         "expires_at": "2027-01-24T10:00:00+08:00",
         "captured_by": "liudi-seat", "verified_by": "sentinel",
         "verified_at": "2026-12-24T11:00:00+08:00", "trust": 0.85}
    e.update(kw)
    return e

def base_entries():
    return [entry(1),
            entry(2, "market_data", "official_api"),
            entry(3, "news", "rss", trust=0.55)]

def make(entries=None):
    entries = base_entries() if entries is None else entries
    d = {"set_id": "junshi-blind-v2",
         "sources_id": "junshi-blind-v2-sources-1",
         "declared_at": "2026-12-24T19:00:00+08:00",
         "declared_by": "deeprhys-chair", "entries": entries,
         "declared_entries": len(entries),
         "declared_groups": len({e["independence_group"] for e in entries
                                 if isinstance(e, dict)}),
         "declared_primary": sum(
             1 for e in entries if isinstance(e, dict)
             and e.get("source_class") in sc.PRIMARY_CLASSES),
         "root_hash": sc.root_hash(entries),
         "true_number": "0/31", "price": None}
    d["manifest_hash"] = sc.canon_hash(d, "manifest_hash")
    return d

def fix(d):
    d["declared_entries"] = len(d["entries"])
    d["declared_groups"] = len({e["independence_group"]
                                for e in d["entries"]})
    d["declared_primary"] = sum(
        1 for e in d["entries"]
        if e.get("source_class") in sc.PRIMARY_CLASSES)
    d["root_hash"] = sc.root_hash(d["entries"])
    d["manifest_hash"] = sc.canon_hash(d, "manifest_hash")
    return d

class T(unittest.TestCase):
    def chk(self, d, **kw):
        return sc.check_sources(d, as_of=NOW, **kw)

    def test_valid_registry(self):
        r = self.chk(make())
        self.assertEqual(r["status"], "valid_sources")
        self.assertEqual((r["entries"], r["groups"], r["primary"]), (3, 3, 2))
        self.assertEqual(r["scope_groups"], {"national": 3})
        self.assertFalse(r["flips_true_number"])

    def test_vocab_pinned(self):
        self.assertTrue(sc.PRIMARY_CLASSES < sc.SOURCE_CLASSES)
        self.assertNotIn("bypass", sc.DOORS)
        self.assertEqual(sc.SCOPES,
                         {"personal", "company", "listed", "national"})

    def test_same_group_counts_once_triangulation_pending(self):
        es = base_entries()
        es[2]["independence_group"] = "group-1"
        r = self.chk(fix(make(es)))
        self.assertEqual(r["status"], "pending")
        self.assertIn("triangulation_short:national:2/3", r["pending"])

    def test_no_primary_pending(self):
        es = [entry(1, "news", "rss", trust=0.5),
              entry(2, "academic", "archive", trust=0.6),
              entry(3, "industry_report", "sitemap", trust=0.55)]
        r = self.chk(make(es))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_primary_source:national", r["pending"])

    def test_illegitimate_door_and_class_mismatch(self):
        es = base_entries(); es[0]["door"] = "bypass"
        self.assertIn("door_not_legitimate:S1",
                      self.chk(fix(make(es)))["errors"])
        es = base_entries(); es[0] = entry(1, "internal_brain", "rss")
        self.assertIn("class_door_mismatch:S1",
                      self.chk(fix(make(es)))["errors"])

    def test_duplicate_id_hash_locator(self):
        es = base_entries(); es[1]["source_id"] = "S1"
        self.assertIn("source_id_duplicate:S1",
                      self.chk(fix(make(es)))["errors"])
        es = base_entries(); es[1]["snapshot_hash"] = es[0]["snapshot_hash"]
        self.assertIn("snapshot_hash_duplicate:S2",
                      self.chk(fix(make(es)))["errors"])
        es = base_entries(); es[1]["locator_hash"] = es[0]["locator_hash"]
        self.assertIn("locator_hash_duplicate:S2",
                      self.chk(fix(make(es)))["errors"])

    def test_time_order_and_expiry(self):
        es = base_entries()
        es[0]["captured_at"] = "2026-12-24T07:00:00+08:00"
        self.assertIn("captured_before_published:S1",
                      self.chk(fix(make(es)))["errors"])
        es = base_entries(); es[0]["verified_by"] = "liudi-seat"
        self.assertIn("self_verified_source:S1",
                      self.chk(fix(make(es)))["errors"])
        es = base_entries()
        es[0]["expires_at"] = "2026-12-24T12:00:00+08:00"
        r = self.chk(fix(make(es)))
        self.assertEqual(r["status"], "pending")
        self.assertIn("source_expired:S1", r["pending"])

    def test_trust_bounds(self):
        for bad in (0, 1, 1.2, "high"):
            es = base_entries(); es[0]["trust"] = bad
            self.assertIn("trust_out_of_range:S1",
                          self.chk(fix(make(es)))["errors"])
        es = base_entries()
        es[2] = entry(3, "social_post", "rss", trust=0.9)
        self.assertIn("trust_overstated_secondary:S3",
                      self.chk(fix(make(es)))["errors"])

    def test_scope_and_language_bad(self):
        es = base_entries(); es[0]["scopes"] = ["global"]
        self.assertIn("scopes_bad:S1", self.chk(fix(make(es)))["errors"])
        es = base_entries(); es[0]["original_language"] = "English!"
        self.assertIn("original_language_bad:S1",
                      self.chk(fix(make(es)))["errors"])

    def test_declared_counts_and_hashes_drift(self):
        d = make(); d["declared_groups"] = 9
        d["manifest_hash"] = sc.canon_hash(d, "manifest_hash")
        self.assertIn("declared_groups_mismatch", self.chk(d)["errors"])
        d = make(); d["entries"][0]["trust"] = 0.5
        self.assertIn("manifest_hash_mismatch", self.chk(d)["errors"])

    def test_credential_and_synthetic_rejected(self):
        d = make(); d["entries"][0]["api_key"] = "x"
        r = self.chk(fix(d))
        self.assertTrue(any(e.startswith("credential_or_content_fields")
                            for e in r["errors"]))
        self.assertNotIn("x", " ".join(r["errors"]).split(":")[-1])
        d = make(); d["synthetic"] = True
        d["manifest_hash"] = sc.canon_hash(d, "manifest_hash")
        self.assertIn("synthetic_not_counted", self.chk(d)["errors"])

    def test_empty_and_price_and_true_number(self):
        r = self.chk(make([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_sources_recorded", r["pending"])
        d = make(); d["price"] = 10
        d["manifest_hash"] = sc.canon_hash(d, "manifest_hash")
        self.assertIn("price_not_null", self.chk(d)["errors"])
        d = make(); d["true_number"] = "1/31"
        d["manifest_hash"] = sc.canon_hash(d, "manifest_hash")
        self.assertIn("true_number_not_0_31", self.chk(d)["errors"])

    def test_stale_registry_pending(self):
        d = make()
        later = datetime(2027, 2, 1, tzinfo=timezone.utc)
        r = sc.check_sources(d, as_of=later)
        self.assertIn("stale_source_registry", r["pending"])

if __name__ == "__main__":
    unittest.main()
