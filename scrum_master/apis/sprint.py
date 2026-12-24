"""Start and complete sprints. Replaces the start_sprint and complete_sprint Server Scripts."""

import frappe
from frappe import _
from frappe.utils import cint

from scrum_master.permissions import _is_admin, _user_in_project
from scrum_master.scrum_master.doctype.sprint.sprint import CLOSED_TASK_STATUSES

BATCH_SIZE = 100


def _get_sprint(sprint_name):
	sprint = frappe.get_doc("Sprint", sprint_name)
	user = frappe.session.user
	allowed = _is_admin(user) or (
		"Scrum Master" in frappe.get_roles(user)
		and (sprint.owner == user or _user_in_project(user, sprint.project))
	)
	if not allowed:
		frappe.throw(_("Only a Scrum Master of this project can do that."), frappe.PermissionError)
	return sprint


@frappe.whitelist(methods=["POST"])
def start_sprint(sprint_name, start_date=None, end_date=None, goal=None):
	sprint = _get_sprint(sprint_name)
	if sprint.status in ("Active", "Completed"):
		frappe.throw(_("Sprint {0} is already {1}.").format(sprint.name, sprint.status))
	# Empty values keep what is stored.
	sprint.start_date = start_date or sprint.start_date
	sprint.end_date = end_date or sprint.end_date
	sprint.goal = goal or sprint.goal
	sprint.status = "Active"
	sprint.save()


@frappe.whitelist(methods=["POST"])
def complete_sprint(sprint_name, unfinished_task_action="Backlog", dry_run=0):
	sprint = _get_sprint(sprint_name)
	if sprint.status != "Active":
		frappe.throw(_("Only an active sprint can be completed."))
	if unfinished_task_action != "Backlog":
		frappe.throw(_("Unfinished tasks can only be moved to the Backlog."))

	tasks = frappe.get_all(
		"Task",
		filters={"custom_sprint": sprint.name, "status": ["not in", CLOSED_TASK_STATUSES]},
		pluck="name",
	)
	if cint(dry_run):
		return {"unfinished": len(tasks)}

	for start in range(0, len(tasks), BATCH_SIZE):
		batch = tasks[start : start + BATCH_SIZE]
		frappe.db.set_value("Task", {"name": ["in", batch]}, "custom_sprint", None)
		frappe.db.commit()
	sprint.status = "Completed"
	sprint.save()
	return {"unfinished": len(tasks)}
