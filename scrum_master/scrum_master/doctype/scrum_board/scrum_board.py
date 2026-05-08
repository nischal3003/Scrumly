import frappe
from frappe.model.document import Document


class ScrumBoard(Document):
	def validate(self):
		seen = set()
		for col in self.columns or []:
			cid = (col.column_id or "").strip()
			if not cid:
				frappe.throw(frappe._("Column ID is required for every column"))
			if cid in seen:
				frappe.throw(frappe._("Duplicate Column ID: {0}").format(cid))
			seen.add(cid)
