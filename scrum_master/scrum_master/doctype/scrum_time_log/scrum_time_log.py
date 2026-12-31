import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import flt

from scrum_master.permissions import is_time_manager

MAX_HOURS_PER_DAY = 24
WARN_HOURS_PER_DAY = 12


class ScrumTimeLog(Document):
	"""These rules also cover the desk and the REST API, not only the Scrum screens."""

	def validate(self):
		self.guard_user()
		self.guard_approval()
		self.set_from_task()
		self.check_hours()

	def guard_user(self):
		if is_time_manager():
			return
		before = self.get_doc_before_save()
		if self.user != frappe.session.user:
			frappe.throw(_("You can only log time against your own user."))
		if before and before.user != self.user:
			frappe.throw(_("The user on a time entry cannot be changed."))

	def guard_approval(self):
		# Set only by approve_time_logs, which stamps the approver on the server.
		if self.flags.approving:
			return
		before = self.get_doc_before_save()
		if before and before.status == "Approved":
			if not is_time_manager():
				frappe.throw(_("Approved time can only be changed by a Scrum Master."))
			# Otherwise a manager could raise their own hours after approval.
			if frappe.session.user in (before.user, self.user):
				frappe.throw(_("You cannot change your own approved time."))
			if self.status == "Approved":
				self.approved_by, self.approved_on = before.approved_by, before.approved_on
		elif self.status == "Approved":
			frappe.throw(_("Use Approve on the Timesheet page to approve time."))
		if self.status != "Approved":
			self.approved_by = self.approved_on = None

	def set_from_task(self):
		if self.is_new() and not self.task:
			frappe.throw(_("Task is required."))
		if self.task:
			task = frappe.db.get_value("Task", self.task, ["subject", "project"], as_dict=True)
			# Checked when the entry is made or repointed. Moving a task later keeps old entries as booked.
			if self.is_new() or self.has_value_changed("task") or self.has_value_changed("project"):
				if not self.flags.ignore_permissions and not frappe.has_permission("Task", "read", doc=self.task):
					frappe.throw(_("Not permitted to log time on this Task"), frappe.PermissionError)
				if not task.project:
					frappe.throw(_("Task {0} has no project, so time cannot be booked against it.").format(self.task))
				if self.project and self.project != task.project:
					frappe.throw(_("This task belongs to another project ({0}).").format(task.project))
				self.project = task.project
			self.task_subject = task.subject
		self.user_name = frappe.utils.get_fullname(self.user)

	def check_hours(self):
		if flt(self.hours) <= 0:
			frappe.throw(_("Hours must be more than 0."))
		others = frappe.get_all(
			"Scrum Time Log",
			filters={"user": self.user, "date": self.date, "name": ["!=", self.name or ""]},
			pluck="hours",
		)
		total = round(sum(flt(hours) for hours in others) + flt(self.hours), 2)
		if total > MAX_HOURS_PER_DAY:
			frappe.throw(_("That makes {0} hours on {1}. A day has at most 24.").format(total, self.date))
		if total > WARN_HOURS_PER_DAY and not self.flags.approving:
			frappe.msgprint(_("Heads up: {0} hours are now logged on {1}.").format(total, self.date))

	def on_update(self):
		self.update_actual_time()

	def on_trash(self):
		if self.status == "Approved":
			if not is_time_manager():
				frappe.throw(_("Approved time cannot be deleted."))
			self.update_actual_time(exclude=self.name)

	def update_actual_time(self, exclude=None):
		"""Task actual time is the sum of its approved entries."""
		before = self.get_doc_before_save()
		if not exclude and self.status != "Approved" and not (before and before.status == "Approved"):
			return
		for task in {self.task, before and before.task} - {None, ""}:
			filters = {"task": task, "status": "Approved"}
			if exclude:
				filters["name"] = ["!=", exclude]
			hours = frappe.get_all("Scrum Time Log", filters=filters, pluck="hours")
			frappe.db.set_value("Task", task, "actual_time", sum(flt(h) for h in hours))
