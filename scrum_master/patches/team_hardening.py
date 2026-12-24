"""Change tracking on Task, no Task delete for Projects User, old sprint Server Scripts off.

Preview without writing:
    bench --site <site> execute scrum_master.patches.team_hardening.execute --kwargs "{'dry_run': 1}"
"""

import frappe
from frappe.permissions import update_permission_property


def execute(dry_run=0):
	def step(message, action):
		print(("DRY RUN: " if dry_run else "") + message)
		if not dry_run:
			action()

	step(
		"Turn on change tracking for Task",
		lambda: frappe.make_property_setter(
			{"doctype": "Task", "doctype_or_field": "DocType", "property": "track_changes",
			 "property_type": "Check", "value": 1},
			is_system_generated=False,
		),
	)
	if any(p.role == "Projects User" and p.permlevel == 0 and p.delete for p in frappe.get_meta("Task").permissions):
		step(
			"Remove Task delete from Projects User",
			lambda: update_permission_property("Task", "Projects User", 0, "delete", 0),
		)
	for name in ("start_sprint", "complete_sprint"):
		if frappe.db.exists("Server Script", {"name": name, "disabled": 0}):
			step(
				f"Disable Server Script {name}",
				lambda name=name: frappe.db.set_value("Server Script", name, "disabled", 1),
			)
