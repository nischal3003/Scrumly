import frappe
from frappe.permissions import add_permission, update_permission_property


TASK_TYPES = ("Story", "Epic", "Feedback", "Enhancement", "Change Request", "Idea")

TASK_CUSTOM_FIELDS = [
	# Not part of standard ERPNext; the board uses it for the assignee.
	{
		"fieldname": "employee",
		"label": "Employee",
		"fieldtype": "Link",
		"options": "Employee",
		"insert_after": "completed_on",
	},
	# Some sites already have this, and make it mandatory.
	{
		"fieldname": "open_date",
		"label": "Open Date",
		"fieldtype": "Date",
		"default": "Today",
		"insert_after": "exp_end_date",
	},
	{
		"fieldname": "custom_assignee",
		"label": "Assignee",
		"fieldtype": "Link",
		"options": "User",
		"insert_after": "employee",
	},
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
	ensure_task_types()
	ensure_scrum_roles()
	ensure_scrum_permissions()


def ensure_task_custom_fields():
	for spec in TASK_CUSTOM_FIELDS:
		# has_field also covers a field already built into this site's Task DocType.
		if frappe.get_meta("Task").has_field(spec["fieldname"]):
			continue
		doc = frappe.get_doc({"doctype": "Custom Field", "dt": "Task", **spec})
		doc.insert(ignore_permissions=True)
		if spec["fieldname"] == "custom_assignee":
			copy_employee_assignments()
	frappe.db.commit()


def copy_employee_assignments():
	"""Tasks assigned before the Assignee field existed used the Employee field."""
	frappe.db.sql(
		"""update `tabTask` t join `tabEmployee` e on e.name = t.employee
		set t.custom_assignee = e.user_id where ifnull(e.user_id, '') != ''"""
	)


def ensure_task_types():
	"""Task.type is a link, so each type offered in the UI needs a record."""
	for name in TASK_TYPES:
		if not frappe.db.exists("Task Type", name):
			frappe.get_doc({"doctype": "Task Type", "name": name}).insert(ignore_permissions=True)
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
