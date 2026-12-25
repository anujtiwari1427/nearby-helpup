"""Google Identity Services and one-time sign-in for the Android WebView."""
import hashlib
import os
import re
import secrets
import time

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.responses import RedirectResponse
from google.auth.exceptions import GoogleAuthError, TransportError
from google.auth.transport.requests import Request
from google.oauth2 import id_token
from pydantic import BaseModel, Field
from sqlalchemy import Column, ForeignKey, Integer, String, delete, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.accounts import RESERVED_ACCOUNTS
from app.core.database import Base, get_db
from app.core.security import create_access_token, get_password_hash, verify_password
from app.models.user import User
from app.schemas.all_schemas import Token

router = APIRouter(prefix="/google", tags=["auth"])


class GoogleIdentity(Base):
    __tablename__ = "google_identities"
    subject = Column(String(255), primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)


class AppCode(Base):
    __tablename__ = "google_app_codes"
    digest = Column(String(64), primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    expires = Column(Integer, nullable=False, index=True)


class Login(BaseModel):
    credential: str = Field(min_length=1, max_length=16384)
    password: str | None = None
    mobile: bool = False


class Exchange(BaseModel):
    code: str = Field(min_length=16, max_length=16)


def client_id():
    # Manual Render deployments may not inherit the Blueprint environment.
    production = os.getenv("RENDER_EXTERNAL_HOSTNAME") == "nearby-helpup-backend-pq3w.onrender.com"
    default = "401820413933-mi81nriei4p8rrhrc63vh5hvkukasl48.apps.googleusercontent.com" if production else ""
    value = os.getenv("GOOGLE_CLIENT_ID", default).strip()
    return value if re.fullmatch(r"[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com", value) else None


@router.get("/config")
def config(response: Response):
    response.headers["Cache-Control"] = "no-store"
    return {"client_id": client_id()}


@router.get("/browser")
def browser():
    return RedirectResponse("https://nearby-helpup-chi.vercel.app/login?mobile=1", status_code=302)


def resolve_user(db, claims, password):
    subject = claims.get("sub")
    email = (claims.get("email") or "").strip().lower()
    if not subject or not email or claims.get("email_verified") is not True:
        raise HTTPException(401, "Use a verified Google email address.")
    if any(email == address for _, address in RESERVED_ACCOUNTS):
        raise HTTPException(403, "This account is unavailable.")
    identity = db.get(GoogleIdentity, subject)
    if identity:
        user = db.query(User).filter(User.id == identity.user_id).first()
        if not user:
            raise HTTPException(403, "This account is unavailable.")
        return user

    matches = db.query(User).filter(func.lower(User.email) == email).limit(2).all()
    if matches:
        if len(matches) != 1 or db.query(GoogleIdentity).filter_by(user_id=matches[0].id).first():
            raise HTTPException(409, "Please use your original sign-in method.")
        user = matches[0]
        if not password or not verify_password(password, user.hashed_password):
            raise HTTPException(428, "Enter your existing Nearby HelpUp password to link this Google account.")
    else:
        username = "neighbor_" + secrets.token_hex(6)
        user = User(email=email, username=username, name=claims.get("name") or username,
                    profile_photo=claims.get("picture") or "",
                    hashed_password=get_password_hash(secrets.token_urlsafe(40)))
        db.add(user)
        db.flush()
    db.add(GoogleIdentity(subject=subject, user_id=user.id))
    return user


def digest(code):
    return hashlib.sha256(code.encode("ascii")).hexdigest()


@router.post("/login")
def login(body: Login, response: Response, db: Session = Depends(get_db)):
    response.headers["Cache-Control"] = "no-store"
    audience = client_id()
    if not audience:
        raise HTTPException(503, "Google sign-in is not configured.")
    try:
        claims = id_token.verify_oauth2_token(body.credential, Request(), audience=audience)
    except TransportError:
        raise HTTPException(503, "Google is unavailable. Please retry.")
    except (ValueError, GoogleAuthError):
        raise HTTPException(401, "Google sign-in expired or failed. Please retry.")
    try:
        user = resolve_user(db, claims, body.password)
        if body.mobile:
            now = int(time.time())
            db.execute(delete(AppCode).where(AppCode.expires <= now))
            code = secrets.token_hex(8)
            db.add(AppCode(digest=digest(code), user_id=user.id, expires=now + 120))
            result = {"code": code}
        else:
            result = {"access_token": create_access_token(subject=user.id), "token_type": "bearer"}
        db.commit()
        return result
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Account changed. Please sign in again.")


@router.post("/exchange", response_model=Token)
def exchange(body: Exchange, response: Response, db: Session = Depends(get_db)):
    response.headers["Cache-Control"] = "no-store"
    invalid = HTTPException(401, "Code expired or invalid. Request another code.")
    if not re.fullmatch("[a-f0-9]{16}", body.code):
        raise invalid
    key = digest(body.code)
    entry = db.get(AppCode, key)
    if not entry:
        raise invalid
    user_id = entry.user_id
    removed = db.execute(delete(AppCode).where(AppCode.digest == key, AppCode.expires > int(time.time())))
    if removed.rowcount != 1 or not db.query(User).filter(User.id == user_id).first():
        db.rollback()
        raise invalid
    db.commit()
    return {"access_token": create_access_token(subject=user_id), "token_type": "bearer"}
