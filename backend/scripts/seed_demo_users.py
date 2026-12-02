"""Seed one demo user per canonical role so the role workspaces can be tested.

Usage:
    python -m scripts.seed_demo_users

Idempotent — skips a user that already exists and never resets a password that
is already set. The password is the same for every demo account and is meant
for local development only.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.models import Role, User
from app.auth.repository import create_user
from app.auth.security import hash_password
from app.core.db import get_engine

DEMO_PASSWORD = "Yashoda@2026"

DEMO_USERS = [
    ("owner@yashoda-demo.com", "Chetan Sonawane"),
    ("factory@yashoda-demo.com", "Factory Manager"),
    ("warehouse@yashoda-demo.com", "Warehouse Manager"),
    ("distributor@yashoda-demo.com", "Distributor Manager"),
    ("dealer@yashoda-demo.com", "Dealer Manager"),
    ("consumer@yashoda-demo.com", "Chetan Consumer"),
]


def seed_demo_users(session: Session) -> None:
    """Insert one active user per role if that email is not taken yet."""
    for email, full_name in DEMO_USERS:
        role_name = email.split("@")[0]
        if session.scalar(select(User).where(User.email == email)):
            print(f"  ✓ {role_name} (exists)")
            continue
        role = session.scalar(select(Role).where(Role.name == role_name))
        if role is None:
            print(f"  ! {role_name} skipped — role is missing, run seed_roles first")
            continue
        create_user(
            session,
            email=email,
            password_hash=hash_password(DEMO_PASSWORD),
            full_name=full_name,
            role_id=role.id,
        )
        print(f"  + {role_name} ({email})")
    session.commit()


if __name__ == "__main__":
    from sqlalchemy.orm import sessionmaker

    engine = get_engine()
    with sessionmaker(bind=engine)() as session:
        print("Seeding demo users …")
        seed_demo_users(session)
        print("Done.")
        print(f"  all demo accounts use the password: {DEMO_PASSWORD}")
