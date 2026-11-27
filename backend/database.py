import os
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

load_dotenv()

# Database URL from environment (NeonDB / PostgreSQL / Render)
raw_db_url = os.getenv("DATABASE_URL", "")

# NeonDB and Render provide URLs starting with postgres:// or postgresql://
# SQLAlchemy 2.0 with psycopg requires postgresql+psycopg:// or postgresql://
if raw_db_url.startswith("postgres://"):
    raw_db_url = raw_db_url.replace("postgres://", "postgresql://", 1)

PG_URL = raw_db_url or "postgresql+psycopg://postgres:Sirija2004@localhost:5432/attendance-management"
FALLBACK_SQLITE_URL = "sqlite:///./attendance_management.db"

def get_engine():
    db_url = PG_URL
    try:
        if "postgresql" in db_url:
            # Connect to PostgreSQL / NeonDB with SSL support
            connect_args = {}
            if "neon.tech" in db_url or "sslmode" in db_url:
                connect_args = {"sslmode": "require"}
            eng = create_engine(db_url, connect_args=connect_args)
            with eng.connect() as conn:
                print(f"[DB] Successfully connected to PostgreSQL: {db_url.split('@')[-1]}")
            return eng, "postgresql"
    except Exception as e:
        print(f"[DB Notice] Could not connect to PostgreSQL ({e}).")
        print(f"[DB Notice] Falling back to local SQLite for continuous operation until PostgreSQL service is started.")
    
    eng = create_engine(FALLBACK_SQLITE_URL, connect_args={"check_same_thread": False})
    print(f"[DB] Using database: {FALLBACK_SQLITE_URL}")
    return eng, "sqlite"

engine, DB_DIALECT = get_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
