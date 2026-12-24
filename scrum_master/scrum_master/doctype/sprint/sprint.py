# Copyright (c) 2026, Octo and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import getdate, today

CLOSED_TASK_STATUSES = ("Completed", "Cancelled")


class Sprint(Document):
	def validate(self):
		if self.start_date and self.end_date and getdate(self.end_date) < getdate(self.start_date):
			frappe.throw(frappe._("End date cannot be before start date."))
		if self.status == "Active" and self.has_value_changed("status"):
			self.check_no_other_active_sprint()
			self.snapshot_committed_points()

		self.track_end_dates()

	def track_end_dates(self):
		"""Keeps the plan and the actual finish apart. end_date is never changed."""
		if self.status in ("Active", "Completed") and not self.planned_end_date:
			self.planned_end_date = self.end_date
		if self.status == "Completed" and self.has_value_changed("status"):
			self.actual_end_date = today()

	def on_update(self):
		if self.status == "Completed" and self.has_value_changed("status"):
			self.move_unfinished_tasks_to_backlog()

	def check_no_other_active_sprint(self):
		active = frappe.db.exists(
			"Sprint",
			{
				"project": self.project or ["is", "not set"],
				"status": "Active",
				"name": ["!=", self.name],
			},
		)
		if active:
			frappe.throw(
				frappe._("Sprint {0} is already active for this project. Complete it first.").format(active)
			)

	def snapshot_committed_points(self):
		points = frappe.get_all("Task", filters={"custom_sprint": self.name}, pluck="task_weight")
		self.committed_points_snapshot = sum(p or 0 for p in points)

	def move_unfinished_tasks_to_backlog(self):
		frappe.db.set_value(
			"Task",
			{"custom_sprint": self.name, "status": ["not in", CLOSED_TASK_STATUSES]},
			"custom_sprint",
			None,
		)
