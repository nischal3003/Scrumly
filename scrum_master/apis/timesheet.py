"""Time logging on tasks, stored as Scrum Time Log records (one per entry).

The Scrum roles have no direct access to the DocType, so every method here checks
access itself and then ignores DocType permissions.
"""

import json
from datetime import timedelta

import frappe
from frappe import _
from frappe.utils import add_days, cint, flt, get_datetime, getdate, now_datetime, today

from scrum_master.permissions import _is_admin, _user_in_project

LOG = "Scrum Time Log"
TIMER_KEY = "scrum_timer"


def _check_can_log(task):
	if not frappe.has_permission("Task", "write", doc=task):
		frappe.throw(_("Not permitted to log time on this Task"), frappe.PermissionError)


def _week_start(date):
	date = getdate(date)
	return date - timedelta(days=date.weekday())


def _add_log(task, date, hours, description):
	details = frappe.db.get_value("Task", task, ["subject", "project"], as_dict=True)
	frappe.get_doc(
		{
			"doctype": LOG,
			"task": task,
			"task_subject": details.subject,
			"project": details.project,
			"user": frappe.session.user,
			"user_name": frappe.utils.get_fullname(frappe.session.user),
			"date": date,
			"hours": hours,
			"description": (description or "").strip(),
			"status": "Draft",
		}
	).insert(ignore_permissions=True)


def _logs(filters):
	rows = frappe.get_all(
		LOG,
		filters=filters,
		fields=[
			"name", "task", "task_subject as subject", "project", "user", "user_name",
			"date", "hours", "description", "status",
		],
		order_by="date desc, creation desc",
		limit_page_length=0,
	)
	for row in rows:
		row.date = str(row.date)
		row.approved = row.status == "Approved"
		row.can_delete = not row.approved and row.user == frappe.session.user
	return rows


@frappe.whitelist()
def get_task_time(task):
	if not frappe.has_permission("Task", "read", doc=task):
		frappe.throw(_("Not permitted to view this Task"), frappe.PermissionError)
	logs = _logs({"task": task})
	return {
		"logs": logs,
		"total_hours": sum(flt(row.hours) for row in logs),
		"approved_hours": sum(flt(row.hours) for row in logs if row.approved),
		"can_log": bool(frappe.has_permission("Task", "write", doc=task)),
	}


@frappe.whitelist(methods=["POST"])
def log_time(task, date, hours, description=None):
	_check_can_log(task)
	hours = flt(hours)
	if not 0 < hours <= 24:
		frappe.throw(_("Hours must be more than 0 and at most 24."))
	# One day of slack for users whose time zone is ahead of the site's.
	if getdate(date) > getdate(add_days(today(), 1)):
		frappe.throw(_("You cannot log time for a future date."))
	_add_log(task, getdate(date), hours, description)


@frappe.whitelist(methods=["POST"])
def delete_time_log(name):
	log = frappe.db.get_value(LOG, name, ["user", "status"], as_dict=True)
	if not log:
		frappe.throw(_("This time entry no longer exists."))
	if log.user != frappe.session.user:
		frappe.throw(_("You can only delete your own time entries."), frappe.PermissionError)
	if log.status == "Approved":
		frappe.throw(_("Approved time cannot be deleted."))
	frappe.delete_doc(LOG, name, ignore_permissions=True)


def _read_timer():
	value = frappe.db.get_default(TIMER_KEY, parent=frappe.session.user)
	return json.loads(value) if value else None


def _clear_timer():
	frappe.defaults.clear_default(TIMER_KEY, parent=frappe.session.user)


@frappe.whitelist()
def get_timer():
	timer = _read_timer()
	if not timer:
		return None
	elapsed = (now_datetime() - get_datetime(timer["started"])).total_seconds()
	return {
		"task": timer["task"],
		"subject": frappe.db.get_value("Task", timer["task"], "subject"),
		"elapsed_seconds": max(cint(elapsed), 0),
	}


@frappe.whitelist(methods=["POST"])
def start_timer(task):
	_check_can_log(task)
	if _read_timer():
		frappe.throw(_("A timer is already running. Stop it first."))
	frappe.db.set_default(
		TIMER_KEY,
		json.dumps({"task": task, "started": str(now_datetime().replace(microsecond=0))}),
		parent=frappe.session.user,
	)


@frappe.whitelist(methods=["POST"])
def stop_timer(description=None):
	timer = _read_timer()
	if not timer:
		frappe.throw(_("No timer is running."))
	started = get_datetime(timer["started"])
	minutes = round((now_datetime() - started).total_seconds() / 60)
	if minutes > 24 * 60:
		frappe.throw(_("This timer has run for more than 24 hours. Discard it and enter the hours by hand."))
	if minutes >= 1:
		_check_can_log(timer["task"])
		_add_log(timer["task"], started.date(), minutes / 60, description)
	_clear_timer()
	return {"hours": minutes / 60 if minutes >= 1 else 0}


@frappe.whitelist(methods=["POST"])
def discard_timer():
	_clear_timer()


def _can_approve(log):
	"""Admins approve anything; a Scrum Master approves others' time on their projects."""
	user = frappe.session.user
	if _is_admin(user):
		return True
	return (
		log.user != user
		and "Scrum Master" in frappe.get_roles(user)
		and _user_in_project(user, log.project)
	)


@frappe.whitelist()
def get_my_week(date=None):
	start = _week_start(date or today())
	logs = _logs({"user": frappe.session.user, "date": ["between", [start, add_days(start, 6)]]})
	return {"week_start": str(start), "logs": logs}


@frappe.whitelist()
def get_pending_approvals():
	"""Draft entries the user may approve, grouped by person, week and project."""
	groups = {}
	for log in _logs({"status": "Draft"}):
		if not _can_approve(log):
			continue
		week = str(_week_start(log.date))
		key = f"{log.user}|{week}|{log.project or ''}"
		group = groups.setdefault(
			key,
			{
				"key": key,
				"user_name": log.user_name or log.user,
				"week_start": week,
				"project": log.project,
				"project_name": log.project and frappe.db.get_value("Project", log.project, "project_name"),
				"total_hours": 0,
				"logs": [],
			},
		)
		group["total_hours"] += flt(log.hours)
		group["logs"].append(log)
	return sorted(groups.values(), key=lambda g: (g["week_start"], g["user_name"]))


@frappe.whitelist(methods=["POST"])
def approve_time_logs(names):
	"""Approves exactly the entries the approver was shown."""
	names = frappe.parse_json(names)
	docs = [frappe.get_doc(LOG, name) for name in names]
	if not all(_can_approve(doc) for doc in docs):
		frappe.throw(_("Not permitted to approve this time"), frappe.PermissionError)
	tasks = set()
	for doc in docs:
		if doc.status != "Draft":
			continue
		doc.update({"status": "Approved", "approved_by": frappe.session.user, "approved_on": now_datetime()})
		doc.flags.approving = True
		doc.save(ignore_permissions=True)
		if doc.task:
			tasks.add(doc.task)
	for task in tasks:
		_update_actual_time(task)


def _update_actual_time(task):
	hours = frappe.get_all(LOG, filters={"task": task, "status": "Approved"}, pluck="hours")
	frappe.db.set_value("Task", task, "actual_time", sum(flt(h) for h in hours))


def unlink_task(doc, method=None):
	"""Keep the hours when a Task is deleted; the subject stays on each entry."""
	frappe.db.set_value(LOG, {"task": doc.name}, "task", None)


def unlink_project(project):
	frappe.db.set_value(LOG, {"project": project}, "project", None)
