import frappe


def fill_open_date(doc, method=None):
	"""Some sites make Open Date mandatory on Task. The Scrum screens do not ask for it."""
	if doc.meta.has_field("open_date") and not doc.get("open_date"):
		doc.open_date = doc.get("exp_start_date") or frappe.utils.today()


def validate_sprint_project(doc, method=None):
	"""A task can only be in a sprint of its own project."""
	if not doc.get("custom_sprint"):
		return
	if not (doc.has_value_changed("custom_sprint") or doc.has_value_changed("project")):
		return
	project = frappe.db.get_value("Sprint", doc.custom_sprint, "project")
	if project and doc.project != project:
		frappe.throw(frappe._("This sprint belongs to another project ({0}).").format(project))
