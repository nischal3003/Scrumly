import frappe
from frappe import _

from scrum_master.permissions import visible_projects


def execute(filters=None):
	filters = frappe._dict(filters or {})
	if filters.to_date < filters.from_date:
		frappe.throw(_("To Date cannot be before From Date."))
	conditions = {"date": ["between", [filters.from_date, filters.to_date]]}
	for field in ("project", "user", "status"):
		if filters.get(field):
			conditions[field] = filters[field]

	rows = frappe.get_all(
		"Scrum Time Log",
		filters=conditions,
		fields=["project", "user", "date", "task", "task_subject", "hours", "status", "approved_by", "description"],
		order_by="project asc, date asc, user asc",
		limit_page_length=0,
	)
	visible = visible_projects()
	if visible is not None:
		rows = [r for r in rows if r.user == frappe.session.user or r.project in visible]

	# Live names, looked up once each instead of per row.
	def lookup(doctype, names, field):
		names = list({n for n in names if n})
		if not names:
			return {}
		return dict(frappe.get_all(doctype, filters={"name": ["in", names]}, fields=["name", field], as_list=True, limit_page_length=0))

	projects = lookup("Project", [r.project for r in rows], "project_name")
	subjects = lookup("Task", [r.task for r in rows], "subject")
	users = lookup("User", [r.user for r in rows] + [r.approved_by for r in rows], "full_name")
	for row in rows:
		row.project_name = projects.get(row.project)
		row.member = users.get(row.user) or row.user
		row.task_subject = subjects.get(row.task) or row.task_subject
		row.approved_by_name = users.get(row.approved_by) or row.approved_by

	def column(fieldname, label, fieldtype="Data", width=150, options=None):
		return {"fieldname": fieldname, "label": label, "fieldtype": fieldtype, "width": width, "options": options}

	return [
		column("project", _("Project"), "Link", 120, "Project"),
		column("project_name", _("Project Name")),
		column("member", _("Member")),
		column("date", _("Date"), "Date", 110),
		column("task", _("Task"), "Link", 140, "Task"),
		column("task_subject", _("Task Subject"), width=220),
		column("hours", _("Hours"), "Float", 90),
		column("status", _("Status"), width=100),
		column("approved_by_name", _("Approved By")),
		column("description", _("Notes"), width=260),
	], rows
