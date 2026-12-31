import frappe

SCRUM_ADMIN_ROLES = {"System Manager", "Projects Manager"}


TIME_MANAGER_ROLES = {"Scrum Master", "System Manager", "Projects Manager"}


def is_time_manager(user: str | None = None) -> bool:
    """May approve time and correct other people's entries."""
    return bool(TIME_MANAGER_ROLES.intersection(frappe.get_roles(user or frappe.session.user)))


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


def _own_projects(user: str) -> set:
    member = frappe.get_all("Project User", filters={"user": user, "parenttype": "Project"}, pluck="parent")
    owned = frappe.get_all("Project", filters={"owner": user}, pluck="name")
    return set(member) | set(owned)


def visible_projects(user: str | None = None) -> set | None:
    """Projects the user may access. None means every project."""
    user = user or frappe.session.user
    return None if _is_admin(user) else _own_projects(user)


def app_projects(user: str | None = None) -> set | None:
    """Projects shown in the Scrum screens. None means every project.

    Stricter than access: a System Manager keeps full access on the desk, but the
    Scrum screens show them only their own projects.
    """
    user = user or frappe.session.user
    if user == "Administrator" or "Projects Manager" in frappe.get_roles(user):
        return None
    return _own_projects(user)


def check_project_membership(doc, method=None):
    """You may only put a Task, Sprint or Scrum Board into one of your own projects.

    The has_permission checks below let owners through, and whoever is creating a
    record already owns it, so creating and moving are checked here.
    """
    if doc.flags.ignore_permissions or not doc.get("project"):
        return
    if not (doc.is_new() or doc.has_value_changed("project")):
        return
    visible = visible_projects()
    if visible is not None and doc.project not in visible:
        frappe.throw(frappe._("You are not a user of this project."), frappe.PermissionError)


def time_log_query(user: str | None = None) -> str:
    user = user or frappe.session.user
    if _is_admin(user):
        return ""
    u = frappe.db.escape(user)
    return (
        f"(`tabScrum Time Log`.`user` = {u} "
        f"or `tabScrum Time Log`.`project` in (select parent from `tabProject User` where user = {u}) "
        f"or `tabScrum Time Log`.`project` in (select name from `tabProject` where owner = {u}))"
    )


def time_log_has_permission(doc, ptype=None, user=None):
    """Your own entries, and other people's only on your projects."""
    user = user or frappe.session.user
    if _is_admin(user):
        return True
    project = doc.get("project") or (doc.get("task") and frappe.db.get_value("Task", doc.task, "project"))
    entries = [(doc.get("user"), project)]
    if not doc.is_new():
        # Also check what is stored, so an entry cannot be taken over by editing it.
        stored = frappe.db.get_value("Scrum Time Log", doc.name, ["user", "project"])
        if stored:
            entries.append(stored)
    visible = visible_projects(user)
    return all(owner == user or where in visible for owner, where in entries)


def project_query(user: str | None = None) -> str:
    user = user or frappe.session.user
    if _is_admin(user):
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
    if _is_admin(user):
        return ""
    return _project_scoped_query("Sprint", user)


def sprint_has_permission(doc, ptype=None, user=None):
    user = user or frappe.session.user
    if _is_admin(user):
        return True
    if doc.owner == user:
        return True
    return _user_in_project(user, doc.get("project"))


def scrum_board_query(user: str | None = None) -> str:
    user = user or frappe.session.user
    if _is_admin(user):
        return ""
    return _project_scoped_query("Scrum Board", user)


def scrum_board_has_permission(doc, ptype=None, user=None):
    user = user or frappe.session.user
    if _is_admin(user):
        return True
    if doc.owner == user:
        return True
    return _user_in_project(user, doc.get("project"))


def task_query(user: str | None = None) -> str:
    user = user or frappe.session.user
    if _is_admin(user):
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
    if doc.owner == user:
        return True
    if doc.get("custom_assignee") == user:
        return True
    assigned = doc.get("_assign") or ""
    if user and f'"{user}"' in assigned:
        return True
    return _user_in_project(user, doc.get("project"))
