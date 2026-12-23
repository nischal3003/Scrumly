import frappe
from frappe.permissions import add_permission, update_permission_property


TASK_CUSTOM_FIELDS = [
	{
		"fieldname": "custom_sprint",
		"label": "Sprint",
		"fieldtype": "Link",
		"options": "Sprint",
		"insert_after": "project",
	},
	{
		"fieldname": "custom_added_to_sprint_at",
		"label": "Added to Sprint At",
		"fieldtype": "Datetime",
		"insert_after": "custom_sprint",
	},
	{
		"fieldname": "custom_board",
		"label": "Scrum Board",
		"fieldtype": "Link",
		"options": "Scrum Board",
		"insert_after": "custom_sprint",
	},
	{
		"fieldname": "custom_board_column",
		"label": "Board Column",
		"fieldtype": "Data",
		"insert_after": "custom_board",
	},
]


def after_migrate():
	ensure_task_custom_fields()
	ensure_scrum_roles()
	ensure_scrum_permissions()


def ensure_task_custom_fields():
	for spec in TASK_CUSTOM_FIELDS:
		if frappe.db.exists("Custom Field", {"dt": "Task", "fieldname": spec["fieldname"]}):
			continue
		doc = frappe.get_doc({"doctype": "Custom Field", "dt": "Task", **spec})
		doc.insert(ignore_permissions=True)
	frappe.db.commit()


SCRUM_ROLES = ("Scrum Master", "Scrum Developer", "Scrum Viewer")

# Task and Project belong to ERPNext, so their permissions are granted here.
# Sprint and Scrum Board carry theirs in their own DocType JSON.
ROLE_PERMISSIONS = {
	"Scrum Master": {"Project": ("write", "create", "delete"), "Task": ("write", "create", "delete")},
	"Scrum Developer": {"Project": (), "Task": ("write", "create")},
	"Scrum Viewer": {"Project": (), "Task": ()},
}


def ensure_scrum_roles():
	for role in SCRUM_ROLES:
		if not frappe.db.exists("Role", role):
			frappe.get_doc({"doctype": "Role", "role_name": role, "desk_access": 1}).insert(
				ignore_permissions=True
			)
	frappe.db.commit()


def ensure_scrum_permissions():
	"""Which records a user sees is still limited by scrum_master.permissions.
	Existing rows are left alone, so changes made in Role Permission Manager survive."""
	for role, doctypes in ROLE_PERMISSIONS.items():
		for doctype, granted in doctypes.items():
			if frappe.db.exists("Custom DocPerm", {"parent": doctype, "role": role, "permlevel": 0}):
				continue
			add_permission(doctype, role, 0)
			for ptype in ("write", "create", "delete"):
				update_permission_property(doctype, role, 0, ptype, int(ptype in granted))
