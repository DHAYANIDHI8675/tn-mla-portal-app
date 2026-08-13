from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.auth import hash_admin_password
from app.db.session import Base, SessionLocal, engine
from app.models import AdminAccount
from app.routers import admin, careers, collectors, constituencies, dashboard, districts, investments, wards

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Creates the admin audit/contact tables on an existing installation while
    # leaving all existing public records untouched.
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        account = db.query(AdminAccount).order_by(AdminAccount.id).first()
        if not account:
            salt, password_hash = hash_admin_password(settings.admin_password)
            db.add(
                AdminAccount(
                    display_name=settings.admin_name,
                    email=settings.admin_email.strip().casefold(),
                    password_salt=salt,
                    password_hash=password_hash,
                    token_version=1,
                )
            )
            db.commit()
    finally:
        db.close()
    yield

app = FastAPI(
    title="TN MLA Portal API",
    description="Public directory API for all 234 Tamil Nadu Legislative Assembly constituencies.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(districts.router)
app.include_router(constituencies.router)
app.include_router(wards.router)
app.include_router(dashboard.router)
app.include_router(collectors.router)
app.include_router(investments.router)
app.include_router(careers.router)
app.include_router(admin.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok"}
