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

from unittest.mock import patch
import os
import time
from app.routers.google_login import AppCode
url = '/api/v1/auth/google'
os.environ.pop('GOOGLE_CLIENT_ID', None)
assert client.post(url+'/login', json={'credential':'bad'}).status_code == 503
cid='123456-abc.apps.googleusercontent.com'
os.environ['GOOGLE_CLIENT_ID']=cid
assert client.get(url+'/config').json()['client_id']==cid
assert client.post(url+'/login',json={'email':'real@example.org'}).status_code==422
payload={'credential':'test-credential'}
with patch('app.routers.google_login.id_token.verify_oauth2_token') as verify:
    verify.side_effect=ValueError()
    assert client.post(url+'/login',json=payload).status_code==401
    assert verify.call_args.kwargs['audience']==cid
    verify.side_effect=None
    claims={'sub':'abc','email':'new@example.org','email_verified':False}
    verify.return_value=claims
    assert client.post(url+'/login',json=payload).status_code==401
    claims['email_verified']=True
    def me(response):
        assert response.status_code==200,response.text
        return client.get('/api/v1/auth/me',headers={'Authorization':'Bearer '+response.json()['access_token']}).json()
    first=me(client.post(url+'/login',json=payload))
    assert first['email']==claims['email'] and not first['is_admin']
    assert me(client.post(url+'/login',json=payload))['id']==first['id']
    claims.update(sub='second',email=data['email'])
    assert client.post(url+'/login',json=payload).status_code==428
    assert client.post(url+'/login',json={**payload,'password':'bad'}).status_code==428
    assert me(client.post(url+'/login',json={**payload,'password':data['password']}))['email']==data['email']
    mobile=client.post(url+'/login',json={**payload,'mobile':True}).json()
    assert set(mobile)=={'code'}
    assert me(client.post(url+'/exchange',json=mobile))['email']==data['email']
    assert client.post(url+'/exchange',json=mobile).status_code==401
    expired=client.post(url+'/login',json={**payload,'mobile':True}).json()
    with SessionLocal() as db:
        db.query(AppCode).update({'expires':int(time.time())-1})
        db.commit()
    assert client.post(url+'/exchange',json=expired).status_code==401
