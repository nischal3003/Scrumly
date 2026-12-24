import frappe

SCRUM_ADMIN_ROLES = {"System Manager", "Projects Manager"}


TIME_MANAGER_ROLES = {"Scrum Master", "System Manager", "Projects Manager"}


def is_time_manager(user: str | None = None) -> bool:
    """May approve time and correct other people's entries."""
    return bool(TIME_MANAGER_ROLES.intersection(frappe.get_roles(user or frappe.session.user)))


SCRUM_ROLES = {"Scrum Master", "Scrum Developer", "Scrum Viewer"}
READ_TYPES = (None, "read", "select", "report", "export", "print", "email")


def _sees_all(user: str) -> bool:
    """Scrum roles view every project. Changes still need project membership."""
    return bool(SCRUM_ROLES.intersection(frappe.get_roles(user)))


def _is_admin(user: str) -> bool:
    if user == "Administrator":
        return True
    return bool(SCRUM_ADMIN_ROLES.intersection(frappe.get_roles(user)))


def _user_in_project(user: str, project: str | None) -> bool:
    if not project:
        return False
    return bool(
        frappe.db.exists("Project User", {"parent": project, "user": user})
    )


def project_query(user: str | None = None) -> str:
    user = user or frappe.session.user
    if _is_admin(user) or _sees_all(user):
        return ""
    u = frappe.db.escape(user)
    return (
        f"(`tabProject`.`name` in (select parent from `tabProject User` where user = {u}) "
        f"or `tabProject`.`owner` = {u})"
    )


def project_has_permission(doc, ptype=None, user=None):
    user = user or frappe.session.user
    if _is_admin(user):
        return True
    if ptype in READ_TYPES and _sees_all(user):
        return True
    if doc.owner == user:
        return True
    if ptype == "delete":
        return False
    return any((row.user == user) for row in (doc.get("users") or []))


def _project_scoped_query(doctype: str, user: str) -> str:
    u = frappe.db.escape(user)
    return (
        f"(`tab{doctype}`.`project` in (select parent from `tabProject User` where user = {u}) "
        f"or `tab{doctype}`.`owner` = {u})"
    )


def sprint_query(user: str | None = None) -> str:
    user = user or frappe.session.user
    if _is_admin(user) or _sees_all(user):
        return ""
    return _project_scoped_query("Sprint", user)


def sprint_has_permission(doc, ptype=None, user=None):
    user = user or frappe.session.user
    if _is_admin(user):
        return True
    if ptype in READ_TYPES and _sees_all(user):
        return True
    if doc.owner == user:
        return True
    return _user_in_project(user, doc.get("project"))


def scrum_board_query(user: str | None = None) -> str:
    user = user or frappe.session.user
    if _is_admin(user) or _sees_all(user):
        return ""
    return _project_scoped_query("Scrum Board", user)


def scrum_board_has_permission(doc, ptype=None, user=None):
    user = user or frappe.session.user
    if _is_admin(user):
        return True
    if ptype in READ_TYPES and _sees_all(user):
        return True
    if doc.owner == user:
        return True
    return _user_in_project(user, doc.get("project"))


def task_query(user: str | None = None) -> str:
    user = user or frappe.session.user
    if _is_admin(user) or _sees_all(user):
        return ""
    u = frappe.db.escape(user)
    assign_pat = frappe.db.escape(f'%"{user}"%')
    return (
        f"(`tabTask`.`_assign` like {assign_pat} "
        f"or `tabTask`.`custom_assignee` = {u} "
        f"or `tabTask`.`project` in (select parent from `tabProject User` where user = {u}) "
        f"or `tabTask`.`owner` = {u})"
    )


def task_has_permission(doc, ptype=None, user=None):
    user = user or frappe.session.user
    if _is_admin(user):
        return True
    if ptype in READ_TYPES and _sees_all(user):
        return True
    if doc.owner == user:
        return True
    if doc.get("custom_assignee") == user:
        return True
    assigned = doc.get("_assign") or ""
    if user and f'"{user}"' in assigned:
        return True
    return _user_in_project(user, doc.get("project"))
