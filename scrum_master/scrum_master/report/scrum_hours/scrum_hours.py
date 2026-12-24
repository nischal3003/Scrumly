import frappe
from frappe import _
from frappe.utils import flt, getdate

MATRIX, BY_PROJECT, ENTRIES = "Person by Project", "Project Totals", "All Entries"


def execute(filters=None):
	filters = frappe._dict(filters or {})
	if getdate(filters.to_date) < getdate(filters.from_date):
		frappe.throw(_("To Date cannot be before From Date."))

	conditions = {"date": ["between", [filters.from_date, filters.to_date]]}
	for field in ("project", "user"):
		if filters.get(field):
			conditions[field] = filters[field]
	if filters.get("approved_only"):
		conditions["status"] = "Approved"

	logs = frappe.get_all(
		"Scrum Time Log",
		filters=conditions,
		fields=["date", "user", "user_name", "project", "task", "task_subject", "hours", "description", "status"],
		order_by="date asc, user_name asc",
		limit_page_length=0,
	)
	projects = {p.name: p.project_name for p in frappe.get_all("Project", fields=["name", "project_name"])}
	for log in logs:
		log.project_name = projects.get(log.project) or log.project or _("No project")
		log.user_name = log.user_name or log.user

	view = filters.get("view") or MATRIX
	if view == ENTRIES:
		return entries(logs)
	if view == BY_PROJECT:
		return project_totals(logs)
	return matrix(logs)


def column(fieldname, label, fieldtype="Data", width=160, **extra):
	return {"fieldname": fieldname, "label": label, "fieldtype": fieldtype, "width": width, **extra}


def hours_column(fieldname, label):
	return column(fieldname, label, "Float", 130, precision=2)


def total(logs):
	return flt(sum(flt(log.hours) for log in logs), 2)


def matrix(logs):
	"""One row per person, one column per project."""
	names = sorted({log.project_name for log in logs})
	keys = {name: f"project_{i}" for i, name in enumerate(names)}
	columns = [column("person", _("Person"), width=200)]
	columns += [hours_column(keys[name], name) for name in names]
	columns.append(hours_column("total", _("Total")))

	people = {}
	for log in logs:
		people.setdefault(log.user, []).append(log)
	rows = []
	for mine in sorted(people.values(), key=lambda rows: rows[0].user_name):
		row = {"person": mine[0].user_name, "total": total(mine)}
		for name in names:
			row[keys[name]] = total([log for log in mine if log.project_name == name])
		rows.append(row)
	if rows:
		totals = {"person": _("Total"), "total": total(logs)}
		for name in names:
			totals[keys[name]] = total([log for log in logs if log.project_name == name])
		rows.append(totals)
	return columns, rows


def project_totals(logs):
	columns = [
		column("project", _("Project"), width=240),
		hours_column("approved", _("Approved")),
		hours_column("draft", _("Not Approved")),
		hours_column("total", _("Total")),
	]
	rows = []
	for name in sorted({log.project_name for log in logs}):
		mine = [log for log in logs if log.project_name == name]
		approved = total([log for log in mine if log.status == "Approved"])
		rows.append({"project": name, "approved": approved, "draft": flt(total(mine) - approved, 2), "total": total(mine)})
	if rows:
		rows.append(
			{"project": _("Total"), **{key: flt(sum(r[key] for r in rows), 2) for key in ("approved", "draft", "total")}}
		)
	return columns, rows


def entries(logs):
	columns = [
		column("date", _("Date"), "Date", 110),
		column("user_name", _("Person")),
		column("project_name", _("Project")),
		column("task", _("Task ID"), "Link", 150, options="Task"),
		column("task_subject", _("Task"), width=220),
		hours_column("hours", _("Hours")),
		column("status", _("Status"), width=100),
		column("description", _("Description"), width=300),
	]
	return columns, logs
