import copy
import unittest

from pricing156 import SurvivalReviewOversight156


class TestPricing156(unittest.TestCase):
    def setUp(self):
        self.q = SurvivalReviewOversight156()
        self.p155 = self.q.p
        self.p154 = self.q.p154
        self.p153 = self.q.p153
        self.p152 = self.q.p152
        self.p151 = self.q.p151
        self.p150 = self.q.p150
        self.p149 = self.q.p149
        self.p148 = self.q.p148
        self.p147 = self.q.p147
        self.p146 = self.q.p146
        self.p145 = self.q.p145
        self.p144 = self.q.p144
        self.p143 = self.q.p143
        self.p142 = self.q.p142
        self.p141 = self.q.p141
        self.p140 = self.q.p140
        self.p139 = self.q.p139
        self.p138 = self.q.p138
        self.p137 = self.q.p137
        self.p136 = self.q.p136
        self.p135 = self.q.p135
        self.p134 = self.q.p134
        self.p133 = self.q.p133
        self.p132 = self.q.p132
        self.p131 = self.q.p131
        self.p130 = self.q.p130
        self.p129 = self.q.p129
        self.p128 = self.q.p128
        self.p127 = self.q.p127
        self.p126 = self.q.p126
        self.p125 = self.q.p125
        self.p124 = self.q.p124
        self.p123 = self.q.p123
        self.p122 = self.q.p122
        self.p121 = self.q.p121
        self.p120 = self.q.p120
        self.p119 = self.q.p119
        self.p118 = self.q.p118
        self.p117 = self.q.p117
        self.p116 = self.q.p116
        self.p115 = self.q.p115
        self.p114 = self.q.p114
        self.p113 = self.q.p113
        self.p112 = self.q.p112
        self.p111 = self.q.p111
        self.p110 = self.q.p110
        self.p109 = self.q.p109
        self.p108 = self.q.p108
        self.p107 = self.q.p107
        self.p106 = self.q.p106
        self.p105 = self.q.p105
        self.p104 = self.q.p104
        self.p103 = self.q.p103
        self.p102 = self.q.p102
        self.p101 = self.q.p101
        self.p100 = self.q.p100
        self.p99 = self.q.p99
        self.p98 = self.q.p98
        self.p97 = self.q.p97
        self.p96 = self.q.p96
        self.p95 = self.q.p95
        self.p94 = self.q.p94
        self.p93 = self.q.p93
        self.p92 = self.q.p92
        self.p91 = self.q.p91
        self.p90 = self.q.p90
        self.p89 = self.q.p89
        self.p88 = self.q.p88
        self.p87 = self.q.p87
        self.p86 = self.q.p86
        self.p85 = self.q.p85
        self.p84 = self.q.p84
        self.p83 = self.q.p83
        self.p82 = self.q.p82
        self.p81 = self.q.p81
        self.p80 = self.q.p80
        self.p79 = self.q.p79
        self.p78 = self.q.p78
        self.p77 = self.q.p77
        self.p76 = self.q.p76
        self.p75 = self.q.p75
        self.p74 = self.q.p74
        self.p73 = self.q.p73
        self.p72 = self.q.p72
        self.p71 = self.q.p71
        self.p70 = self.q.p70
        self.p69 = self.q.p69
        self.p68 = self.q.p68
        self.p67 = self.q.p67
        self.p66 = self.q.p66
        self.p65 = self.q.p65
        self.p64 = self.q.p64
        self.p63 = self.q.p63
        self.p62 = self.q.p62
        self.p61 = self.q.p61
        self.p60 = self.q.p60
        self.p59 = self.q.p59
        self.p58 = self.q.p58
        self.p57 = self.q.p57
        self.p56 = self.q.p56
        self.p55 = self.q.p55
        self.p54 = self.q.p54
        self.p53 = self.q.p53
        self.p52 = self.q.p52
        self.p51 = self.q.p51
        self.p50 = self.q.p50
        self.p49 = self.q.p49
        self.p48 = self.q.p48
        self.p47 = self.q.p47
        self.p46 = self.q.p46
        self.p45 = self.q.p45
        self.p44 = self.q.p44
        self.p43 = self.q.p43
        self.p42 = self.q.p42
        self.p41 = self.q.p41
        self.p40 = self.q.p40
        self.p39 = self.q.p39
        self.p38 = self.q.p38
        self.p37 = self.q.p37
        self.p36 = self.q.p36
        self.p35 = self.q.p35
        self.p34 = self.q.p34
        self.p33 = self.q.p33
        self.p32 = self.q.p32
        self.p31 = self.q.p31
        self.p = self.q.p30
        self.p29 = self.q.p29
        self.p28 = self.q.p28
        self.p27 = self.q.p27
        self.p26 = self.q.p26
        self.p25 = self.q.p25
        self.p24 = self.q.p24
        self.p23 = self.q.p23
        self.p22 = self.q.p22
        self.p21 = self.q.p21
        self.p20 = self.q.p20
        self.p19 = self.q.p19
        self.p18 = self.q.p18
        self.z, self.y, self.x, self.w = (self.q.z, self.q.y,
                                          self.q.x, self.q.w)
        self.o, self.v, self.a = self.q.o, self.q.v, self.q.a
        self.pack = self.q.ops.gov.close_and_archive(
            "2026-12", {"member": 11}, "2026-12-20")
        self.q.ops.gov.raise_alerts(self.pack)
        for p in ("alice", "bob", "carol", "dave", "erin", "frank",
                  "grace", "heidi", "ivan", "judy", "karl", "liam",
                  "mia", "noah", "olivia", "peter", "quinn", "ruth", "sara",
                  "tina", "uma", "vera", "walt", "xena", "yuri", "zack", "amy", "ben", "cora", "dana", "ella", "finn", "gwen", "hana", "iris", "jack", "kate", "leo", "nina", "omar", "pia", "rosa", "sven", "tara", "zola", "bree", "dario", "faye", "gino", "hugo", "ines", "jorge", "kira", "lena", "marco", "nadia", "otto", "paul", "theo", "yara", "zane", "abel", "boris", "celia", "dmitri", "elena", "felix", "greta", "henry", "ingrid", "julia", "kenji", "lars", "marta", "nils", "olga", "petra", "quincy", "rhea", "soren", "tomas", "ulric", "vince", "wade", "xander", "yolanda", "zelda", "aldo", "bella", "cato", "dante", "elias", "fiona", "gareth", "harriet", "ignacio", "jasper", "kevin", "leon", "mira", "nolan", "oliver", "paula", "quentin", "renata", "stefan", "tessa", "ulises", "victor", "wendy", "xenia", "yusuf", "zara", "adam", "bruno", "carla", "dora", "elin", "fabian", "gilda", "hector", "irene", "johan", "kasper", "leona", "maren", "selma", "tobias", "wren", "alma", "clara", "doris", "elsa", "flora", "gemma", "hilda", "ida", "juno", "kara", "lara", "mona", "nora", "opal", "perla", "ronan", "sana", "thea", "ursula"):
            self.q.ops.register_duty(p)

    def _bad_channel(self):
        self.q.c.sync_chase_sla("2026-12-20")
        nids = self.q.c.sync_chase_sla("2026-12-23")
        for nid in nids[:3]:
            for _ in range(3):
                self.q.c.fail_notice(nid)
        for nid in nids[3:5]:
            self.q.c.ack_notice(nid, "alice")
        return nids

    def _escalation_reviewed(self, overseen=True):
        self._bad_channel()
        p = self.a.propose_channel_switch("sms", "rh", "alice")
        self.a.approve_channel_switch(p["pid"], "bob")
        self.a.register_switch_execution(p["pid"], "carol", "rcpt")
        self.v.register_switch_retest(p["pid"], "dave", "ev")
        self.o.open_retest_tracking(p["pid"], "dave")
        self.w.escalate_retest_tracking(
            p["pid"], "2027-01-10", "erin",
            opened_on="2026-12-23", max_age_days=14)
        self.w.confirm_retest_escalation(p["pid"], "frank", "ev")
        self.x.oversee_retest_escalation(p["pid"], "grace", "ev")
        self.y.review_escalation_oversight(p["pid"], "heidi", "ev")
        self.z.oversee_escalation_review(p["pid"], "ivan", "ev")
        self.p18.review_escalation_oversight(p["pid"], "judy", "ev")
        self.p19.oversee_escalation_review(p["pid"], "karl", "ev")
        self.p20.review_escalation_oversight(p["pid"], "liam", "ev")
        self.p21.oversee_escalation_review(p["pid"], "mia", "ev")
        self.p22.review_escalation_oversight(p["pid"], "noah", "ev")
        self.p23.oversee_escalation_review(p["pid"], "olivia", "ev")
        self.p24.review_escalation_oversight(p["pid"], "peter", "ev")
        self.p25.oversee_escalation_review(p["pid"], "quinn", "ev")
        self.p26.review_escalation_oversight(p["pid"], "ruth", "ev")
        self.p27.oversee_escalation_review(p["pid"], "sara", "ev")
        if overseen:
            self.p28.review_escalation_oversight(p["pid"], "tina", "ev")
            self.p29.oversee_escalation_review(p["pid"], "uma", "ev")
            self.p.review_escalation_oversight(p["pid"], "vera", "ev")
            self.p31.oversee_escalation_review(p["pid"], "walt", "ev")
            self.p32.review_escalation_oversight(p["pid"], "xena", "ev")
            self.p33.oversee_escalation_review(p["pid"], "yuri", "ev")
            self.p34.review_escalation_oversight(p["pid"], "zack", "ev")
            self.p35.oversee_escalation_review(p["pid"], "amy", "ev")
            self.p36.review_escalation_oversight(p["pid"], "ben", "ev")
            self.p37.oversee_escalation_review(p["pid"], "cora", "ev")
            self.p38.review_escalation_oversight(p["pid"], "dana", "ev")
            self.p39.oversee_escalation_review(p["pid"], "ella", "ev")
            self.p40.review_escalation_oversight(p["pid"], "finn", "ev")
            self.p41.oversee_escalation_review(p["pid"], "gwen", "ev")
            self.p42.review_escalation_oversight(p["pid"], "hana", "ev")
            self.p43.oversee_escalation_review(p["pid"], "iris", "ev")
            self.p44.review_escalation_oversight(p["pid"], "jack", "ev")
            self.p45.oversee_escalation_review(p["pid"], "kate", "ev")
            self.p46.review_escalation_oversight(p["pid"], "leo", "ev")
            self.p47.oversee_escalation_review(p["pid"], "nina", "ev")
            self.p48.review_escalation_oversight(p["pid"], "omar", "ev")
            self.p49.oversee_escalation_review(p["pid"], "pia", "ev")
            self.p50.review_escalation_oversight(p["pid"], "rosa", "ev")
            self.p51.oversee_escalation_review(p["pid"], "sven", "ev")
            self.p52.review_escalation_oversight(p["pid"], "tara", "ev")
            self.p53.oversee_escalation_review(p["pid"], "zola", "ev")
            self.p54.review_escalation_oversight(p["pid"], "bree", "ev")
            self.p55.oversee_escalation_review(p["pid"], "dario", "ev")
            self.p56.review_escalation_oversight(p["pid"], "faye", "ev")
            self.p57.oversee_escalation_review(p["pid"], "gino", "ev")
            self.p58.review_escalation_oversight(p["pid"], "hugo", "ev")
            self.p59.oversee_escalation_review(p["pid"], "ines", "ev")
            self.p60.review_escalation_oversight(p["pid"], "jorge", "ev")
            self.p61.oversee_escalation_review(p["pid"], "kira", "ev")
            self.p62.review_escalation_oversight(p["pid"], "lena", "ev")
            self.p63.oversee_escalation_review(p["pid"], "marco", "ev")
            self.p64.review_escalation_oversight(p["pid"], "nadia", "ev")
            self.p65.oversee_escalation_review(p["pid"], "otto", "ev")
            self.p66.review_escalation_oversight(p["pid"], "paul", "ev")
            self.p67.oversee_escalation_review(p["pid"], "theo", "ev")
            self.p68.review_escalation_oversight(p["pid"], "yara", "ev")
            self.p69.oversee_escalation_review(p["pid"], "zane", "ev")
            self.p70.review_escalation_oversight(p["pid"], "abel", "ev")
            self.p71.oversee_escalation_review(p["pid"], "boris", "ev")
            self.p72.review_escalation_oversight(p["pid"], "celia", "ev")
            self.p73.oversee_escalation_review(p["pid"], "dmitri", "ev")
            self.p74.review_escalation_oversight(p["pid"], "elena", "ev")
            self.p75.oversee_escalation_review(p["pid"], "felix", "ev")
            self.p76.review_escalation_oversight(p["pid"], "greta", "ev")
            self.p77.oversee_escalation_review(p["pid"], "henry", "ev")
            self.p78.review_escalation_oversight(p["pid"], "ingrid", "ev")
            self.p79.oversee_escalation_review(p["pid"], "julia", "ev")
            self.p80.review_escalation_oversight(p["pid"], "kenji", "ev")
            self.p81.oversee_escalation_review(p["pid"], "lars", "ev")
            self.p82.review_escalation_oversight(p["pid"], "marta", "ev")
            self.p83.oversee_escalation_review(p["pid"], "nils", "ev")
            self.p84.review_escalation_oversight(p["pid"], "olga", "ev")
            self.p85.oversee_escalation_review(p["pid"], "petra", "ev")
            self.p86.review_escalation_oversight(p["pid"], "quincy", "ev")
            self.p87.oversee_escalation_review(p["pid"], "rhea", "ev")
            self.p88.review_escalation_oversight(p["pid"], "soren", "ev")
            self.p89.oversee_escalation_review(p["pid"], "tomas", "ev")
            self.p90.review_escalation_oversight(p["pid"], "ulric", "ev")
            self.p91.oversee_escalation_review(p["pid"], "vince", "ev")
            self.p92.review_escalation_oversight(p["pid"], "wade", "ev")
            self.p93.oversee_escalation_review(p["pid"], "xander", "ev")
            self.p94.review_escalation_oversight(p["pid"], "yolanda", "ev")
            self.p95.oversee_escalation_review(p["pid"], "zelda", "ev")
            self.p96.review_escalation_oversight(p["pid"], "aldo", "ev")
            self.p97.oversee_escalation_review(p["pid"], "bella", "ev")
            self.p98.review_escalation_oversight(p["pid"], "cato", "ev")
            self.p99.oversee_escalation_review(p["pid"], "dante", "ev")
            self.p100.review_escalation_oversight(p["pid"], "elias", "ev")
            self.p101.oversee_escalation_review(p["pid"], "fiona", "ev")
            self.p102.review_escalation_oversight(p["pid"], "gareth", "ev")
            self.p103.oversee_escalation_review(p["pid"], "harriet", "ev")
            self.p104.review_escalation_oversight(p["pid"], "ignacio", "ev")
            self.p105.oversee_escalation_review(p["pid"], "jasper", "ev")
            self.p106.review_escalation_oversight(p["pid"], "kevin", "ev")
            self.p107.oversee_escalation_review(p["pid"], "leon", "ev")
            self.p108.review_escalation_oversight(p["pid"], "mira", "ev")
            self.p109.oversee_escalation_review(p["pid"], "nolan", "ev")
            self.p110.review_escalation_oversight(p["pid"], "oliver", "ev")
            self.p111.oversee_escalation_review(p["pid"], "paula", "ev")
            self.p112.review_escalation_oversight(p["pid"], "quentin", "ev")
            self.p113.oversee_escalation_review(p["pid"], "renata", "ev")
            self.p114.review_escalation_oversight(p["pid"], "stefan", "ev")
            self.p115.oversee_escalation_review(p["pid"], "tessa", "ev")
            self.p116.review_escalation_oversight(p["pid"], "ulises", "ev")
            self.p117.oversee_escalation_review(p["pid"], "victor", "ev")
            self.p118.review_escalation_oversight(p["pid"], "wendy", "ev")
            self.p119.oversee_escalation_review(p["pid"], "xenia", "ev")
            self.p120.review_escalation_oversight(p["pid"], "yusuf", "ev")
            self.p121.oversee_escalation_review(p["pid"], "zara", "ev")
            self.p122.review_escalation_oversight(p["pid"], "adam", "ev")
            self.p123.oversee_escalation_review(p["pid"], "bruno", "ev")
            self.p124.review_escalation_oversight(p["pid"], "carla", "ev")
            self.p125.oversee_escalation_review(p["pid"], "dora", "ev")
            self.p126.review_escalation_oversight(p["pid"], "elin", "ev")
            self.p127.oversee_escalation_review(p["pid"], "fabian", "ev")
            self.p128.review_escalation_oversight(p["pid"], "gilda", "ev")
            self.p129.oversee_escalation_review(p["pid"], "hector", "ev")
            self.p130.review_escalation_oversight(p["pid"], "irene", "ev")
            self.p131.oversee_escalation_review(p["pid"], "johan", "ev")
            self.p132.review_escalation_oversight(p["pid"], "kasper", "ev")
            self.p133.oversee_escalation_review(p["pid"], "leona", "ev")
            self.p134.review_escalation_oversight(p["pid"], "maren", "ev")
            self.p135.oversee_escalation_review(p["pid"], "selma", "ev")
            self.p136.review_escalation_oversight(p["pid"], "tobias", "ev")
            self.p137.oversee_escalation_review(p["pid"], "wren", "ev")
            self.p138.review_escalation_oversight(p["pid"], "alma", "ev")
            self.p139.oversee_escalation_review(p["pid"], "clara", "ev")
            self.p140.review_escalation_oversight(p["pid"], "doris", "ev")
            self.p141.oversee_escalation_review(p["pid"], "elsa", "ev")
            self.p142.review_escalation_oversight(p["pid"], "flora", "ev")
            self.p143.oversee_escalation_review(p["pid"], "gemma", "ev")
            self.p144.review_escalation_oversight(p["pid"], "hilda", "ev")
            self.p145.oversee_escalation_review(p["pid"], "ida", "ev")
            self.p146.review_escalation_oversight(p["pid"], "juno", "ev")
            self.p147.oversee_escalation_review(p["pid"], "kara", "ev")
            self.p148.review_escalation_oversight(p["pid"], "lara", "ev")
            self.p149.oversee_escalation_review(p["pid"], "mona", "ev")
            self.p150.review_escalation_oversight(p["pid"], "nora", "ev")
            self.p151.oversee_escalation_review(p["pid"], "opal", "ev")
            self.p152.review_escalation_oversight(p["pid"], "perla", "ev")
            self.p153.oversee_escalation_review(p["pid"], "ronan", "ev")
            self.p154.review_escalation_oversight(p["pid"], "sana", "ev")
            self.p155.oversee_escalation_review(p["pid"], "thea", "ev")
        return p["pid"]

    def _completion_overseen(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        self.v.review_completion("2026-12", "dual_sign", "bob", "e2")
        self.o.oversee_completion("2026-12", "dual_sign", "carol", "e3")
        self.w.review_completion_oversight(
            "2026-12", "dual_sign", "dave", "e4")
        self.x.review_completion_closure(
            "2026-12", "dual_sign", "erin", "e5")
        self.y.oversee_completion_closure(
            "2026-12", "dual_sign", "frank", "e6")
        self.z.review_completion_oversight(
            "2026-12", "dual_sign", "grace", "e7")
        self.p18.oversee_completion_review(
            "2026-12", "dual_sign", "heidi", "e8")
        self.p19.review_completion_oversight(
            "2026-12", "dual_sign", "ivan", "e9")
        self.p20.oversee_completion_review(
            "2026-12", "dual_sign", "judy", "e10")
        self.p21.review_completion_oversight(
            "2026-12", "dual_sign", "karl", "e11")
        self.p22.oversee_completion_review(
            "2026-12", "dual_sign", "liam", "e12")
        self.p23.review_completion_oversight(
            "2026-12", "dual_sign", "mia", "e13")
        self.p24.oversee_completion_review(
            "2026-12", "dual_sign", "noah", "e14")
        self.p25.review_completion_oversight(
            "2026-12", "dual_sign", "olivia", "e15")
        self.p26.oversee_completion_review(
            "2026-12", "dual_sign", "peter", "e16")
        self.p27.review_completion_oversight(
            "2026-12", "dual_sign", "quinn", "e17")
        self.p28.oversee_completion_review(
            "2026-12", "dual_sign", "ruth", "e18")
        self.p29.review_completion_oversight(
            "2026-12", "dual_sign", "sara", "e19")
        self.p.oversee_completion_review(
            "2026-12", "dual_sign", "tina", "e20")
        self.p31.review_completion_oversight(
            "2026-12", "dual_sign", "uma", "e21")
        self.p32.oversee_completion_review(
            "2026-12", "dual_sign", "vera", "e22")
        self.p33.review_completion_oversight(
            "2026-12", "dual_sign", "walt", "e23")
        self.p34.oversee_completion_review(
            "2026-12", "dual_sign", "xena", "e24")
        self.p35.review_completion_oversight(
            "2026-12", "dual_sign", "yuri", "e25")
        self.p36.oversee_completion_review(
            "2026-12", "dual_sign", "ben", "e26")
        self.p37.review_completion_oversight(
            "2026-12", "dual_sign", "cora", "e27")
        self.p38.oversee_completion_review(
            "2026-12", "dual_sign", "dana", "e28")
        self.p39.review_completion_oversight(
            "2026-12", "dual_sign", "ella", "e29")
        self.p40.oversee_completion_review(
            "2026-12", "dual_sign", "finn", "e30")
        self.p41.review_completion_oversight(
            "2026-12", "dual_sign", "gwen", "e31")
        self.p42.oversee_completion_review(
            "2026-12", "dual_sign", "hana", "e32")
        self.p43.review_completion_oversight(
            "2026-12", "dual_sign", "iris", "e33")
        self.p44.oversee_completion_review(
            "2026-12", "dual_sign", "jack", "e34")
        self.p45.review_completion_oversight(
            "2026-12", "dual_sign", "kate", "e35")
        self.p46.oversee_completion_review(
            "2026-12", "dual_sign", "leo", "e36")
        self.p47.review_completion_oversight(
            "2026-12", "dual_sign", "nina", "e37")
        self.p48.oversee_completion_review(
            "2026-12", "dual_sign", "omar", "e38")
        self.p49.review_completion_oversight(
            "2026-12", "dual_sign", "pia", "e39")
        self.p50.oversee_completion_review(
            "2026-12", "dual_sign", "rosa", "e40")
        self.p51.review_completion_oversight(
            "2026-12", "dual_sign", "sven", "e41")
        self.p52.oversee_completion_review(
            "2026-12", "dual_sign", "tara", "e42")
        self.p53.review_completion_oversight(
            "2026-12", "dual_sign", "zola", "e43")
        self.p54.oversee_completion_review(
            "2026-12", "dual_sign", "bree", "e44")
        self.p55.review_completion_oversight(
            "2026-12", "dual_sign", "dario", "e45")
        self.p56.oversee_completion_review(
            "2026-12", "dual_sign", "faye", "e46")
        self.p57.review_completion_oversight(
            "2026-12", "dual_sign", "gino", "e47")
        self.p58.oversee_completion_review(
            "2026-12", "dual_sign", "hugo", "e48")
        self.p59.review_completion_oversight(
            "2026-12", "dual_sign", "ines", "e49")
        self.p60.oversee_completion_review(
            "2026-12", "dual_sign", "jorge", "e50")
        self.p61.review_completion_oversight(
            "2026-12", "dual_sign", "kira", "e51")
        self.p62.oversee_completion_review(
            "2026-12", "dual_sign", "lena", "e52")
        self.p63.review_completion_oversight(
            "2026-12", "dual_sign", "marco", "e53")
        self.p64.oversee_completion_review(
            "2026-12", "dual_sign", "nadia", "e54")
        self.p65.review_completion_oversight(
            "2026-12", "dual_sign", "otto", "e55")
        self.p66.oversee_completion_review(
            "2026-12", "dual_sign", "paul", "e56")
        self.p67.review_completion_oversight(
            "2026-12", "dual_sign", "theo", "e57")
        self.p68.oversee_completion_review(
            "2026-12", "dual_sign", "yara", "e58")
        self.p69.review_completion_oversight(
            "2026-12", "dual_sign", "zane", "e59")
        self.p70.oversee_completion_review(
            "2026-12", "dual_sign", "abel", "e60")
        self.p71.review_completion_oversight(
            "2026-12", "dual_sign", "boris", "e61")
        self.p72.oversee_completion_review(
            "2026-12", "dual_sign", "celia", "e62")
        self.p73.review_completion_oversight(
            "2026-12", "dual_sign", "dmitri", "e63")
        self.p74.oversee_completion_review(
            "2026-12", "dual_sign", "elena", "e64")
        self.p75.review_completion_oversight(
            "2026-12", "dual_sign", "felix", "e65")
        self.p76.oversee_completion_review(
            "2026-12", "dual_sign", "greta", "e66")
        self.p77.review_completion_oversight(
            "2026-12", "dual_sign", "henry", "e67")
        self.p78.oversee_completion_review(
            "2026-12", "dual_sign", "ingrid", "e68")
        self.p79.review_completion_oversight(
            "2026-12", "dual_sign", "julia", "e69")
        self.p80.oversee_completion_review(
            "2026-12", "dual_sign", "kenji", "e70")
        self.p81.review_completion_oversight(
            "2026-12", "dual_sign", "lars", "e71")
        self.p82.oversee_completion_review(
            "2026-12", "dual_sign", "marta", "e72")
        self.p83.review_completion_oversight(
            "2026-12", "dual_sign", "nils", "e73")
        self.p84.oversee_completion_review(
            "2026-12", "dual_sign", "olga", "e74")
        self.p85.review_completion_oversight(
            "2026-12", "dual_sign", "petra", "e75")
        self.p86.oversee_completion_review(
            "2026-12", "dual_sign", "quincy", "e76")
        self.p87.review_completion_oversight(
            "2026-12", "dual_sign", "rhea", "e77")
        self.p88.oversee_completion_review(
            "2026-12", "dual_sign", "soren", "e78")
        self.p89.review_completion_oversight(
            "2026-12", "dual_sign", "tomas", "e79")
        self.p90.oversee_completion_review(
            "2026-12", "dual_sign", "ulric", "e80")
        self.p91.review_completion_oversight(
            "2026-12", "dual_sign", "vince", "e81")
        self.p92.oversee_completion_review(
            "2026-12", "dual_sign", "wade", "e82")
        self.p93.review_completion_oversight(
            "2026-12", "dual_sign", "xander", "e83")
        self.p94.oversee_completion_review(
            "2026-12", "dual_sign", "yolanda", "e84")
        self.p95.review_completion_oversight(
            "2026-12", "dual_sign", "zelda", "e85")
        self.p96.oversee_completion_review(
            "2026-12", "dual_sign", "aldo", "e86")
        self.p97.review_completion_oversight(
            "2026-12", "dual_sign", "bella", "e87")
        self.p98.oversee_completion_review(
            "2026-12", "dual_sign", "cato", "e88")
        self.p99.review_completion_oversight(
            "2026-12", "dual_sign", "dante", "e89")
        self.p100.oversee_completion_review(
            "2026-12", "dual_sign", "elias", "e90")
        self.p101.review_completion_oversight(
            "2026-12", "dual_sign", "fiona", "e91")
        self.p102.oversee_completion_review(
            "2026-12", "dual_sign", "gareth", "e92")
        self.p103.review_completion_oversight(
            "2026-12", "dual_sign", "harriet", "e93")
        self.p104.oversee_completion_review(
            "2026-12", "dual_sign", "ignacio", "e94")
        self.p105.review_completion_oversight(
            "2026-12", "dual_sign", "jasper", "e95")
        self.p106.oversee_completion_review(
            "2026-12", "dual_sign", "kevin", "e96")
        self.p107.review_completion_oversight(
            "2026-12", "dual_sign", "leon", "e97")
        self.p108.oversee_completion_review(
            "2026-12", "dual_sign", "mira", "e98")
        self.p109.review_completion_oversight(
            "2026-12", "dual_sign", "nolan", "e99")
        self.p110.oversee_completion_review(
            "2026-12", "dual_sign", "oliver", "e100")
        self.p111.review_completion_oversight(
            "2026-12", "dual_sign", "paula", "e101")
        self.p112.oversee_completion_review(
            "2026-12", "dual_sign", "quentin", "e102")
        self.p113.review_completion_oversight(
            "2026-12", "dual_sign", "renata", "e103")
        self.p114.oversee_completion_review(
            "2026-12", "dual_sign", "stefan", "e104")
        self.p115.review_completion_oversight(
            "2026-12", "dual_sign", "tessa", "e105")
        self.p116.oversee_completion_review(
            "2026-12", "dual_sign", "ulises", "e106")
        self.p117.review_completion_oversight(
            "2026-12", "dual_sign", "victor", "e107")
        self.p118.oversee_completion_review(
            "2026-12", "dual_sign", "wendy", "e108")
        self.p119.review_completion_oversight(
            "2026-12", "dual_sign", "xenia", "e109")
        self.p120.oversee_completion_review(
            "2026-12", "dual_sign", "yusuf", "e110")
        self.p121.review_completion_oversight(
            "2026-12", "dual_sign", "zara", "e111")
        self.p122.oversee_completion_review(
            "2026-12", "dual_sign", "adam", "e112")
        self.p123.review_completion_oversight(
            "2026-12", "dual_sign", "bruno", "e113")
        self.p124.oversee_completion_review(
            "2026-12", "dual_sign", "carla", "e114")
        self.p125.review_completion_oversight(
            "2026-12", "dual_sign", "dora", "e115")
        self.p126.oversee_completion_review(
            "2026-12", "dual_sign", "elin", "e116")
        self.p127.review_completion_oversight(
            "2026-12", "dual_sign", "fabian", "e117")
        self.p128.oversee_completion_review(
            "2026-12", "dual_sign", "gilda", "e118")
        self.p129.review_completion_oversight(
            "2026-12", "dual_sign", "hector", "e119")
        self.p130.oversee_completion_review(
            "2026-12", "dual_sign", "irene", "e120")
        self.p131.review_completion_oversight(
            "2026-12", "dual_sign", "johan", "e121")
        self.p132.oversee_completion_review(
            "2026-12", "dual_sign", "kasper", "e122")
        self.p133.review_completion_oversight(
            "2026-12", "dual_sign", "leona", "e123")
        self.p134.oversee_completion_review(
            "2026-12", "dual_sign", "maren", "e124")
        self.p135.review_completion_oversight(
            "2026-12", "dual_sign", "selma", "e125")
        self.p136.oversee_completion_review(
            "2026-12", "dual_sign", "tobias", "e126")
        self.p137.review_completion_oversight(
            "2026-12", "dual_sign", "wren", "e127")
        self.p138.oversee_completion_review(
            "2026-12", "dual_sign", "alma", "e128")
        self.p139.review_completion_oversight(
            "2026-12", "dual_sign", "clara", "e129")
        self.p140.oversee_completion_review(
            "2026-12", "dual_sign", "doris", "e130")
        self.p141.review_completion_oversight(
            "2026-12", "dual_sign", "elsa", "e131")
        self.p142.oversee_completion_review(
            "2026-12", "dual_sign", "flora", "e132")
        self.p143.review_completion_oversight(
            "2026-12", "dual_sign", "gemma", "e133")
        self.p144.oversee_completion_review(
            "2026-12", "dual_sign", "hilda", "e134")
        self.p145.review_completion_oversight(
            "2026-12", "dual_sign", "ida", "e135")
        self.p146.oversee_completion_review(
            "2026-12", "dual_sign", "juno", "e136")
        self.p147.review_completion_oversight(
            "2026-12", "dual_sign", "kara", "e137")
        self.p148.oversee_completion_review(
            "2026-12", "dual_sign", "lara", "e138")
        self.p149.review_completion_oversight(
            "2026-12", "dual_sign", "mona", "e139")
        self.p150.oversee_completion_review(
            "2026-12", "dual_sign", "nora", "e140")
        self.p151.review_completion_oversight(
            "2026-12", "dual_sign", "opal", "e141")
        self.p152.oversee_completion_review(
            "2026-12", "dual_sign", "perla", "e142")
        self.p153.review_completion_oversight(
            "2026-12", "dual_sign", "ronan", "e143")
        self.p154.oversee_completion_review(
            "2026-12", "dual_sign", "sana", "e144")
        self.p155.review_completion_oversight(
            "2026-12", "dual_sign", "thea", "e145")

    def test_completion_oversight_hundredfortysixth_person(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        self.v.review_completion("2026-12", "dual_sign", "bob", "e2")
        self.o.oversee_completion("2026-12", "dual_sign", "carol", "e3")
        self.w.review_completion_oversight(
            "2026-12", "dual_sign", "dave", "e4")
        self.x.review_completion_closure(
            "2026-12", "dual_sign", "erin", "e5")
        self.y.oversee_completion_closure(
            "2026-12", "dual_sign", "frank", "e6")
        self.z.review_completion_oversight(
            "2026-12", "dual_sign", "grace", "e7")
        self.p18.oversee_completion_review(
            "2026-12", "dual_sign", "heidi", "e8")
        self.p19.review_completion_oversight(
            "2026-12", "dual_sign", "ivan", "e9")
        self.p20.oversee_completion_review(
            "2026-12", "dual_sign", "judy", "e10")
        self.p21.review_completion_oversight(
            "2026-12", "dual_sign", "karl", "e11")
        with self.assertRaises(ValueError):  # 未复核不可监督
            self.q.oversee_completion_review(
                "2026-12", "dual_sign", "ursula", "e146")
        self.p22.oversee_completion_review(
            "2026-12", "dual_sign", "liam", "e12")
        self.p23.review_completion_oversight(
            "2026-12", "dual_sign", "mia", "e13")
        self.p24.oversee_completion_review(
            "2026-12", "dual_sign", "noah", "e14")
        self.p25.review_completion_oversight(
            "2026-12", "dual_sign", "olivia", "e15")
        self.p26.oversee_completion_review(
            "2026-12", "dual_sign", "peter", "e16")
        self.p27.review_completion_oversight(
            "2026-12", "dual_sign", "quinn", "e17")
        self.p28.oversee_completion_review(
            "2026-12", "dual_sign", "ruth", "e18")
        self.p29.review_completion_oversight(
            "2026-12", "dual_sign", "sara", "e19")
        self.p.oversee_completion_review(
            "2026-12", "dual_sign", "tina", "e20")
        self.p31.review_completion_oversight(
            "2026-12", "dual_sign", "uma", "e21")
        self.p32.oversee_completion_review(
            "2026-12", "dual_sign", "vera", "e22")
        self.p33.review_completion_oversight(
            "2026-12", "dual_sign", "walt", "e23")
        self.p34.oversee_completion_review(
            "2026-12", "dual_sign", "xena", "e24")
        self.p35.review_completion_oversight(
            "2026-12", "dual_sign", "yuri", "e25")
        self.p36.oversee_completion_review(
            "2026-12", "dual_sign", "ben", "e26")
        self.p37.review_completion_oversight(
            "2026-12", "dual_sign", "cora", "e27")
        self.p38.oversee_completion_review(
            "2026-12", "dual_sign", "dana", "e28")
        self.p39.review_completion_oversight(
            "2026-12", "dual_sign", "ella", "e29")
        self.p40.oversee_completion_review(
            "2026-12", "dual_sign", "finn", "e30")
        self.p41.review_completion_oversight(
            "2026-12", "dual_sign", "gwen", "e31")
        self.p42.oversee_completion_review(
            "2026-12", "dual_sign", "hana", "e32")
        self.p43.review_completion_oversight(
            "2026-12", "dual_sign", "iris", "e33")
        self.p44.oversee_completion_review(
            "2026-12", "dual_sign", "jack", "e34")
        self.p45.review_completion_oversight(
            "2026-12", "dual_sign", "kate", "e35")
        self.p46.oversee_completion_review(
            "2026-12", "dual_sign", "leo", "e36")
        self.p47.review_completion_oversight(
            "2026-12", "dual_sign", "nina", "e37")
        self.p48.oversee_completion_review(
            "2026-12", "dual_sign", "omar", "e38")
        self.p49.review_completion_oversight(
            "2026-12", "dual_sign", "pia", "e39")
        self.p50.oversee_completion_review(
            "2026-12", "dual_sign", "rosa", "e40")
        self.p51.review_completion_oversight(
            "2026-12", "dual_sign", "sven", "e41")
        self.p52.oversee_completion_review(
            "2026-12", "dual_sign", "tara", "e42")
        self.p53.review_completion_oversight(
            "2026-12", "dual_sign", "zola", "e43")
        self.p54.oversee_completion_review(
            "2026-12", "dual_sign", "bree", "e44")
        self.p55.review_completion_oversight(
            "2026-12", "dual_sign", "dario", "e45")
        self.p56.oversee_completion_review(
            "2026-12", "dual_sign", "faye", "e46")
        self.p57.review_completion_oversight(
            "2026-12", "dual_sign", "gino", "e47")
        self.p58.oversee_completion_review(
            "2026-12", "dual_sign", "hugo", "e48")
        self.p59.review_completion_oversight(
            "2026-12", "dual_sign", "ines", "e49")
        self.p60.oversee_completion_review(
            "2026-12", "dual_sign", "jorge", "e50")
        self.p61.review_completion_oversight(
            "2026-12", "dual_sign", "kira", "e51")
        self.p62.oversee_completion_review(
            "2026-12", "dual_sign", "lena", "e52")
        self.p63.review_completion_oversight(
            "2026-12", "dual_sign", "marco", "e53")
        self.p64.oversee_completion_review(
            "2026-12", "dual_sign", "nadia", "e54")
        self.p65.review_completion_oversight(
            "2026-12", "dual_sign", "otto", "e55")
        self.p66.oversee_completion_review(
            "2026-12", "dual_sign", "paul", "e56")
        self.p67.review_completion_oversight(
            "2026-12", "dual_sign", "theo", "e57")
        self.p68.oversee_completion_review(
            "2026-12", "dual_sign", "yara", "e58")
        self.p69.review_completion_oversight(
            "2026-12", "dual_sign", "zane", "e59")
        self.p70.oversee_completion_review(
            "2026-12", "dual_sign", "abel", "e60")
        self.p71.review_completion_oversight(
            "2026-12", "dual_sign", "boris", "e61")
        self.p72.oversee_completion_review(
            "2026-12", "dual_sign", "celia", "e62")
        self.p73.review_completion_oversight(
            "2026-12", "dual_sign", "dmitri", "e63")
        self.p74.oversee_completion_review(
            "2026-12", "dual_sign", "elena", "e64")
        self.p75.review_completion_oversight(
            "2026-12", "dual_sign", "felix", "e65")
        self.p76.oversee_completion_review(
            "2026-12", "dual_sign", "greta", "e66")
        self.p77.review_completion_oversight(
            "2026-12", "dual_sign", "henry", "e67")
        self.p78.oversee_completion_review(
            "2026-12", "dual_sign", "ingrid", "e68")
        self.p79.review_completion_oversight(
            "2026-12", "dual_sign", "julia", "e69")
        self.p80.oversee_completion_review(
            "2026-12", "dual_sign", "kenji", "e70")
        self.p81.review_completion_oversight(
            "2026-12", "dual_sign", "lars", "e71")
        self.p82.oversee_completion_review(
            "2026-12", "dual_sign", "marta", "e72")
        self.p83.review_completion_oversight(
            "2026-12", "dual_sign", "nils", "e73")
        self.p84.oversee_completion_review(
            "2026-12", "dual_sign", "olga", "e74")
        self.p85.review_completion_oversight(
            "2026-12", "dual_sign", "petra", "e75")
        self.p86.oversee_completion_review(
            "2026-12", "dual_sign", "quincy", "e76")
        self.p87.review_completion_oversight(
            "2026-12", "dual_sign", "rhea", "e77")
        self.p88.oversee_completion_review(
            "2026-12", "dual_sign", "soren", "e78")
        self.p89.review_completion_oversight(
            "2026-12", "dual_sign", "tomas", "e79")
        self.p90.oversee_completion_review(
            "2026-12", "dual_sign", "ulric", "e80")
        self.p91.review_completion_oversight(
            "2026-12", "dual_sign", "vince", "e81")
        self.p92.oversee_completion_review(
            "2026-12", "dual_sign", "wade", "e82")
        self.p93.review_completion_oversight(
            "2026-12", "dual_sign", "xander", "e83")
        self.p94.oversee_completion_review(
            "2026-12", "dual_sign", "yolanda", "e84")
        self.p95.review_completion_oversight(
            "2026-12", "dual_sign", "zelda", "e85")
        self.p96.oversee_completion_review(
            "2026-12", "dual_sign", "aldo", "e86")
        self.p97.review_completion_oversight(
            "2026-12", "dual_sign", "bella", "e87")
        self.p98.oversee_completion_review(
            "2026-12", "dual_sign", "cato", "e88")
        self.p99.review_completion_oversight(
            "2026-12", "dual_sign", "dante", "e89")
        self.p100.oversee_completion_review(
            "2026-12", "dual_sign", "elias", "e90")
        self.p101.review_completion_oversight(
            "2026-12", "dual_sign", "fiona", "e91")
        self.p102.oversee_completion_review(
            "2026-12", "dual_sign", "gareth", "e92")
        self.p103.review_completion_oversight(
            "2026-12", "dual_sign", "harriet", "e93")
        self.p104.oversee_completion_review(
            "2026-12", "dual_sign", "ignacio", "e94")
        self.p105.review_completion_oversight(
            "2026-12", "dual_sign", "jasper", "e95")
        self.p106.oversee_completion_review(
            "2026-12", "dual_sign", "kevin", "e96")
        self.p107.review_completion_oversight(
            "2026-12", "dual_sign", "leon", "e97")
        self.p108.oversee_completion_review(
            "2026-12", "dual_sign", "mira", "e98")
        self.p109.review_completion_oversight(
            "2026-12", "dual_sign", "nolan", "e99")
        self.p110.oversee_completion_review(
            "2026-12", "dual_sign", "oliver", "e100")
        self.p111.review_completion_oversight(
            "2026-12", "dual_sign", "paula", "e101")
        self.p112.oversee_completion_review(
            "2026-12", "dual_sign", "quentin", "e102")
        self.p113.review_completion_oversight(
            "2026-12", "dual_sign", "renata", "e103")
        self.p114.oversee_completion_review(
            "2026-12", "dual_sign", "stefan", "e104")
        self.p115.review_completion_oversight(
            "2026-12", "dual_sign", "tessa", "e105")
        self.p116.oversee_completion_review(
            "2026-12", "dual_sign", "ulises", "e106")
        self.p117.review_completion_oversight(
            "2026-12", "dual_sign", "victor", "e107")
        self.p118.oversee_completion_review(
            "2026-12", "dual_sign", "wendy", "e108")
        self.p119.review_completion_oversight(
            "2026-12", "dual_sign", "xenia", "e109")
        self.p120.oversee_completion_review(
            "2026-12", "dual_sign", "yusuf", "e110")
        self.p121.review_completion_oversight(
            "2026-12", "dual_sign", "zara", "e111")
        self.p122.oversee_completion_review(
            "2026-12", "dual_sign", "adam", "e112")
        self.p123.review_completion_oversight(
            "2026-12", "dual_sign", "bruno", "e113")
        self.p124.oversee_completion_review(
            "2026-12", "dual_sign", "carla", "e114")
        self.p125.review_completion_oversight(
            "2026-12", "dual_sign", "dora", "e115")
        self.p126.oversee_completion_review(
            "2026-12", "dual_sign", "elin", "e116")
        self.p127.review_completion_oversight(
            "2026-12", "dual_sign", "fabian", "e117")
        self.p128.oversee_completion_review(
            "2026-12", "dual_sign", "gilda", "e118")
        self.p129.review_completion_oversight(
            "2026-12", "dual_sign", "hector", "e119")
        self.p130.oversee_completion_review(
            "2026-12", "dual_sign", "irene", "e120")
        self.p131.review_completion_oversight(
            "2026-12", "dual_sign", "johan", "e121")
        self.p132.oversee_completion_review(
            "2026-12", "dual_sign", "kasper", "e122")
        self.p133.review_completion_oversight(
            "2026-12", "dual_sign", "leona", "e123")
        self.p134.oversee_completion_review(
            "2026-12", "dual_sign", "maren", "e124")
        self.p135.review_completion_oversight(
            "2026-12", "dual_sign", "selma", "e125")
        self.p136.oversee_completion_review(
            "2026-12", "dual_sign", "tobias", "e126")
        self.p137.review_completion_oversight(
            "2026-12", "dual_sign", "wren", "e127")
        self.p138.oversee_completion_review(
            "2026-12", "dual_sign", "alma", "e128")
        self.p139.review_completion_oversight(
            "2026-12", "dual_sign", "clara", "e129")
        self.p140.oversee_completion_review(
            "2026-12", "dual_sign", "doris", "e130")
        self.p141.review_completion_oversight(
            "2026-12", "dual_sign", "elsa", "e131")
        self.p142.oversee_completion_review(
            "2026-12", "dual_sign", "flora", "e132")
        self.p143.review_completion_oversight(
            "2026-12", "dual_sign", "gemma", "e133")
        self.p144.oversee_completion_review(
            "2026-12", "dual_sign", "hilda", "e134")
        self.p145.review_completion_oversight(
            "2026-12", "dual_sign", "ida", "e135")
        self.p146.oversee_completion_review(
            "2026-12", "dual_sign", "juno", "e136")
        self.p147.review_completion_oversight(
            "2026-12", "dual_sign", "kara", "e137")
        self.p148.oversee_completion_review(
            "2026-12", "dual_sign", "lara", "e138")
        self.p149.review_completion_oversight(
            "2026-12", "dual_sign", "mona", "e139")
        self.p150.oversee_completion_review(
            "2026-12", "dual_sign", "nora", "e140")
        self.p151.review_completion_oversight(
            "2026-12", "dual_sign", "opal", "e141")
        self.p152.oversee_completion_review(
            "2026-12", "dual_sign", "perla", "e142")
        self.p153.review_completion_oversight(
            "2026-12", "dual_sign", "ronan", "e143")
        self.p154.oversee_completion_review(
            "2026-12", "dual_sign", "sana", "e144")
        self.p155.review_completion_oversight(
            "2026-12", "dual_sign", "thea", "e145")
        self.assertEqual(self.q.completion_oversight_status(
            "2026-12")["verdict"], "不过")
        for actor in ("alice", "bob", "carol", "dave", "erin",
                      "frank", "grace", "heidi", "ivan", "judy",
                      "karl", "liam", "mia", "noah", "olivia", "peter",
                      "quinn", "ruth", "sara", "tina", "uma", "vera", "walt", "xena", "yuri", "ben", "cora", "dana", "ella", "finn", "gwen", "hana", "iris", "jack", "kate", "leo", "nina", "omar", "pia", "rosa", "sven", "tara", "zola", "bree", "dario", "faye", "gino", "hugo", "ines", "jorge", "kira", "lena", "marco", "nadia", "otto", "paul", "theo", "yara", "zane", "abel", "boris", "celia", "dmitri", "elena", "felix", "greta", "henry", "ingrid", "julia", "kenji", "lars", "marta", "nils", "olga", "petra", "quincy", "rhea", "soren", "tomas", "ulric", "vince", "wade", "xander", "yolanda", "zelda", "aldo", "bella", "cato", "dante", "elias", "fiona", "gareth", "harriet", "ignacio", "jasper", "kevin", "leon", "mira", "nolan", "oliver", "paula", "quentin", "renata", "stefan", "tessa", "ulises", "victor", "wendy", "xenia", "yusuf", "zara", "adam", "bruno", "carla", "dora", "elin", "fabian", "gilda", "hector", "irene", "johan", "kasper", "leona", "maren", "selma", "tobias", "wren", "alma", "clara", "doris", "elsa", "flora", "gemma", "hilda", "ida", "juno", "kara", "lara", "mona", "nora", "opal", "perla", "ronan", "sana", "thea"):
            with self.assertRaises(ValueError):
                self.q.oversee_completion_review(
                    "2026-12", "dual_sign", actor, "e26")
        out = self.q.oversee_completion_review(
            "2026-12", "dual_sign", "ursula", "e146")
        self.assertTrue(out["late"])
        self.assertFalse(out["record_changed"])
        self.assertEqual(self.q.completion_oversight_status(
            "2026-12")["verdict"], "过")

    def test_dispute_oversight_not_confirmed(self):
        with self.assertRaises(ValueError):
            self.q.oversee_dispute_review("2026-12", "ursula", "ev")
        self.q.r.publications["2026-12"] = {"month": "2026-12",
                                            "status": "published"}
        self.a.register_publish_receipt("2026-12", "web", "rh", "alice")
        self.a.review_publish_receipt("2026-12", "bob", "disputed", "ev")
        self.v.open_dispute_case("2026-12", "carol")
        self.v.resolve_dispute_case("2026-12", "dave", "upheld", "ev")
        self.o.oversee_dispute("2026-12", "erin", "ev")
        self.w.review_dispute_oversight("2026-12", "frank", "ev")
        self.x.review_dispute_closure("2026-12", "grace", "ev")
        self.y.oversee_dispute_closure("2026-12", "heidi", "ev")
        self.z.review_dispute_oversight("2026-12", "ivan", "ev")
        self.p18.oversee_dispute_review("2026-12", "judy", "ev")
        self.p19.review_dispute_oversight("2026-12", "karl", "ev")
        self.p20.oversee_dispute_review("2026-12", "liam", "ev")
        self.p21.review_dispute_oversight("2026-12", "mia", "ev")
        self.p22.oversee_dispute_review("2026-12", "noah", "ev")
        self.p23.review_dispute_oversight("2026-12", "olivia", "ev")
        self.p24.oversee_dispute_review("2026-12", "peter", "ev")
        self.p25.review_dispute_oversight("2026-12", "quinn", "ev")
        self.p26.oversee_dispute_review("2026-12", "ruth", "ev")
        self.p27.review_dispute_oversight("2026-12", "sara", "ev")
        self.p28.oversee_dispute_review("2026-12", "tina", "ev")
        self.p29.review_dispute_oversight("2026-12", "uma", "ev")
        self.p.oversee_dispute_review("2026-12", "vera", "ev")
        self.p31.review_dispute_oversight("2026-12", "walt", "ev")
        self.p32.oversee_dispute_review("2026-12", "xena", "ev")
        self.p33.review_dispute_oversight("2026-12", "yuri", "ev")
        self.p34.oversee_dispute_review("2026-12", "zack", "ev")
        self.p35.review_dispute_oversight("2026-12", "amy", "ev")
        self.p36.oversee_dispute_review("2026-12", "ben", "ev")
        self.p37.review_dispute_oversight("2026-12", "cora", "ev")
        self.p38.oversee_dispute_review("2026-12", "dana", "ev")
        self.p39.review_dispute_oversight("2026-12", "ella", "ev")
        self.p40.oversee_dispute_review("2026-12", "finn", "ev")
        self.p41.review_dispute_oversight("2026-12", "gwen", "ev")
        self.p42.oversee_dispute_review("2026-12", "hana", "ev")
        self.p43.review_dispute_oversight("2026-12", "iris", "ev")
        self.p44.oversee_dispute_review("2026-12", "jack", "ev")
        self.p45.review_dispute_oversight("2026-12", "kate", "ev")
        self.p46.oversee_dispute_review("2026-12", "leo", "ev")
        self.p47.review_dispute_oversight("2026-12", "nina", "ev")
        self.p48.oversee_dispute_review("2026-12", "omar", "ev")
        self.p49.review_dispute_oversight("2026-12", "pia", "ev")
        self.p50.oversee_dispute_review("2026-12", "rosa", "ev")
        self.p51.review_dispute_oversight("2026-12", "sven", "ev")
        self.p52.oversee_dispute_review("2026-12", "tara", "ev")
        self.p53.review_dispute_oversight("2026-12", "zola", "ev")
        self.p54.oversee_dispute_review("2026-12", "bree", "ev")
        self.p55.review_dispute_oversight("2026-12", "dario", "ev")
        self.p56.oversee_dispute_review("2026-12", "faye", "ev")
        self.p57.review_dispute_oversight("2026-12", "gino", "ev")
        self.p58.oversee_dispute_review("2026-12", "hugo", "ev")
        self.p59.review_dispute_oversight("2026-12", "ines", "ev")
        self.p60.oversee_dispute_review("2026-12", "jorge", "ev")
        self.p61.review_dispute_oversight("2026-12", "kira", "ev")
        self.p62.oversee_dispute_review("2026-12", "lena", "ev")
        self.p63.review_dispute_oversight("2026-12", "marco", "ev")
        self.p64.oversee_dispute_review("2026-12", "nadia", "ev")
        self.p65.review_dispute_oversight("2026-12", "otto", "ev")
        self.p66.oversee_dispute_review("2026-12", "paul", "ev")
        self.p67.review_dispute_oversight("2026-12", "theo", "ev")
        self.p68.oversee_dispute_review("2026-12", "yara", "ev")
        self.p69.review_dispute_oversight("2026-12", "zane", "ev")
        self.p70.oversee_dispute_review("2026-12", "abel", "ev")
        self.p71.review_dispute_oversight("2026-12", "boris", "ev")
        self.p72.oversee_dispute_review("2026-12", "celia", "ev")
        self.p73.review_dispute_oversight("2026-12", "dmitri", "ev")
        self.p74.oversee_dispute_review("2026-12", "elena", "ev")
        self.p75.review_dispute_oversight("2026-12", "felix", "ev")
        self.p76.oversee_dispute_review("2026-12", "greta", "ev")
        self.p77.review_dispute_oversight("2026-12", "henry", "ev")
        self.p78.oversee_dispute_review("2026-12", "ingrid", "ev")
        self.p79.review_dispute_oversight("2026-12", "julia", "ev")
        self.p80.oversee_dispute_review("2026-12", "kenji", "ev")
        self.p81.review_dispute_oversight("2026-12", "lars", "ev")
        self.p82.oversee_dispute_review("2026-12", "marta", "ev")
        self.p83.review_dispute_oversight("2026-12", "nils", "ev")
        self.p84.oversee_dispute_review("2026-12", "olga", "ev")
        self.p85.review_dispute_oversight("2026-12", "petra", "ev")
        self.p86.oversee_dispute_review("2026-12", "quincy", "ev")
        self.p87.review_dispute_oversight("2026-12", "rhea", "ev")
        self.p88.oversee_dispute_review("2026-12", "soren", "ev")
        self.p89.review_dispute_oversight("2026-12", "tomas", "ev")
        self.p90.oversee_dispute_review("2026-12", "ulric", "ev")
        self.p91.review_dispute_oversight("2026-12", "vince", "ev")
        self.p92.oversee_dispute_review("2026-12", "wade", "ev")
        self.p93.review_dispute_oversight("2026-12", "xander", "ev")
        self.p94.oversee_dispute_review("2026-12", "yolanda", "ev")
        self.p95.review_dispute_oversight("2026-12", "zelda", "ev")
        self.p96.oversee_dispute_review("2026-12", "aldo", "ev")
        self.p97.review_dispute_oversight("2026-12", "bella", "ev")
        self.p98.oversee_dispute_review("2026-12", "cato", "ev")
        self.p99.review_dispute_oversight("2026-12", "dante", "ev")
        self.p100.oversee_dispute_review("2026-12", "elias", "ev")
        self.p101.review_dispute_oversight("2026-12", "fiona", "ev")
        self.p102.oversee_dispute_review("2026-12", "gareth", "ev")
        self.p103.review_dispute_oversight("2026-12", "harriet", "ev")
        self.p104.oversee_dispute_review("2026-12", "ignacio", "ev")
        self.p105.review_dispute_oversight("2026-12", "jasper", "ev")
        self.p106.oversee_dispute_review("2026-12", "kevin", "ev")
        self.p107.review_dispute_oversight("2026-12", "leon", "ev")
        self.p108.oversee_dispute_review("2026-12", "mira", "ev")
        self.p109.review_dispute_oversight("2026-12", "nolan", "ev")
        self.p110.oversee_dispute_review("2026-12", "oliver", "ev")
        self.p111.review_dispute_oversight("2026-12", "paula", "ev")
        self.p112.oversee_dispute_review("2026-12", "quentin", "ev")
        self.p113.review_dispute_oversight("2026-12", "renata", "ev")
        self.p114.oversee_dispute_review("2026-12", "stefan", "ev")
        self.p115.review_dispute_oversight("2026-12", "tessa", "ev")
        self.p116.oversee_dispute_review("2026-12", "ulises", "ev")
        self.p117.review_dispute_oversight("2026-12", "victor", "ev")
        self.p118.oversee_dispute_review("2026-12", "wendy", "ev")
        self.p119.review_dispute_oversight("2026-12", "xenia", "ev")
        self.p120.oversee_dispute_review("2026-12", "yusuf", "ev")
        self.p121.review_dispute_oversight("2026-12", "zara", "ev")
        self.p122.oversee_dispute_review("2026-12", "adam", "ev")
        self.p123.review_dispute_oversight("2026-12", "bruno", "ev")
        self.p124.oversee_dispute_review("2026-12", "carla", "ev")
        self.p125.review_dispute_oversight("2026-12", "dora", "ev")
        self.p126.oversee_dispute_review("2026-12", "elin", "ev")
        self.p127.review_dispute_oversight("2026-12", "fabian", "ev")
        self.p128.oversee_dispute_review("2026-12", "gilda", "ev")
        self.p129.review_dispute_oversight("2026-12", "hector", "ev")
        self.p130.oversee_dispute_review("2026-12", "irene", "ev")
        self.p131.review_dispute_oversight("2026-12", "johan", "ev")
        self.p132.oversee_dispute_review("2026-12", "kasper", "ev")
        self.p133.review_dispute_oversight("2026-12", "leona", "ev")
        self.p134.oversee_dispute_review("2026-12", "maren", "ev")
        self.p135.review_dispute_oversight("2026-12", "selma", "ev")
        self.p136.oversee_dispute_review("2026-12", "tobias", "ev")
        self.p137.review_dispute_oversight("2026-12", "wren", "ev")
        self.p138.oversee_dispute_review("2026-12", "alma", "ev")
        self.p139.review_dispute_oversight("2026-12", "clara", "ev")
        self.p140.oversee_dispute_review("2026-12", "doris", "ev")
        self.p141.review_dispute_oversight("2026-12", "elsa", "ev")
        self.p142.oversee_dispute_review("2026-12", "flora", "ev")
        self.p143.review_dispute_oversight("2026-12", "gemma", "ev")
        self.p144.oversee_dispute_review("2026-12", "hilda", "ev")
        self.p145.review_dispute_oversight("2026-12", "ida", "ev")
        self.p146.oversee_dispute_review("2026-12", "juno", "ev")
        self.p147.review_dispute_oversight("2026-12", "kara", "ev")
        self.p148.oversee_dispute_review("2026-12", "lara", "ev")
        self.p149.review_dispute_oversight("2026-12", "mona", "ev")
        self.p150.oversee_dispute_review("2026-12", "nora", "ev")
        self.p151.review_dispute_oversight("2026-12", "opal", "ev")
        self.p152.oversee_dispute_review("2026-12", "perla", "ev")
        self.p153.review_dispute_oversight("2026-12", "ronan", "ev")
        self.p154.oversee_dispute_review("2026-12", "sana", "ev")
        self.p155.review_dispute_oversight("2026-12", "thea", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin",
                      "frank", "grace", "heidi", "ivan", "judy",
                      "karl", "liam", "mia", "noah", "olivia", "peter", "quinn",
                      "ruth", "sara", "tina", "uma", "vera", "walt", "xena", "yuri", "zack", "amy", "ben", "cora", "dana", "ella", "finn", "gwen", "hana", "iris", "jack", "kate", "leo", "nina", "omar", "pia", "rosa", "sven", "tara", "zola", "bree", "dario", "faye", "gino", "hugo", "ines", "jorge", "kira", "lena", "marco", "nadia", "otto", "paul", "theo", "yara", "zane", "abel", "boris", "celia", "dmitri", "elena", "felix", "greta", "henry", "ingrid", "julia", "kenji", "lars", "marta", "nils", "olga", "petra", "quincy", "rhea", "soren", "tomas", "ulric", "vince", "wade", "xander", "yolanda", "zelda", "aldo", "bella", "cato", "dante", "elias", "fiona", "gareth", "harriet", "ignacio", "jasper", "kevin", "leon", "mira", "nolan", "oliver", "paula", "quentin", "renata", "stefan", "tessa", "ulises", "victor", "wendy", "xenia", "yusuf", "zara", "adam", "bruno", "carla", "dora", "elin", "fabian", "gilda", "hector", "irene", "johan", "kasper", "leona", "maren", "selma", "tobias", "wren", "alma", "clara", "doris", "elsa", "flora", "gemma", "hilda", "ida", "juno", "kara", "lara", "mona", "nora", "opal", "perla", "ronan", "sana", "thea"):
            with self.assertRaises(ValueError):
                self.q.oversee_dispute_review("2026-12", actor, "ev")
        out = self.q.oversee_dispute_review("2026-12", "ursula", "ev")
        self.assertFalse(out["receipt_confirmed"])
        self.assertEqual(self.a.publish_receipts["2026-12"]["status"],
                         "disputed")

    def test_escalation_review_needs_oversight(self):
        pid = self._escalation_reviewed(overseen=False)
        with self.assertRaises(ValueError):  # 未复核不可监督冒充
            self.q.review_escalation_oversight(pid, "ursula", "ev")
        self.p28.review_escalation_oversight(pid, "tina", "ev")
        self.p29.oversee_escalation_review(pid, "uma", "ev")
        self.p.review_escalation_oversight(pid, "vera", "ev")
        self.p31.oversee_escalation_review(pid, "walt", "ev")
        self.p32.review_escalation_oversight(pid, "xena", "ev")
        self.p33.oversee_escalation_review(pid, "yuri", "ev")
        self.p34.review_escalation_oversight(pid, "zack", "ev")
        self.p35.oversee_escalation_review(pid, "amy", "ev")
        self.p36.review_escalation_oversight(pid, "ben", "ev")
        self.p37.oversee_escalation_review(pid, "cora", "ev")
        self.p38.review_escalation_oversight(pid, "dana", "ev")
        self.p39.oversee_escalation_review(pid, "ella", "ev")
        self.p40.review_escalation_oversight(pid, "finn", "ev")
        self.p41.oversee_escalation_review(pid, "gwen", "ev")
        self.p42.review_escalation_oversight(pid, "hana", "ev")
        self.p43.oversee_escalation_review(pid, "iris", "ev")
        self.p44.review_escalation_oversight(pid, "jack", "ev")
        self.p45.oversee_escalation_review(pid, "kate", "ev")
        self.p46.review_escalation_oversight(pid, "leo", "ev")
        self.p47.oversee_escalation_review(pid, "nina", "ev")
        self.p48.review_escalation_oversight(pid, "omar", "ev")
        self.p49.oversee_escalation_review(pid, "pia", "ev")
        self.p50.review_escalation_oversight(pid, "rosa", "ev")
        self.p51.oversee_escalation_review(pid, "sven", "ev")
        self.p52.review_escalation_oversight(pid, "tara", "ev")
        self.p53.oversee_escalation_review(pid, "zola", "ev")
        self.p54.review_escalation_oversight(pid, "bree", "ev")
        self.p55.oversee_escalation_review(pid, "dario", "ev")
        self.p56.review_escalation_oversight(pid, "faye", "ev")
        self.p57.oversee_escalation_review(pid, "gino", "ev")
        self.p58.review_escalation_oversight(pid, "hugo", "ev")
        self.p59.oversee_escalation_review(pid, "ines", "ev")
        self.p60.review_escalation_oversight(pid, "jorge", "ev")
        self.p61.oversee_escalation_review(pid, "kira", "ev")
        self.p62.review_escalation_oversight(pid, "lena", "ev")
        self.p63.oversee_escalation_review(pid, "marco", "ev")
        self.p64.review_escalation_oversight(pid, "nadia", "ev")
        self.p65.oversee_escalation_review(pid, "otto", "ev")
        self.p66.review_escalation_oversight(pid, "paul", "ev")
        self.p67.oversee_escalation_review(pid, "theo", "ev")
        self.p68.review_escalation_oversight(pid, "yara", "ev")
        self.p69.oversee_escalation_review(pid, "zane", "ev")
        self.p70.review_escalation_oversight(pid, "abel", "ev")
        self.p71.oversee_escalation_review(pid, "boris", "ev")
        self.p72.review_escalation_oversight(pid, "celia", "ev")
        self.p73.oversee_escalation_review(pid, "dmitri", "ev")
        self.p74.review_escalation_oversight(pid, "elena", "ev")
        self.p75.oversee_escalation_review(pid, "felix", "ev")
        self.p76.review_escalation_oversight(pid, "greta", "ev")
        self.p77.oversee_escalation_review(pid, "henry", "ev")
        self.p78.review_escalation_oversight(pid, "ingrid", "ev")
        self.p79.oversee_escalation_review(pid, "julia", "ev")
        self.p80.review_escalation_oversight(pid, "kenji", "ev")
        self.p81.oversee_escalation_review(pid, "lars", "ev")
        self.p82.review_escalation_oversight(pid, "marta", "ev")
        self.p83.oversee_escalation_review(pid, "nils", "ev")
        self.p84.review_escalation_oversight(pid, "olga", "ev")
        self.p85.oversee_escalation_review(pid, "petra", "ev")
        self.p86.review_escalation_oversight(pid, "quincy", "ev")
        self.p87.oversee_escalation_review(pid, "rhea", "ev")
        self.p88.review_escalation_oversight(pid, "soren", "ev")
        self.p89.oversee_escalation_review(pid, "tomas", "ev")
        self.p90.review_escalation_oversight(pid, "ulric", "ev")
        self.p91.oversee_escalation_review(pid, "vince", "ev")
        self.p92.review_escalation_oversight(pid, "wade", "ev")
        self.p93.oversee_escalation_review(pid, "xander", "ev")
        self.p94.review_escalation_oversight(pid, "yolanda", "ev")
        self.p95.oversee_escalation_review(pid, "zelda", "ev")
        self.p96.review_escalation_oversight(pid, "aldo", "ev")
        self.p97.oversee_escalation_review(pid, "bella", "ev")
        self.p98.review_escalation_oversight(pid, "cato", "ev")
        self.p99.oversee_escalation_review(pid, "dante", "ev")
        self.p100.review_escalation_oversight(pid, "elias", "ev")
        self.p101.oversee_escalation_review(pid, "fiona", "ev")
        self.p102.review_escalation_oversight(pid, "gareth", "ev")
        self.p103.oversee_escalation_review(pid, "harriet", "ev")
        self.p104.review_escalation_oversight(pid, "ignacio", "ev")
        self.p105.oversee_escalation_review(pid, "jasper", "ev")
        self.p106.review_escalation_oversight(pid, "kevin", "ev")
        self.p107.oversee_escalation_review(pid, "leon", "ev")
        self.p108.review_escalation_oversight(pid, "mira", "ev")
        self.p109.oversee_escalation_review(pid, "nolan", "ev")
        self.p110.review_escalation_oversight(pid, "oliver", "ev")
        self.p111.oversee_escalation_review(pid, "paula", "ev")
        self.p112.review_escalation_oversight(pid, "quentin", "ev")
        self.p113.oversee_escalation_review(pid, "renata", "ev")
        self.p114.review_escalation_oversight(pid, "stefan", "ev")
        self.p115.oversee_escalation_review(pid, "tessa", "ev")
        self.p116.review_escalation_oversight(pid, "ulises", "ev")
        self.p117.oversee_escalation_review(pid, "victor", "ev")
        self.p118.review_escalation_oversight(pid, "wendy", "ev")
        self.p119.oversee_escalation_review(pid, "xenia", "ev")
        self.p120.review_escalation_oversight(pid, "yusuf", "ev")
        self.p121.oversee_escalation_review(pid, "zara", "ev")
        self.p122.review_escalation_oversight(pid, "adam", "ev")
        self.p123.oversee_escalation_review(pid, "bruno", "ev")
        self.p124.review_escalation_oversight(pid, "carla", "ev")
        self.p125.oversee_escalation_review(pid, "dora", "ev")
        self.p126.review_escalation_oversight(pid, "elin", "ev")
        self.p127.oversee_escalation_review(pid, "fabian", "ev")
        self.p128.review_escalation_oversight(pid, "gilda", "ev")
        self.p129.oversee_escalation_review(pid, "hector", "ev")
        self.p130.review_escalation_oversight(pid, "irene", "ev")
        self.p131.oversee_escalation_review(pid, "johan", "ev")
        self.p132.review_escalation_oversight(pid, "kasper", "ev")
        self.p133.oversee_escalation_review(pid, "leona", "ev")
        self.p134.review_escalation_oversight(pid, "maren", "ev")
        self.p135.oversee_escalation_review(pid, "selma", "ev")
        self.p136.review_escalation_oversight(pid, "tobias", "ev")
        self.p137.oversee_escalation_review(pid, "wren", "ev")
        self.p138.review_escalation_oversight(pid, "alma", "ev")
        self.p139.oversee_escalation_review(pid, "clara", "ev")
        self.p140.review_escalation_oversight(pid, "doris", "ev")
        self.p141.oversee_escalation_review(pid, "elsa", "ev")
        self.p142.review_escalation_oversight(pid, "flora", "ev")
        self.p143.oversee_escalation_review(pid, "gemma", "ev")
        self.p144.review_escalation_oversight(pid, "hilda", "ev")
        self.p145.oversee_escalation_review(pid, "ida", "ev")
        self.p146.review_escalation_oversight(pid, "juno", "ev")
        self.p147.oversee_escalation_review(pid, "kara", "ev")
        self.p148.review_escalation_oversight(pid, "lara", "ev")
        self.p149.oversee_escalation_review(pid, "mona", "ev")
        self.p150.review_escalation_oversight(pid, "nora", "ev")
        self.p151.oversee_escalation_review(pid, "opal", "ev")
        self.p152.review_escalation_oversight(pid, "perla", "ev")
        self.p153.oversee_escalation_review(pid, "ronan", "ev")
        self.p154.review_escalation_oversight(pid, "sana", "ev")
        self.p155.oversee_escalation_review(pid, "thea", "ev")
        self.assertEqual(
            self.q.escalation_review_status()["verdict"], "不过")
        for actor in ("erin", "frank", "dave", "grace", "heidi",
                      "ivan", "judy", "karl", "liam", "mia", "noah", "olivia",
                      "peter", "quinn", "ruth", "sara", "tina", "uma", "vera", "walt", "xena", "yuri", "zack", "amy", "ben", "cora", "dana", "ella", "finn", "gwen", "hana", "iris", "jack", "kate", "leo", "nina", "omar", "pia", "rosa", "sven", "tara", "zola", "bree", "dario", "faye", "gino", "hugo", "ines", "jorge", "kira", "lena", "marco", "nadia", "otto", "paul", "theo", "yara", "zane", "abel", "boris", "celia", "dmitri", "elena", "felix", "greta", "henry", "ingrid", "julia", "kenji", "lars", "marta", "nils", "olga", "petra", "quincy", "rhea", "soren", "tomas", "ulric", "vince", "wade", "xander", "yolanda", "zelda", "aldo", "bella", "cato", "dante", "elias", "fiona", "gareth", "harriet", "ignacio", "jasper", "kevin", "leon", "mira", "nolan", "oliver", "paula", "quentin", "renata", "stefan", "tessa", "ulises", "victor", "wendy", "xenia", "yusuf", "zara", "adam", "bruno", "carla", "dora", "elin", "fabian", "gilda", "hector", "irene", "johan", "kasper", "leona", "maren", "selma", "tobias", "wren", "alma", "clara", "doris", "elsa", "flora", "gemma", "hilda", "ida", "juno", "kara", "lara", "mona", "nora", "opal", "perla", "ronan", "sana", "thea"):
            with self.assertRaises(ValueError):
                self.q.review_escalation_oversight(pid, actor, "ev")
        out = self.q.review_escalation_oversight(pid, "ursula", "ev")
        self.assertFalse(out["tracking_closed"])
        self.assertFalse(out["fixed_claimed"])
        self.assertFalse(out["auto_switched"])
        self.assertEqual(
            self.q.escalation_review_status()["verdict"], "过")
        self.assertEqual(self.o.retest_tracking[pid]["status"], "open")

    def test_sla_oversight(self):
        with self.assertRaises(ValueError):
            self.q.oversee_sla_review("ursula", "ev")
        self.a.register_sla_review_cycle(30, "2026-12-20", "alice")
        self.v.register_sla_review_done("2027-01-25", "bob", "ev")
        self.o.oversee_sla_done("carol", "ev")
        self.w.review_sla_oversight("dave", "ev")
        self.x.review_sla_closure("erin", "ev")
        self.y.oversee_sla_closure("frank", "ev")
        self.z.review_sla_oversight("grace", "ev")
        self.p18.oversee_sla_review("heidi", "ev")
        self.p19.review_sla_oversight("ivan", "ev")
        self.p20.oversee_sla_review("judy", "ev")
        self.p21.review_sla_oversight("karl", "ev")
        self.p22.oversee_sla_review("liam", "ev")
        self.p23.review_sla_oversight("mia", "ev")
        self.p24.oversee_sla_review("noah", "ev")
        self.p25.review_sla_oversight("olivia", "ev")
        self.p26.oversee_sla_review("peter", "ev")
        self.p27.review_sla_oversight("quinn", "ev")
        self.p28.oversee_sla_review("ruth", "ev")
        self.p29.review_sla_oversight("sara", "ev")
        self.p.oversee_sla_review("tina", "ev")
        self.p31.review_sla_oversight("uma", "ev")
        self.p32.oversee_sla_review("vera", "ev")
        self.p33.review_sla_oversight("walt", "ev")
        self.p34.oversee_sla_review("xena", "ev")
        self.p35.review_sla_oversight("yuri", "ev")
        self.p36.oversee_sla_review("ben", "ev")
        self.p37.review_sla_oversight("cora", "ev")
        self.p38.oversee_sla_review("dana", "ev")
        self.p39.review_sla_oversight("ella", "ev")
        self.p40.oversee_sla_review("finn", "ev")
        self.p41.review_sla_oversight("gwen", "ev")
        self.p42.oversee_sla_review("hana", "ev")
        self.p43.review_sla_oversight("iris", "ev")
        self.p44.oversee_sla_review("jack", "ev")
        self.p45.review_sla_oversight("kate", "ev")
        self.p46.oversee_sla_review("leo", "ev")
        self.p47.review_sla_oversight("nina", "ev")
        self.p48.oversee_sla_review("omar", "ev")
        self.p49.review_sla_oversight("pia", "ev")
        self.p50.oversee_sla_review("rosa", "ev")
        self.p51.review_sla_oversight("sven", "ev")
        self.p52.oversee_sla_review("tara", "ev")
        self.p53.review_sla_oversight("zola", "ev")
        self.p54.oversee_sla_review("bree", "ev")
        self.p55.review_sla_oversight("dario", "ev")
        self.p56.oversee_sla_review("faye", "ev")
        self.p57.review_sla_oversight("gino", "ev")
        self.p58.oversee_sla_review("hugo", "ev")
        self.p59.review_sla_oversight("ines", "ev")
        self.p60.oversee_sla_review("jorge", "ev")
        self.p61.review_sla_oversight("kira", "ev")
        self.p62.oversee_sla_review("lena", "ev")
        self.p63.review_sla_oversight("marco", "ev")
        self.p64.oversee_sla_review("nadia", "ev")
        self.p65.review_sla_oversight("otto", "ev")
        self.p66.oversee_sla_review("paul", "ev")
        self.p67.review_sla_oversight("theo", "ev")
        self.p68.oversee_sla_review("yara", "ev")
        self.p69.review_sla_oversight("zane", "ev")
        self.p70.oversee_sla_review("abel", "ev")
        self.p71.review_sla_oversight("boris", "ev")
        self.p72.oversee_sla_review("celia", "ev")
        self.p73.review_sla_oversight("dmitri", "ev")
        self.p74.oversee_sla_review("elena", "ev")
        self.p75.review_sla_oversight("felix", "ev")
        self.p76.oversee_sla_review("greta", "ev")
        self.p77.review_sla_oversight("henry", "ev")
        self.p78.oversee_sla_review("ingrid", "ev")
        self.p79.review_sla_oversight("julia", "ev")
        self.p80.oversee_sla_review("kenji", "ev")
        self.p81.review_sla_oversight("lars", "ev")
        self.p82.oversee_sla_review("marta", "ev")
        self.p83.review_sla_oversight("nils", "ev")
        self.p84.oversee_sla_review("olga", "ev")
        self.p85.review_sla_oversight("petra", "ev")
        self.p86.oversee_sla_review("quincy", "ev")
        self.p87.review_sla_oversight("rhea", "ev")
        self.p88.oversee_sla_review("soren", "ev")
        self.p89.review_sla_oversight("tomas", "ev")
        self.p90.oversee_sla_review("ulric", "ev")
        self.p91.review_sla_oversight("vince", "ev")
        self.p92.oversee_sla_review("wade", "ev")
        self.p93.review_sla_oversight("xander", "ev")
        self.p94.oversee_sla_review("yolanda", "ev")
        self.p95.review_sla_oversight("zelda", "ev")
        self.p96.oversee_sla_review("aldo", "ev")
        self.p97.review_sla_oversight("bella", "ev")
        self.p98.oversee_sla_review("cato", "ev")
        self.p99.review_sla_oversight("dante", "ev")
        self.p100.oversee_sla_review("elias", "ev")
        self.p101.review_sla_oversight("fiona", "ev")
        self.p102.oversee_sla_review("gareth", "ev")
        self.p103.review_sla_oversight("harriet", "ev")
        self.p104.oversee_sla_review("ignacio", "ev")
        self.p105.review_sla_oversight("jasper", "ev")
        self.p106.oversee_sla_review("kevin", "ev")
        self.p107.review_sla_oversight("leon", "ev")
        self.p108.oversee_sla_review("mira", "ev")
        self.p109.review_sla_oversight("nolan", "ev")
        self.p110.oversee_sla_review("oliver", "ev")
        self.p111.review_sla_oversight("paula", "ev")
        self.p112.oversee_sla_review("quentin", "ev")
        self.p113.review_sla_oversight("renata", "ev")
        self.p114.oversee_sla_review("stefan", "ev")
        self.p115.review_sla_oversight("tessa", "ev")
        self.p116.oversee_sla_review("ulises", "ev")
        self.p117.review_sla_oversight("victor", "ev")
        self.p118.oversee_sla_review("wendy", "ev")
        self.p119.review_sla_oversight("xenia", "ev")
        self.p120.oversee_sla_review("yusuf", "ev")
        self.p121.review_sla_oversight("zara", "ev")
        self.p122.oversee_sla_review("adam", "ev")
        self.p123.review_sla_oversight("bruno", "ev")
        self.p124.oversee_sla_review("carla", "ev")
        self.p125.review_sla_oversight("dora", "ev")
        self.p126.oversee_sla_review("elin", "ev")
        self.p127.review_sla_oversight("fabian", "ev")
        self.p128.oversee_sla_review("gilda", "ev")
        self.p129.review_sla_oversight("hector", "ev")
        self.p130.oversee_sla_review("irene", "ev")
        self.p131.review_sla_oversight("johan", "ev")
        self.p132.oversee_sla_review("kasper", "ev")
        self.p133.review_sla_oversight("leona", "ev")
        self.p134.oversee_sla_review("maren", "ev")
        self.p135.review_sla_oversight("selma", "ev")
        self.p136.oversee_sla_review("tobias", "ev")
        self.p137.review_sla_oversight("wren", "ev")
        self.p138.oversee_sla_review("alma", "ev")
        self.p139.review_sla_oversight("clara", "ev")
        self.p140.oversee_sla_review("doris", "ev")
        self.p141.review_sla_oversight("elsa", "ev")
        self.p142.oversee_sla_review("flora", "ev")
        self.p143.review_sla_oversight("gemma", "ev")
        self.p144.oversee_sla_review("hilda", "ev")
        self.p145.review_sla_oversight("ida", "ev")
        self.p146.oversee_sla_review("juno", "ev")
        self.p147.review_sla_oversight("kara", "ev")
        self.p148.oversee_sla_review("lara", "ev")
        self.p149.review_sla_oversight("mona", "ev")
        self.p150.oversee_sla_review("nora", "ev")
        self.p151.review_sla_oversight("opal", "ev")
        self.p152.oversee_sla_review("perla", "ev")
        self.p153.review_sla_oversight("ronan", "ev")
        self.p154.oversee_sla_review("sana", "ev")
        self.p155.review_sla_oversight("thea", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin",
                      "frank", "grace", "heidi", "ivan", "judy",
                      "karl", "liam", "mia", "noah", "olivia", "peter",
                      "quinn", "ruth", "sara", "tina", "uma", "vera", "walt", "xena", "yuri", "ben", "cora", "dana", "ella", "finn", "gwen", "hana", "iris", "jack", "kate", "leo", "nina", "omar", "pia", "rosa", "sven", "tara", "zola", "bree", "dario", "faye", "gino", "hugo", "ines", "jorge", "kira", "lena", "marco", "nadia", "otto", "paul", "theo", "yara", "zane", "abel", "boris", "celia", "dmitri", "elena", "felix", "greta", "henry", "ingrid", "julia", "kenji", "lars", "marta", "nils", "olga", "petra", "quincy", "rhea", "soren", "tomas", "ulric", "vince", "wade", "xander", "yolanda", "zelda", "aldo", "bella", "cato", "dante", "elias", "fiona", "gareth", "harriet", "ignacio", "jasper", "kevin", "leon", "mira", "nolan", "oliver", "paula", "quentin", "renata", "stefan", "tessa", "ulises", "victor", "wendy", "xenia", "yusuf", "zara", "adam", "bruno", "carla", "dora", "elin", "fabian", "gilda", "hector", "irene", "johan", "kasper", "leona", "maren", "selma", "tobias", "wren", "alma", "clara", "doris", "elsa", "flora", "gemma", "hilda", "ida", "juno", "kara", "lara", "mona", "nora", "opal", "perla", "ronan", "sana", "thea"):
            with self.assertRaises(ValueError):
                self.q.oversee_sla_review(actor, "ev")
        out = self.q.oversee_sla_review("ursula", "ev")
        self.assertFalse(out["auto_overseen"])
        with self.assertRaises(ValueError):
            self.q.oversee_sla_review("ursula", "ev")

    def test_extension_oversight_was_overdue(self):
        item = self.a.add_action_item("alice", "2026-12-25", "th", "bob")
        ext = self.v.propose_extension(item["aid"], "2027-01-05", "rh",
                                       "bob", "2026-12-27")
        self.v.approve_extension(ext["eid"], "carol")
        self.o.oversee_extension(ext["eid"], "dave", "ev")
        self.w.review_extension_oversight(ext["eid"], "erin", "ev")
        self.x.review_extension_closure(ext["eid"], "frank", "ev")
        self.y.oversee_extension_closure(ext["eid"], "grace", "ev")
        self.z.review_extension_oversight(ext["eid"], "heidi", "ev")
        self.p18.oversee_extension_review(ext["eid"], "ivan", "ev")
        self.p19.review_extension_oversight(ext["eid"], "judy", "ev")
        self.p20.oversee_extension_review(ext["eid"], "karl", "ev")
        self.p21.review_extension_oversight(ext["eid"], "liam", "ev")
        with self.assertRaises(ValueError):  # 未复核不可监督
            self.q.oversee_extension_review(ext["eid"], "ursula", "ev")
        self.p22.oversee_extension_review(ext["eid"], "mia", "ev")
        self.p23.review_extension_oversight(ext["eid"], "noah", "ev")
        self.p24.oversee_extension_review(ext["eid"], "olivia", "ev")
        self.p25.review_extension_oversight(ext["eid"], "peter", "ev")
        self.p26.oversee_extension_review(ext["eid"], "quinn", "ev")
        self.p27.review_extension_oversight(ext["eid"], "ruth", "ev")
        self.p28.oversee_extension_review(ext["eid"], "sara", "ev")
        self.p29.review_extension_oversight(ext["eid"], "tina", "ev")
        self.p.oversee_extension_review(ext["eid"], "uma", "ev")
        self.p31.review_extension_oversight(ext["eid"], "vera", "ev")
        self.p32.oversee_extension_review(ext["eid"], "walt", "ev")
        self.p33.review_extension_oversight(ext["eid"], "xena", "ev")
        self.p34.oversee_extension_review(ext["eid"], "yuri", "ev")
        self.p35.review_extension_oversight(ext["eid"], "zack", "ev")
        self.p36.oversee_extension_review(ext["eid"], "ben", "ev")
        self.p37.review_extension_oversight(ext["eid"], "cora", "ev")
        self.p38.oversee_extension_review(ext["eid"], "dana", "ev")
        self.p39.review_extension_oversight(ext["eid"], "ella", "ev")
        self.p40.oversee_extension_review(ext["eid"], "finn", "ev")
        self.p41.review_extension_oversight(ext["eid"], "gwen", "ev")
        self.p42.oversee_extension_review(ext["eid"], "hana", "ev")
        self.p43.review_extension_oversight(ext["eid"], "iris", "ev")
        self.p44.oversee_extension_review(ext["eid"], "jack", "ev")
        self.p45.review_extension_oversight(ext["eid"], "kate", "ev")
        self.p46.oversee_extension_review(ext["eid"], "leo", "ev")
        self.p47.review_extension_oversight(ext["eid"], "nina", "ev")
        self.p48.oversee_extension_review(ext["eid"], "omar", "ev")
        self.p49.review_extension_oversight(ext["eid"], "pia", "ev")
        self.p50.oversee_extension_review(ext["eid"], "rosa", "ev")
        self.p51.review_extension_oversight(ext["eid"], "sven", "ev")
        self.p52.oversee_extension_review(ext["eid"], "tara", "ev")
        self.p53.review_extension_oversight(ext["eid"], "zola", "ev")
        self.p54.oversee_extension_review(ext["eid"], "bree", "ev")
        self.p55.review_extension_oversight(ext["eid"], "dario", "ev")
        self.p56.oversee_extension_review(ext["eid"], "faye", "ev")
        self.p57.review_extension_oversight(ext["eid"], "gino", "ev")
        self.p58.oversee_extension_review(ext["eid"], "hugo", "ev")
        self.p59.review_extension_oversight(ext["eid"], "ines", "ev")
        self.p60.oversee_extension_review(ext["eid"], "jorge", "ev")
        self.p61.review_extension_oversight(ext["eid"], "kira", "ev")
        self.p62.oversee_extension_review(ext["eid"], "lena", "ev")
        self.p63.review_extension_oversight(ext["eid"], "marco", "ev")
        self.p64.oversee_extension_review(ext["eid"], "nadia", "ev")
        self.p65.review_extension_oversight(ext["eid"], "otto", "ev")
        self.p66.oversee_extension_review(ext["eid"], "paul", "ev")
        self.p67.review_extension_oversight(ext["eid"], "theo", "ev")
        self.p68.oversee_extension_review(ext["eid"], "yara", "ev")
        self.p69.review_extension_oversight(ext["eid"], "zane", "ev")
        self.p70.oversee_extension_review(ext["eid"], "abel", "ev")
        self.p71.review_extension_oversight(ext["eid"], "boris", "ev")
        self.p72.oversee_extension_review(ext["eid"], "celia", "ev")
        self.p73.review_extension_oversight(ext["eid"], "dmitri", "ev")
        self.p74.oversee_extension_review(ext["eid"], "elena", "ev")
        self.p75.review_extension_oversight(ext["eid"], "felix", "ev")
        self.p76.oversee_extension_review(ext["eid"], "greta", "ev")
        self.p77.review_extension_oversight(ext["eid"], "henry", "ev")
        self.p78.oversee_extension_review(ext["eid"], "ingrid", "ev")
        self.p79.review_extension_oversight(ext["eid"], "julia", "ev")
        self.p80.oversee_extension_review(ext["eid"], "kenji", "ev")
        self.p81.review_extension_oversight(ext["eid"], "lars", "ev")
        self.p82.oversee_extension_review(ext["eid"], "marta", "ev")
        self.p83.review_extension_oversight(ext["eid"], "nils", "ev")
        self.p84.oversee_extension_review(ext["eid"], "olga", "ev")
        self.p85.review_extension_oversight(ext["eid"], "petra", "ev")
        self.p86.oversee_extension_review(ext["eid"], "quincy", "ev")
        self.p87.review_extension_oversight(ext["eid"], "rhea", "ev")
        self.p88.oversee_extension_review(ext["eid"], "soren", "ev")
        self.p89.review_extension_oversight(ext["eid"], "tomas", "ev")
        self.p90.oversee_extension_review(ext["eid"], "ulric", "ev")
        self.p91.review_extension_oversight(ext["eid"], "vince", "ev")
        self.p92.oversee_extension_review(ext["eid"], "wade", "ev")
        self.p93.review_extension_oversight(ext["eid"], "xander", "ev")
        self.p94.oversee_extension_review(ext["eid"], "yolanda", "ev")
        self.p95.review_extension_oversight(ext["eid"], "zelda", "ev")
        self.p96.oversee_extension_review(ext["eid"], "aldo", "ev")
        self.p97.review_extension_oversight(ext["eid"], "bella", "ev")
        self.p98.oversee_extension_review(ext["eid"], "cato", "ev")
        self.p99.review_extension_oversight(ext["eid"], "dante", "ev")
        self.p100.oversee_extension_review(ext["eid"], "elias", "ev")
        self.p101.review_extension_oversight(ext["eid"], "fiona", "ev")
        self.p102.oversee_extension_review(ext["eid"], "gareth", "ev")
        self.p103.review_extension_oversight(ext["eid"], "harriet", "ev")
        self.p104.oversee_extension_review(ext["eid"], "ignacio", "ev")
        self.p105.review_extension_oversight(ext["eid"], "jasper", "ev")
        self.p106.oversee_extension_review(ext["eid"], "kevin", "ev")
        self.p107.review_extension_oversight(ext["eid"], "leon", "ev")
        self.p108.oversee_extension_review(ext["eid"], "mira", "ev")
        self.p109.review_extension_oversight(ext["eid"], "nolan", "ev")
        self.p110.oversee_extension_review(ext["eid"], "oliver", "ev")
        self.p111.review_extension_oversight(ext["eid"], "paula", "ev")
        self.p112.oversee_extension_review(ext["eid"], "quentin", "ev")
        self.p113.review_extension_oversight(ext["eid"], "renata", "ev")
        self.p114.oversee_extension_review(ext["eid"], "stefan", "ev")
        self.p115.review_extension_oversight(ext["eid"], "tessa", "ev")
        self.p116.oversee_extension_review(ext["eid"], "ulises", "ev")
        self.p117.review_extension_oversight(ext["eid"], "victor", "ev")
        self.p118.oversee_extension_review(ext["eid"], "wendy", "ev")
        self.p119.review_extension_oversight(ext["eid"], "xenia", "ev")
        self.p120.oversee_extension_review(ext["eid"], "yusuf", "ev")
        self.p121.review_extension_oversight(ext["eid"], "zara", "ev")
        self.p122.oversee_extension_review(ext["eid"], "adam", "ev")
        self.p123.review_extension_oversight(ext["eid"], "bruno", "ev")
        self.p124.oversee_extension_review(ext["eid"], "carla", "ev")
        self.p125.review_extension_oversight(ext["eid"], "dora", "ev")
        self.p126.oversee_extension_review(ext["eid"], "elin", "ev")
        self.p127.review_extension_oversight(ext["eid"], "fabian", "ev")
        self.p128.oversee_extension_review(ext["eid"], "gilda", "ev")
        self.p129.review_extension_oversight(ext["eid"], "hector", "ev")
        self.p130.oversee_extension_review(ext["eid"], "irene", "ev")
        self.p131.review_extension_oversight(ext["eid"], "johan", "ev")
        self.p132.oversee_extension_review(ext["eid"], "kasper", "ev")
        self.p133.review_extension_oversight(ext["eid"], "leona", "ev")
        self.p134.oversee_extension_review(ext["eid"], "maren", "ev")
        self.p135.review_extension_oversight(ext["eid"], "selma", "ev")
        self.p136.oversee_extension_review(ext["eid"], "tobias", "ev")
        self.p137.review_extension_oversight(ext["eid"], "wren", "ev")
        self.p138.oversee_extension_review(ext["eid"], "alma", "ev")
        self.p139.review_extension_oversight(ext["eid"], "clara", "ev")
        self.p140.oversee_extension_review(ext["eid"], "doris", "ev")
        self.p141.review_extension_oversight(ext["eid"], "elsa", "ev")
        self.p142.oversee_extension_review(ext["eid"], "flora", "ev")
        self.p143.review_extension_oversight(ext["eid"], "gemma", "ev")
        self.p144.oversee_extension_review(ext["eid"], "hilda", "ev")
        self.p145.review_extension_oversight(ext["eid"], "ida", "ev")
        self.p146.oversee_extension_review(ext["eid"], "juno", "ev")
        self.p147.review_extension_oversight(ext["eid"], "kara", "ev")
        self.p148.oversee_extension_review(ext["eid"], "lara", "ev")
        self.p149.review_extension_oversight(ext["eid"], "mona", "ev")
        self.p150.oversee_extension_review(ext["eid"], "nora", "ev")
        self.p151.review_extension_oversight(ext["eid"], "opal", "ev")
        self.p152.oversee_extension_review(ext["eid"], "perla", "ev")
        self.p153.review_extension_oversight(ext["eid"], "ronan", "ev")
        self.p154.oversee_extension_review(ext["eid"], "sana", "ev")
        self.p155.review_extension_oversight(ext["eid"], "thea", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin",
                      "frank", "grace", "heidi", "ivan", "judy",
                      "karl", "liam", "mia", "noah", "olivia", "peter", "quinn",
                      "ruth", "sara", "tina", "uma", "vera", "walt", "xena", "yuri", "zack", "ben", "cora", "dana", "ella", "finn", "gwen", "hana", "iris", "jack", "kate", "leo", "nina", "omar", "pia", "rosa", "sven", "tara", "zola", "bree", "dario", "faye", "gino", "hugo", "ines", "jorge", "kira", "lena", "marco", "nadia", "otto", "paul", "theo", "yara", "zane", "abel", "boris", "celia", "dmitri", "elena", "felix", "greta", "henry", "ingrid", "julia", "kenji", "lars", "marta", "nils", "olga", "petra", "quincy", "rhea", "soren", "tomas", "ulric", "vince", "wade", "xander", "yolanda", "zelda", "aldo", "bella", "cato", "dante", "elias", "fiona", "gareth", "harriet", "ignacio", "jasper", "kevin", "leon", "mira", "nolan", "oliver", "paula", "quentin", "renata", "stefan", "tessa", "ulises", "victor", "wendy", "xenia", "yusuf", "zara", "adam", "bruno", "carla", "dora", "elin", "fabian", "gilda", "hector", "irene", "johan", "kasper", "leona", "maren", "selma", "tobias", "wren", "alma", "clara", "doris", "elsa", "flora", "gemma", "hilda", "ida", "juno", "kara", "lara", "mona", "nora", "opal", "perla", "ronan", "sana", "thea"):
            with self.assertRaises(ValueError):
                self.q.oversee_extension_review(ext["eid"], actor, "ev")
        out = self.q.oversee_extension_review(ext["eid"], "ursula", "ev")
        self.assertTrue(out["was_overdue"])
        self.assertFalse(out["due_changed"])

    def test_annual_oversight(self):
        with self.assertRaises(ValueError):
            self.q.oversee_annual_review("ursula", "ev")
        self.q.r.annual_publications["2026"] = {"year": "2026",
                                                "status": "registered"}
        self.a.sign_annual_publication("2026", "alice")
        self.a.sign_annual_publication("2026", "bob")
        self.v.register_annual_review_cycle("2026", 365, "2026-12-20",
                                            "alice")
        self.o.register_annual_review_done("2027-12-25", "bob", "ev")
        self.w.oversee_annual_done("carol", "ev")
        self.x.review_annual_oversight("dave", "ev")
        self.y.oversee_annual_closure("erin", "ev")
        self.z.review_annual_oversight("frank", "ev")
        self.p18.oversee_annual_review("grace", "ev")
        self.p19.review_annual_oversight("heidi", "ev")
        self.p20.oversee_annual_review("ivan", "ev")
        self.p21.review_annual_oversight("judy", "ev")
        self.p22.oversee_annual_review("karl", "ev")
        self.p23.review_annual_oversight("liam", "ev")
        self.p24.oversee_annual_review("mia", "ev")
        self.p25.review_annual_oversight("noah", "ev")
        self.p26.oversee_annual_review("olivia", "ev")
        self.p27.review_annual_oversight("peter", "ev")
        self.p28.oversee_annual_review("quinn", "ev")
        self.p29.review_annual_oversight("ruth", "ev")
        self.p.oversee_annual_review("sara", "ev")
        self.p31.review_annual_oversight("tina", "ev")
        self.p32.oversee_annual_review("uma", "ev")
        self.p33.review_annual_oversight("vera", "ev")
        self.p34.oversee_annual_review("walt", "ev")
        self.p35.review_annual_oversight("xena", "ev")
        self.p36.oversee_annual_review("yuri", "ev")
        self.p37.review_annual_oversight("cora", "ev")
        self.p38.oversee_annual_review("dana", "ev")
        self.p39.review_annual_oversight("ella", "ev")
        self.p40.oversee_annual_review("finn", "ev")
        self.p41.review_annual_oversight("gwen", "ev")
        self.p42.oversee_annual_review("hana", "ev")
        self.p43.review_annual_oversight("iris", "ev")
        self.p44.oversee_annual_review("jack", "ev")
        self.p45.review_annual_oversight("kate", "ev")
        self.p46.oversee_annual_review("leo", "ev")
        self.p47.review_annual_oversight("nina", "ev")
        self.p48.oversee_annual_review("omar", "ev")
        self.p49.review_annual_oversight("pia", "ev")
        self.p50.oversee_annual_review("rosa", "ev")
        self.p51.review_annual_oversight("sven", "ev")
        self.p52.oversee_annual_review("tara", "ev")
        self.p53.review_annual_oversight("zola", "ev")
        self.p54.oversee_annual_review("bree", "ev")
        self.p55.review_annual_oversight("dario", "ev")
        self.p56.oversee_annual_review("faye", "ev")
        self.p57.review_annual_oversight("gino", "ev")
        self.p58.oversee_annual_review("hugo", "ev")
        self.p59.review_annual_oversight("ines", "ev")
        self.p60.oversee_annual_review("jorge", "ev")
        self.p61.review_annual_oversight("kira", "ev")
        self.p62.oversee_annual_review("lena", "ev")
        self.p63.review_annual_oversight("marco", "ev")
        self.p64.oversee_annual_review("nadia", "ev")
        self.p65.review_annual_oversight("otto", "ev")
        self.p66.oversee_annual_review("paul", "ev")
        self.p67.review_annual_oversight("theo", "ev")
        self.p68.oversee_annual_review("yara", "ev")
        self.p69.review_annual_oversight("zane", "ev")
        self.p70.oversee_annual_review("abel", "ev")
        self.p71.review_annual_oversight("boris", "ev")
        self.p72.oversee_annual_review("celia", "ev")
        self.p73.review_annual_oversight("dmitri", "ev")
        self.p74.oversee_annual_review("elena", "ev")
        self.p75.review_annual_oversight("felix", "ev")
        self.p76.oversee_annual_review("greta", "ev")
        self.p77.review_annual_oversight("henry", "ev")
        self.p78.oversee_annual_review("ingrid", "ev")
        self.p79.review_annual_oversight("julia", "ev")
        self.p80.oversee_annual_review("kenji", "ev")
        self.p81.review_annual_oversight("lars", "ev")
        self.p82.oversee_annual_review("marta", "ev")
        self.p83.review_annual_oversight("nils", "ev")
        self.p84.oversee_annual_review("olga", "ev")
        self.p85.review_annual_oversight("petra", "ev")
        self.p86.oversee_annual_review("quincy", "ev")
        self.p87.review_annual_oversight("rhea", "ev")
        self.p88.oversee_annual_review("soren", "ev")
        self.p89.review_annual_oversight("tomas", "ev")
        self.p90.oversee_annual_review("ulric", "ev")
        self.p91.review_annual_oversight("vince", "ev")
        self.p92.oversee_annual_review("wade", "ev")
        self.p93.review_annual_oversight("xander", "ev")
        self.p94.oversee_annual_review("yolanda", "ev")
        self.p95.review_annual_oversight("zelda", "ev")
        self.p96.oversee_annual_review("aldo", "ev")
        self.p97.review_annual_oversight("bella", "ev")
        self.p98.oversee_annual_review("cato", "ev")
        self.p99.review_annual_oversight("dante", "ev")
        self.p100.oversee_annual_review("elias", "ev")
        self.p101.review_annual_oversight("fiona", "ev")
        self.p102.oversee_annual_review("gareth", "ev")
        self.p103.review_annual_oversight("harriet", "ev")
        self.p104.oversee_annual_review("ignacio", "ev")
        self.p105.review_annual_oversight("jasper", "ev")
        self.p106.oversee_annual_review("kevin", "ev")
        self.p107.review_annual_oversight("leon", "ev")
        self.p108.oversee_annual_review("mira", "ev")
        self.p109.review_annual_oversight("nolan", "ev")
        self.p110.oversee_annual_review("oliver", "ev")
        self.p111.review_annual_oversight("paula", "ev")
        self.p112.oversee_annual_review("quentin", "ev")
        self.p113.review_annual_oversight("renata", "ev")
        self.p114.oversee_annual_review("stefan", "ev")
        self.p115.review_annual_oversight("tessa", "ev")
        self.p116.oversee_annual_review("ulises", "ev")
        self.p117.review_annual_oversight("victor", "ev")
        self.p118.oversee_annual_review("wendy", "ev")
        self.p119.review_annual_oversight("xenia", "ev")
        self.p120.oversee_annual_review("yusuf", "ev")
        self.p121.review_annual_oversight("zara", "ev")
        self.p122.oversee_annual_review("adam", "ev")
        self.p123.review_annual_oversight("bruno", "ev")
        self.p124.oversee_annual_review("carla", "ev")
        self.p125.review_annual_oversight("dora", "ev")
        self.p126.oversee_annual_review("elin", "ev")
        self.p127.review_annual_oversight("fabian", "ev")
        self.p128.oversee_annual_review("gilda", "ev")
        self.p129.review_annual_oversight("hector", "ev")
        self.p130.oversee_annual_review("irene", "ev")
        self.p131.review_annual_oversight("johan", "ev")
        self.p132.oversee_annual_review("kasper", "ev")
        self.p133.review_annual_oversight("leona", "ev")
        self.p134.oversee_annual_review("maren", "ev")
        self.p135.review_annual_oversight("selma", "ev")
        self.p136.oversee_annual_review("tobias", "ev")
        self.p137.review_annual_oversight("wren", "ev")
        self.p138.oversee_annual_review("alma", "ev")
        self.p139.review_annual_oversight("clara", "ev")
        self.p140.oversee_annual_review("doris", "ev")
        self.p141.review_annual_oversight("elsa", "ev")
        self.p142.oversee_annual_review("flora", "ev")
        self.p143.review_annual_oversight("gemma", "ev")
        self.p144.oversee_annual_review("hilda", "ev")
        self.p145.review_annual_oversight("ida", "ev")
        self.p146.oversee_annual_review("juno", "ev")
        self.p147.review_annual_oversight("kara", "ev")
        self.p148.oversee_annual_review("lara", "ev")
        self.p149.review_annual_oversight("mona", "ev")
        self.p150.oversee_annual_review("nora", "ev")
        self.p151.review_annual_oversight("opal", "ev")
        self.p152.oversee_annual_review("perla", "ev")
        self.p153.review_annual_oversight("ronan", "ev")
        self.p154.oversee_annual_review("sana", "ev")
        self.p155.review_annual_oversight("thea", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin",
                      "frank", "grace", "heidi", "ivan", "judy",
                      "karl", "liam", "mia", "noah", "olivia", "peter",
                      "quinn", "ruth", "sara", "tina", "uma", "vera", "walt", "xena", "yuri", "cora", "dana", "ella", "finn", "gwen", "hana", "iris", "jack", "kate", "leo", "nina", "omar", "pia", "rosa", "sven", "tara", "zola", "bree", "dario", "faye", "gino", "hugo", "ines", "jorge", "kira", "lena", "marco", "nadia", "otto", "paul", "theo", "yara", "zane", "abel", "boris", "celia", "dmitri", "elena", "felix", "greta", "henry", "ingrid", "julia", "kenji", "lars", "marta", "nils", "olga", "petra", "quincy", "rhea", "soren", "tomas", "ulric", "vince", "wade", "xander", "yolanda", "zelda", "aldo", "bella", "cato", "dante", "elias", "fiona", "gareth", "harriet", "ignacio", "jasper", "kevin", "leon", "mira", "nolan", "oliver", "paula", "quentin", "renata", "stefan", "tessa", "ulises", "victor", "wendy", "xenia", "yusuf", "zara", "adam", "bruno", "carla", "dora", "elin", "fabian", "gilda", "hector", "irene", "johan", "kasper", "leona", "maren", "selma", "tobias", "wren", "alma", "clara", "doris", "elsa", "flora", "gemma", "hilda", "ida", "juno", "kara", "lara", "mona", "nora", "opal", "perla", "ronan", "sana", "thea"):
            with self.assertRaises(ValueError):
                self.q.oversee_annual_review(actor, "ev")
        out = self.q.oversee_annual_review("ursula", "ev")
        self.assertFalse(out["last_reviewed_changed"])
        self.assertFalse(out["cron_mounted"])
        with self.assertRaises(ValueError):
            self.q.oversee_annual_review("ursula", "ev")

    def test_pack_honest_pending(self):
        pack = self.q.review_oversight_pack156("2026-12-20", "2026-12")
        self.assertEqual(pack["verdict"], "待补")
        self.assertIn("oversight_review", pack["pending"])
        self.assertFalse(pack["ai_final_money"])
        self.assertTrue(pack["pack_hash"])

    def test_pack_bad_on_unoverseen_completion(self):
        self._completion_overseen()
        pack = self.q.review_oversight_pack156("2027-01-08", "2026-12")
        self.assertEqual(pack["verdict"], "不过")

    def test_pack_bad_on_unreviewed_escalation(self):
        pid = self._escalation_reviewed()
        pack = self.q.review_oversight_pack156("2027-01-10", "2026-12")
        self.assertEqual(pack["verdict"], "不过")
        self.assertIn(pid, pack["escalation_review"]["unreviewed"])

    def test_checkpoint_deepcopy_and_drain(self):
        self._completion_overseen()
        self.q.oversee_completion_review(
            "2026-12", "dual_sign", "ursula", "e146")
        snap = self.q.checkpoint()
        self.q.completion_oversight.clear()
        q2 = SurvivalReviewOversight156()
        self.assertTrue(q2.restore(copy.deepcopy(snap)))
        self.assertIn("2026-12:dual_sign", q2.completion_oversight)
        bad = copy.deepcopy(snap)
        bad["body"]["completion_oversight"]["2026-12:dual_sign"]["late"] = False
        with self.assertRaises(ValueError):
            SurvivalReviewOversight156().restore(bad)
        drain = q2.audit_drain()
        self.assertTrue(all(r["event_id"].startswith("pricing156:")
                            for r in drain["rows"]))
        self.assertEqual(q2.audit_drain(drain["cursor"])["rows"], [])
        self.assertTrue(q2.verify_audit())

    def test_guards_no_evidence_dup(self):
        self._completion_overseen()
        with self.assertRaises(ValueError):
            self.q.oversee_completion_review(
                "2026-12", "dual_sign", "yuri", "")
        self.q.oversee_completion_review(
            "2026-12", "dual_sign", "ursula", "e146")
        with self.assertRaises(ValueError):
            self.q.oversee_completion_review(
                "2026-12", "dual_sign", "yuri", "e25")

    def test_ai_rejected_everywhere(self):
        for fn in (lambda: self.q.oversee_dispute_review(
                       "2026-12", "bot", "ev", actor_kind="ai"),
                   lambda: self.q.review_escalation_oversight(
                       "p1", "bot", "ev", actor_kind="ai"),
                   lambda: self.q.oversee_annual_review(
                       "bot", "ev", actor_kind="ai")):
            with self.assertRaises(ValueError):
                fn()


if __name__ == "__main__":
    unittest.main()
