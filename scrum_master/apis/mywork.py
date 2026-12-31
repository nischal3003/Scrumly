"""The simple "My Work" screen: add a task with its time, log time, mark done."""

import frappe
from frappe import _
from frappe.utils import cint, flt, today

from scrum_master.apis import timesheet
from scrum_master.apis.api import get_assignable_users
from scrum_master.permissions import is_time_manager

CLOSED = ("Completed", "Cancelled", "Template")
UPLOAD_FIELD = "files_or_code_been_uploaded_on_teams_or_github"


def assigned_tasks(user, open_task, fields):
	"""Every open task that is the user's, however it was given to them."""

	def find(filters, or_filters=None):
		return frappe.get_list(
			"Task",
			filters={**open_task, **filters},
			or_filters=or_filters,
			fields=fields,
			limit_page_length=0,
		)

	# The Assignee field, and Assign To on the desk form.
	found = find({}, [["custom_assignee", "=", user], ["_assign", "like", f'%"{user}"%']])
	# Tasks the user created and did not give to anyone.
	found += find({"owner": user, "custom_assignee": ["is", "not set"], "_assign": ["is", "not set"]})
	# The Employee field. Only those the user may also log time on.
	employees = frappe.get_all("Employee", filters={"user_id": user}, pluck="name")
	if employees and frappe.get_meta("Task").has_field("employee"):
		found += [
			task
			for task in find({"employee": ["in", employees]})
			if frappe.has_permission("Task", "write", doc=task.name)
		]
	return list({task.name: task for task in found}.values())


@frappe.whitelist()
def get_my_work():
	user = frappe.session.user
	projects = frappe.get_list(
		"Project",
		filters={"status": ["not in", ["Completed", "Cancelled"]]},
		fields=["name", "project_name"],
		order_by="project_name asc",
		limit_page_length=0,
	)
	names = {p.name: p.project_name for p in projects}
	closed_projects = set(
		frappe.get_all("Project", filters={"status": ["in", ["Completed", "Cancelled"]]}, pluck="name")
	)

	fields = ["name", "subject", "project", "status", "modified"]
	open_task = {"status": ["not in", CLOSED]}
	tasks = assigned_tasks(user, open_task, fields)
	tasks = sorted(
		(t for t in tasks if t.project not in closed_projects), key=lambda t: t.modified, reverse=True
	)
	for task in tasks:
		task.project_name = names.get(task.project) or task.project

	today_logs = frappe.get_all(
		timesheet.LOG,
		filters={"user": user, "date": today()},
		fields=["name", "project", "task_subject", "hours", "description"],
		order_by="creation desc",
		limit_page_length=0,
	)
	return {
		"user": user,
		"full_name": frappe.utils.get_fullname(user),
		"tasks": tasks,
		"projects": projects,
		"hours_today": sum(flt(log.hours) for log in today_logs),
		"today_logs": today_logs,
		"needs_upload_tick": frappe.get_meta("Task").has_field(UPLOAD_FIELD),
		"is_manager": is_time_manager(),
	}


@frappe.whitelist(methods=["POST"])
def add_task(project, subject, date=None, hours=None, description=None, details=None, assignee=None):
	"""Create a task, for the current user unless an assignee is given, and log time on it.

	details is the task's own description; description is the note on the time entry.

	If logging fails the request is rolled back, so no half-made task is left.
	"""
	subject = (subject or "").strip()
	if not subject:
		frappe.throw(_("Enter the task."))
	if not project:
		frappe.throw(_("Choose a project."))
	if not frappe.has_permission("Project", "read", doc=project):
		frappe.throw(_("You are not a user of this project."), frappe.PermissionError)
	assignee = assignee or frappe.session.user
	if assignee != frappe.session.user and assignee not in [u.name for u in get_assignable_users()]:
		frappe.throw(_("This person cannot be given tasks."))
	task = frappe.get_doc(
		{
			"doctype": "Task",
			"subject": subject,
			"description": (details or "").strip(),
			"project": project,
			"company": frappe.db.get_value("Project", project, "company"),
			"custom_assignee": assignee,
		}
	).insert()
	if flt(hours):
		timesheet.log_time(task.name, date or today(), hours, description)
	return task.name


@frappe.whitelist(methods=["POST"])
def complete_task(task, uploaded=0):
	doc = frappe.get_doc("Task", task)
	if doc.meta.has_field(UPLOAD_FIELD):
		if not cint(uploaded):
			frappe.throw(_("Upload the files or code to Teams or GitHub first."))
		doc.set(UPLOAD_FIELD, 1)
	doc.status = "Completed"
	doc.save()
