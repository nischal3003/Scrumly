import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import flt

APPROVAL_FIELDS = ("status", "approved_by", "approved_on")


class ScrumTimeLog(Document):
	"""These rules also cover the desk and the REST API, not only the Scrum screens."""

	def validate(self):
		self.guard_approval()
		self.set_from_task()
		self.check_hours()

	def guard_approval(self):
		# Set only by approve_time_logs.
		if self.flags.approving:
			return
		before = self.get_doc_before_save()
		if not before:
			if self.status != "Draft" or self.approved_by or self.approved_on:
				frappe.throw(_("A new time entry cannot already be approved."))
		elif before.status == "Approved":
			frappe.throw(_("Approved time cannot be changed."))
		elif any(self.has_value_changed(field) for field in APPROVAL_FIELDS):
			frappe.throw(_("Use Approve on the Timesheet page to approve time."))

	def set_from_task(self):
		if self.is_new() and not self.task:
			frappe.throw(_("Task is required."))
		if not self.task:
			# The task was deleted; the stored subject and project remain.
			return
		task = frappe.db.get_value("Task", self.task, ["subject", "project"], as_dict=True)
		self.task_subject, self.project = task.subject, task.project
		self.user_name = frappe.utils.get_fullname(self.user)

	def check_hours(self):
		if flt(self.hours) <= 0:
			frappe.throw(_("Hours must be more than 0."))
		others = frappe.get_all(
			"Scrum Time Log",
			filters={"user": self.user, "date": self.date, "name": ["!=", self.name or ""]},
			pluck="hours",
		)
		total = sum(flt(hours) for hours in others) + flt(self.hours)
		if total > 24.001:
			frappe.throw(_("That makes {0} hours on {1}. A day has at most 24.").format(round(total, 2), self.date))

	def on_trash(self):
		if self.status == "Approved" and self.task:
			hours = frappe.get_all(
				"Scrum Time Log",
				filters={"task": self.task, "status": "Approved", "name": ["!=", self.name]},
				pluck="hours",
			)
			frappe.db.set_value("Task", self.task, "actual_time", sum(flt(h) for h in hours))
