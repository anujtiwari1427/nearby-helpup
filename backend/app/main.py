from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy import event, select, tuple_
from sqlalchemy.orm import with_loader_criteria
import os

from app.core.config import settings
from app.core.database import engine, Base, SessionLocal
from app.models.user import User
from app.models.listing import Listing, BarterOffer
from app.models.review import Review
from app.models.chat import Chat, Message
from app.models.community import Community, CommunityMember, CommunityChatChannel, CommunityChatMessage, CommunityPoll
from app.models.event import Event, EventRSVP
from app.core.accounts import RESERVED_ACCOUNTS

from app.routers import auth, listings, chat, profile, ai, admin, notifications, upload, communities, events

# Create tables
Base.metadata.create_all(bind=engine)

# Retire only exact legacy username/email pairs. Preserve stored records and
# never assume a particular user ID belongs to a sample account.
with engine.connect() as connection:
    retired_ids = tuple(connection.scalars(
        select(User.id).where(tuple_(User.username, User.email).in_(RESERVED_ACCOUNTS))
    ))

if retired_ids:
    filters = [
        with_loader_criteria(model, column.not_in(retired_ids), include_aliases=True)
        for model, column in [
            (User, User.id), (Listing, Listing.owner_id), (BarterOffer, BarterOffer.sender_id),
            (Review, Review.author_id), (Review, Review.target_id),
            (Chat, Chat.user1_id), (Chat, Chat.user2_id), (Message, Message.sender_id),
            (Community, Community.created_by), (CommunityMember, CommunityMember.user_id),
            (CommunityChatMessage, CommunityChatMessage.sender_id), (CommunityPoll, CommunityPoll.creator_id),
            (Event, Event.creator_id), (EventRSVP, EventRSVP.user_id),
        ]
    ]

    @event.listens_for(SessionLocal, "do_orm_execute")
    def hide_retired_accounts(query):
        if query.is_select and not query.is_column_load and not query.is_relationship_load:
            query.statement = query.statement.options(*filters)


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Hyperlocal Community Sharing Platform",
    version="1.0.0"
)

# CORS Setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files directory
os.makedirs("static/uploads", exist_ok=True)
app.mount("/static", StaticFiles(directory="static"), name="static")

# Include Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(listings.router, prefix=settings.API_V1_STR)
app.include_router(chat.router, prefix=settings.API_V1_STR)
app.include_router(profile.router, prefix=settings.API_V1_STR)
app.include_router(ai.router, prefix=settings.API_V1_STR)
app.include_router(admin.router, prefix=settings.API_V1_STR)
app.include_router(notifications.router, prefix=settings.API_V1_STR)
app.include_router(upload.router, prefix=settings.API_V1_STR)
app.include_router(communities.router, prefix=settings.API_V1_STR)
app.include_router(events.router, prefix=settings.API_V1_STR)

# Direct Single-Service Frontend SPA Serving
possible_dist_paths = [
    os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../frontend/dist")),
    os.path.abspath(os.path.join(os.path.dirname(__file__), "../../frontend/dist")),
    os.path.abspath(os.path.join(os.path.dirname(__file__), "../frontend/dist")),
    os.path.abspath("frontend/dist"),
    os.path.abspath("../frontend/dist"),
]

frontend_dist = None
for dist_path in possible_dist_paths:
    if os.path.exists(dist_path) and os.path.isdir(dist_path):
        frontend_dist = dist_path
        break

if frontend_dist:
    assets_dir = os.path.join(frontend_dist, "assets")
    if os.path.exists(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="frontend_assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path.startswith("static/"):
            return {"detail": "Not Found"}
        
        file_path = os.path.join(frontend_dist, full_path)
        if full_path and os.path.exists(file_path) and os.path.isfile(file_path):
            return FileResponse(file_path)
        
        return FileResponse(os.path.join(frontend_dist, "index.html"))
else:
    @app.get("/")
    def read_root():
        return {
            "status": "online",
            "project": "Nearby HelpUp API",
            "documentation": f"{settings.API_V1_STR}/docs"
        }

