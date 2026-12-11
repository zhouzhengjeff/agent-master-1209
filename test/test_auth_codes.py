import pytest
from src.infra.redis_cache import _redis_client
from test.conftest import _make_user

async def _captcha_key(client):
    cap = (await client.get("/api/v1/captcha")).json()["data"]
    return cap["key"]

async def _login(client, username, password="pw-123456", captcha_code="XXXX"):
    key = await _captcha_key(client)
    return (await client.post("/api/v1/auth/login", json={
        "username": username, "password": password,
        "captcha_key": key, "captcha_code": captcha_code})).json()

@pytest.mark.asyncio
async def test_login_captcha_missing_key(client):
    resp = await client.post("/api/v1/auth/login", json={
        "username": "x", "password": "y", "captcha_key": "no-such-key", "captcha_code": "ABCD"})
    assert resp.json()["code"] == 40001

@pytest.mark.asyncio
async def test_login_captcha_wrong(client):
    assert (await _login(client, "anyone", captcha_code="WRNG"))["code"] == 40002

@pytest.mark.asyncio
async def test_login_unknown_user_and_wrong_password_share_40003(client, session_factory):
    await _make_user(session_factory, "known", "right-pw")
    from src.infra.redis_cache import _redis_client
    # 正确验证码：取 key 后直接写入正确 code
    key = await _captcha_key(client)
    await _redis_client.set(f"captcha:{key}", "GOOD")
    r1 = await client.post("/api/v1/auth/login", json={
        "username": "no-such-user", "password": "x", "captcha_key": key, "captcha_code": "GOOD"})
    assert r1.json()["code"] == 40003
    key = await _captcha_key(client); await _redis_client.set(f"captcha:{key}", "GOOD")
    r2 = await client.post("/api/v1/auth/login", json={
        "username": "known", "password": "wrong", "captcha_key": key, "captcha_code": "GOOD"})
    assert r2.json()["code"] == 40003

@pytest.mark.asyncio
async def test_login_disabled_account_40004(client, session_factory):
    u = await _make_user(session_factory, "disabled", "pw-123456")
    from src.modules.user.model import User
    async with session_factory() as s:
        db_user = await s.get(User, u.id); db_user.is_active = False
        await s.commit()
    key = await _captcha_key(client); await _redis_client.set(f"captcha:{key}", "GOOD")
    r = await client.post("/api/v1/auth/login", json={
        "username": "disabled", "password": "pw-123456", "captcha_key": key, "captcha_code": "GOOD"})
    assert r.json()["code"] == 40004