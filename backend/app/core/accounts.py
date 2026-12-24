import os

RESERVED_ACCOUNTS = tuple(
    (name, f"{name}@helpup.com") for name in ("admin", "priyanshu", "alice", "rohan")
)


def has_admin_access(user_id):
    return str(user_id) in os.getenv("HELPUP_ADMIN_USER_IDS", "").split(",")
