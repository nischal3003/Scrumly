import frappe


def fill_open_date(doc, method=None):
	"""Some sites make Open Date mandatory on Task. The Scrum screens do not ask for it."""
	if doc.meta.has_field("open_date") and not doc.get("open_date"):
		doc.open_date = doc.get("exp_start_date") or frappe.utils.today()


# Some sites hide the standard status and work from a custom task_status field.
TASK_STATUS_FROM_STATUS = {
	"Open": "Open",
	"Working": "Working",
	"Pending Review": "Working",
	"Completed": "Completed",
	"Cancelled": "Cancelled",
}
STATUS_FROM_TASK_STATUS = {
	"Open": "Open",
	"Working": "Working",
	"On Hold": "Open",
	"Deferred": "Open",
	"Completed": "Completed",
	"Cancelled": "Cancelled",
}


def sync_task_status(doc, method=None):
	"""Keep status and task_status in step. Whichever one was edited wins."""
	if doc.meta.has_field("task_status"):
		before = doc.get_doc_before_save()
		if before:
			from_desk = doc.task_status != before.get("task_status")
			from_app = doc.status != before.get("status")
		else:
			from_desk = doc.task_status not in (None, "", "Open")
			from_app = doc.status not in (None, "", "Open")

		if from_desk:
			doc.status = STATUS_FROM_TASK_STATUS.get(doc.task_status, doc.status)
		elif from_app:
			doc.task_status = TASK_STATUS_FROM_STATUS.get(doc.status, doc.task_status)

	if doc.status == "Completed" and not doc.get("completed_on"):
		doc.completed_on = frappe.utils.today()
	if doc.status == "Working" and doc.meta.has_field("started_on") and not doc.get("started_on"):
		doc.started_on = frappe.utils.today()


def validate_sprint_project(doc, method=None):
	"""A task can only be in a sprint of its own project."""
	if not doc.get("custom_sprint"):
		return
	if not (doc.has_value_changed("custom_sprint") or doc.has_value_changed("project")):
		return
	project = frappe.db.get_value("Sprint", doc.custom_sprint, "project")
	if project and doc.project != project:
		frappe.throw(frappe._("This sprint belongs to another project ({0}).").format(project))
