from app.core.database import engine, Base, SessionLocal
from app.models.user import User
from app.models import chat, community, event
from app.core.accounts import RESERVED_ACCOUNTS
assert engine.url.database == './temporary-test.db'
Base.metadata.create_all(bind=engine)
with SessionLocal() as db:
    for name, email in RESERVED_ACCOUNTS:
        db.add(User(username=name, email=email, name=name, hashed_password="unused"))
    db.commit()
from app.main import app
from fastapi.testclient import TestClient
client=TestClient(app)
with SessionLocal() as db:
    assert db.query(User).all()==[]
data=dict(email='real@example.org',username='regular',name='Test',password='testing-only-123')
r=client.post('/api/v1/auth/signup',json=data)
assert r.status_code==200,r.text
r=client.post('/api/v1/auth/login',data=dict(username=data['username'],password=data['password']))
assert r.status_code==200,r.text
h={'Authorization':'Bearer '+r.json()['access_token']}
assert client.get('/api/v1/auth/me',headers=h).json()['is_admin'] is False
assert client.get('/api/v1/admin/stats',headers=h).status_code==403
assert client.get('/api/v1/listings/',headers=h).json()==[]
assert client.get('/api/v1/profiles/1',headers=h).status_code==404
assert client.post('/api/v1/auth/phone-login',json={}).status_code in (404,405)
