import frappe


@frappe.whitelist(allow_guest=True)
def hello():
    frappe.db.commit()
    return "PING PONG"


@frappe.whitelist()
def force_delete_task(name):
    """
    Cascade-delete a Task and all its descendants, bypassing incoming link checks
    (e.g. depends_on rows, custom Link fields). Required because Frappe's standard
    delete blocks any task that's referenced from another doc.
    """
    if not name:
        frappe.throw(frappe._("name is required"))

    if not frappe.has_permission("Task", "delete"):
        frappe.throw(
            frappe._("Not permitted to delete Task"),
            frappe.PermissionError,
        )

    def collect(task_name, acc):
        children = frappe.get_all(
            "Task", filters={"parent_task": task_name}, pluck="name"
        )
        for c in children:
            collect(c, acc)
        acc.append(task_name)

    to_delete = []
    collect(name, to_delete)

    deleted = []
    for task_name in to_delete:
        try:
            doc = frappe.get_doc("Task", task_name)
            if doc.get("is_group"):
                doc.db_set("is_group", 0, update_modified=False)
            # Remove any depends_on rows that reference this task — otherwise
            # the referencing tasks fail validation on their next save.
            frappe.db.delete("Task Depends On", {"task": task_name})
            frappe.delete_doc("Task", task_name, force=True, ignore_permissions=False)
            deleted.append(task_name)
        except Exception as e:
            frappe.log_error(
                message=f"Failed to delete {task_name}: {e}", title="Force Delete Task"
            )
            raise

    frappe.db.commit()
    return {"deleted": deleted}


@frappe.whitelist()
def create_scrum_board(board_name, columns, project=None):
    """
    Create a Scrum Board with its columns in one call.
    `columns` is a list of dicts: [{column_id, label, color}, ...]
    """
    import json

    if isinstance(columns, str):
        columns = json.loads(columns)

    if not board_name or not (board_name or "").strip():
        frappe.throw(frappe._("Board name is required"))

    if not columns or not isinstance(columns, list):
        frappe.throw(frappe._("At least one column is required"))

    cleaned = []
    seen_ids = set()
    for c in columns:
        cid = (c.get("column_id") or "").strip()
        label = (c.get("label") or "").strip()
        color = (c.get("color") or "").strip() or None
        if not cid or not label:
            frappe.throw(frappe._("Each column needs an ID and a label"))
        if cid in seen_ids:
            frappe.throw(frappe._("Duplicate column ID: {0}").format(cid))
        seen_ids.add(cid)
        cleaned.append({"column_id": cid, "label": label, "color": color})

    doc = frappe.get_doc(
        {
            "doctype": "Scrum Board",
            "board_name": board_name.strip(),
            "project": project or None,
            "columns": cleaned,
        }
    )
    doc.insert(ignore_permissions=False)
    frappe.db.commit()
    return doc.as_dict()


def _clean_columns(columns):
    import json

    if isinstance(columns, str):
        columns = json.loads(columns)

    if not columns or not isinstance(columns, list):
        frappe.throw(frappe._("At least one column is required"))

    cleaned = []
    seen_ids = set()
    for c in columns:
        cid = (c.get("column_id") or "").strip()
        label = (c.get("label") or "").strip()
        color = (c.get("color") or "").strip() or None
        if not cid or not label:
            frappe.throw(frappe._("Each column needs an ID and a label"))
        if cid in seen_ids:
            frappe.throw(frappe._("Duplicate column ID: {0}").format(cid))
        seen_ids.add(cid)
        cleaned.append({"column_id": cid, "label": label, "color": color})
    return cleaned


