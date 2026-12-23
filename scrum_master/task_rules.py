import frappe


def validate_sprint_project(doc, method=None):
	"""A task can only be in a sprint of its own project."""
	if not doc.get("custom_sprint"):
		return
	if not (doc.has_value_changed("custom_sprint") or doc.has_value_changed("project")):
		return
	project = frappe.db.get_value("Sprint", doc.custom_sprint, "project")
	if project and doc.project != project:
		frappe.throw(frappe._("This sprint belongs to another project ({0}).").format(project))
