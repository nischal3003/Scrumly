import frappe


def execute():
	"""Turn the old Scrum User role into Scrum Developer, keeping its users."""
	if not frappe.db.exists("Role", "Scrum User") or frappe.db.exists("Role", "Scrum Developer"):
		return
	frappe.rename_doc("Role", "Scrum User", "Scrum Developer", force=True)
	# Drop the old full-access rows; after_migrate adds the Developer ones.
	frappe.db.delete("Custom DocPerm", {"role": "Scrum Developer"})
	frappe.clear_cache()