@frappe.whitelist()
def update_scrum_board(name, board_name=None, project=None, columns=None):
    """Update an existing Scrum Board (rename, project, columns)."""
    if not name:
        frappe.throw(frappe._("name is required"))

    doc = frappe.get_doc("Scrum Board", name)

    new_name = (board_name or "").strip()
    rename_to = None
    if new_name and new_name != doc.board_name:
        rename_to = new_name

    if project is not None:
        doc.project = project or None

    if columns is not None:
        cleaned = _clean_columns(columns)
        doc.set("columns", [])
        for c in cleaned:
            doc.append("columns", c)

    if new_name:
        doc.board_name = new_name

    doc.save(ignore_permissions=False)

    if rename_to and rename_to != doc.name:
        frappe.rename_doc("Scrum Board", doc.name, rename_to, force=False)
        doc = frappe.get_doc("Scrum Board", rename_to)

    frappe.db.commit()
    return doc.as_dict()


@frappe.whitelist()
def delete_project(name):
    """Cascade-delete a Project: its Tasks, Sprints, Scrum Boards, then itself."""
    if not name:
        frappe.throw(frappe._("name is required"))

    if not frappe.has_permission("Project", "delete"):
        frappe.throw(frappe._("Not permitted to delete Project"), frappe.PermissionError)

    # Tasks first (deepest-leaf first so NestedSet stays sane)
    task_names = frappe.get_all("Task", filters={"project": name}, pluck="name")
    # Sort children before parents
    task_to_parent = {
        t["name"]: t["parent_task"]
        for t in frappe.get_all("Task", filters={"project": name}, fields=["name", "parent_task"])
    }
    def depth(n, seen=None):
        seen = seen or set()
        if n in seen: return 0
        seen.add(n)
        p = task_to_parent.get(n)
        return 0 if not p else 1 + depth(p, seen)
    for tname in sorted(task_names, key=depth, reverse=True):
        try:
            doc = frappe.get_doc("Task", tname)
            if doc.get("is_group"):
                doc.db_set("is_group", 0, update_modified=False)
            frappe.db.delete("Task Depends On", {"task": tname})
            frappe.delete_doc("Task", tname, force=True, ignore_permissions=False)
        except Exception as e:
            frappe.log_error(message=f"delete_project: failed task {tname}: {e}", title="Delete Project")

    # Sprints
    for sname in frappe.get_all("Sprint", filters={"project": name}, pluck="name"):
        try:
            frappe.delete_doc("Sprint", sname, force=True)
        except Exception as e:
            frappe.log_error(message=f"delete_project: failed sprint {sname}: {e}", title="Delete Project")

    # Scrum Boards scoped to this project
    for bname in frappe.get_all("Scrum Board", filters={"project": name}, pluck="name"):
        try:
            frappe.delete_doc("Scrum Board", bname, force=True)
        except Exception as e:
            frappe.log_error(message=f"delete_project: failed board {bname}: {e}", title="Delete Project")

    # Project itself
    frappe.delete_doc("Project", name, force=True)
    frappe.db.commit()
    return {"deleted": name, "task_count": len(task_names)}


@frappe.whitelist()
def delete_sprint(name):
    """Delete a Sprint and clear its association from any tasks."""
    if not name:
        frappe.throw(frappe._("name is required"))

    if not frappe.has_permission("Sprint", "delete"):
        frappe.throw(frappe._("Not permitted to delete Sprint"), frappe.PermissionError)

    frappe.db.set_value("Task", {"custom_sprint": name}, "custom_sprint", None)
    frappe.delete_doc("Sprint", name, force=True)
    frappe.db.commit()
    return {"deleted": name}


@frappe.whitelist()
def delete_scrum_board(name):
    """Delete a Scrum Board and clear its association from any tasks."""
    if not name:
        frappe.throw(frappe._("name is required"))

    if not frappe.has_permission("Scrum Board", "delete"):
        frappe.throw(frappe._("Not permitted to delete Scrum Board"), frappe.PermissionError)

    frappe.db.set_value("Task", {"custom_board": name}, "custom_board", None)
    frappe.db.set_value("Task", {"custom_board": name}, "custom_board_column", None)

    frappe.delete_doc("Scrum Board", name, force=True)
    frappe.db.commit()
    return {"deleted": name}
