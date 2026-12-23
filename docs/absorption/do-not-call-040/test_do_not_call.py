from do_not_call import check_call, normalize
def test_listed_phone_blocked(): assert not check_call("+86 138-0000-0000",["13800000000"])["allowed"]
def test_listed_name_blocked(): assert check_call(" Alice ",["alice"])["reason"]=="do_not_call"
def test_override_denied(): assert not check_call("alice",["alice"],override=True)["allowed"]
def test_unlisted_allowed(): assert check_call("bob",["alice"])["allowed"]
def test_empty_blocked(): assert not check_call(" ",[])["allowed"]
def test_notice_present(): assert "勿扰" in check_call("alice",["alice"])["notice"]
def test_normalize_phone(): assert normalize("+1 (555) 123-4567")=="5551234567"
def test_short_code_not_phone(): assert normalize("123")=="123"
