import frappe


TASK_CUSTOM_FIELDS = [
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


def ensure_task_custom_fields():
	for spec in TASK_CUSTOM_FIELDS:
		if frappe.db.exists("Custom Field", {"dt": "Task", "fieldname": spec["fieldname"]}):
			continue
		doc = frappe.get_doc({"doctype": "Custom Field", "dt": "Task", **spec})
		doc.insert(ignore_permissions=True)
	frappe.db.commit()
