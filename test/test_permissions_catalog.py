import re
import pytest
from src.core.permissions_catalog import PERMISSION_CATALOG, ALL_PERMISSION_CODES


def test_catalog_has_51_unique_codes():
    assert len(PERMISSION_CATALOG) == 51
    codes = [c for c, _, _ in PERMISSION_CATALOG]
    assert len(set(codes)) == 51
    assert ALL_PERMISSION_CODES == codes


def test_catalog_code_format_module_action_no_wildcard():
    for code, _, _ in PERMISSION_CATALOG:
        assert re.fullmatch(r"[a-z_]+:[a-z_]+", code), code
        assert "*" not in code


def test_catalog_contains_anchor_entries():
    codes = set(ALL_PERMISSION_CODES)
    for anchor in ("agent:read", "agent:publish", "user:assign_roles",
                   "role:assign_permissions", "api_key:read", "settings:update",
                   "analytics:read", "prompt:publish", "knowledge:update", "alert:manage"):
        assert anchor in codes


def test_catalog_module_counts():
    # PRD 5.3: 业务 28 条 + 系统 23 条；按前缀统计
    from collections import Counter
    counter = Counter(code.split(":")[0] for code in ALL_PERMISSION_CODES)
    assert counter == Counter({"agent": 5, "provider": 4, "model": 4, "prompt": 5,
                               "knowledge": 4, "tool": 4, "conversation": 1, "analytics": 1,
                               "user": 5, "role": 5, "permission": 4, "api_key": 4,
                               "audit": 1, "alert": 2, "settings": 2})