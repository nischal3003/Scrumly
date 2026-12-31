app_name = "scrum_master"
app_title = "Scrum Master"
app_publisher = "Octo"
app_description = "Scrum MAster"
app_email = "octo@gmail.com"
app_license = "agpl-3.0"

after_install = "scrum_master.setup.after_migrate"
after_migrate = ["scrum_master.setup.after_migrate"]

# Apps
# ------------------

required_apps = ["erpnext"]

# Desk top bar button that opens the Scrum app
app_include_js = "/assets/scrum_master/js/scrum_button.js"

# Each item in the list will be shown as an app in the apps page
# add_to_apps_screen = [
# 	{
# 		"name": "scrum_master",
# 		"logo": "/assets/scrum_master/logo.png",
# 		"title": "Scrum Master",
# 		"route": "/scrum_master",
# 		"has_permission": "scrum_master.api.permission.has_app_permission"
# 	}
# ]

# Includes in <head>
# ------------------

# include js, css files in header of desk.html
# app_include_css = "/assets/scrum_master/css/scrum_master.css"
# app_include_js = "/assets/scrum_master/js/scrum_master.js"

# include js, css files in header of web template
# web_include_css = "/assets/scrum_master/css/scrum_master.css"
# web_include_js = "/assets/scrum_master/js/scrum_master.js"

# include custom scss in every website theme (without file extension ".scss")
# website_theme_scss = "scrum_master/public/scss/website"

# include js, css files in header of web form
# webform_include_js = {"doctype": "public/js/doctype.js"}
# webform_include_css = {"doctype": "public/css/doctype.css"}

# include js in page
# page_js = {"page" : "public/js/file.js"}

# include js in doctype views
# doctype_js = {"doctype" : "public/js/doctype.js"}
# doctype_list_js = {"doctype" : "public/js/doctype_list.js"}
# doctype_tree_js = {"doctype" : "public/js/doctype_tree.js"}
# doctype_calendar_js = {"doctype" : "public/js/doctype_calendar.js"}

# Svg Icons
# ------------------
# include app icons in desk
# app_include_icons = "scrum_master/public/icons.svg"

# Home Pages
# ----------

# application home page (will override Website Settings)
# home_page = "login"

# website user home page (by Role)
# role_home_page = {
# 	"Role": "home_page"
# }

# Generators
# ----------

# automatically create page for each record of this doctype
# website_generators = ["Web Page"]

# Jinja
# ----------

# add methods and filters to jinja environment
# jinja = {
# 	"methods": "scrum_master.utils.jinja_methods",
# 	"filters": "scrum_master.utils.jinja_filters"
# }

# Installation
# ------------

# before_install = "scrum_master.install.before_install"
# after_install = "scrum_master.install.after_install"

# Uninstallation
# ------------

# before_uninstall = "scrum_master.uninstall.before_uninstall"
# after_uninstall = "scrum_master.uninstall.after_uninstall"

# Integration Setup
# ------------------
# To set up dependencies/integrations with other apps
# Name of the app being installed is passed as an argument

# before_app_install = "scrum_master.utils.before_app_install"
# after_app_install = "scrum_master.utils.after_app_install"

# Integration Cleanup
# -------------------
# To clean up dependencies/integrations with other apps
# Name of the app being uninstalled is passed as an argument

# before_app_uninstall = "scrum_master.utils.before_app_uninstall"
# after_app_uninstall = "scrum_master.utils.after_app_uninstall"

# Desk Notifications
# ------------------
# See frappe.core.notifications.get_notification_config

# notification_config = "scrum_master.notifications.get_notification_config"

# Permissions
# -----------
# Row-level visibility: users only see records tied to projects they're a
# member of (via Project User), assigned to them (via _assign), or that they
# own. System Manager / Projects Manager bypass.

permission_query_conditions = {
	"Project": "scrum_master.permissions.project_query",
	"Sprint": "scrum_master.permissions.sprint_query",
	"Scrum Board": "scrum_master.permissions.scrum_board_query",
	"Task": "scrum_master.permissions.task_query",
	"Scrum Time Log": "scrum_master.permissions.time_log_query",
}

has_permission = {
	"Project": "scrum_master.permissions.project_has_permission",
	"Sprint": "scrum_master.permissions.sprint_has_permission",
	"Scrum Board": "scrum_master.permissions.scrum_board_has_permission",
	"Task": "scrum_master.permissions.task_has_permission",
	"Scrum Time Log": "scrum_master.permissions.time_log_has_permission",
}

# DocType Class
# ---------------
# Override standard doctype classes

# override_doctype_class = {
# 	"ToDo": "custom_app.overrides.CustomToDo"
# }

# Document Events
# ---------------
# Hook on document methods and events

doc_events = {
	"Task": {"before_validate": [
			"scrum_master.task_rules.fill_open_date",
			"scrum_master.task_rules.sync_task_status",
		],
		"validate": [
			"scrum_master.permissions.check_project_membership",
			"scrum_master.task_rules.validate_sprint_project",
		],
		"on_trash": "scrum_master.apis.timesheet.unlink_task",},
	"Sprint": {"validate": "scrum_master.permissions.check_project_membership"},
	"Scrum Board": {"validate": "scrum_master.permissions.check_project_membership"},
}

# doc_events = {
# 	"*": {
# 		"on_update": "method",
# 		"on_cancel": "method",
# 		"on_trash": "method"
# 	}
# }

# Scheduled Tasks
# ---------------

# scheduler_events = {
# 	"all": [
# 		"scrum_master.tasks.all"
# 	],
# 	"daily": [
# 		"scrum_master.tasks.daily"
# 	],
# 	"hourly": [
# 		"scrum_master.tasks.hourly"
# 	],
# 	"weekly": [
# 		"scrum_master.tasks.weekly"
# 	],
# 	"monthly": [
# 		"scrum_master.tasks.monthly"
# 	],
# }

# Testing
# -------

# before_tests = "scrum_master.install.before_tests"

# Overriding Methods
# ------------------------------
#
# override_whitelisted_methods = {
# 	"frappe.desk.doctype.event.event.get_events": "scrum_master.event.get_events"
# }
#
# each overriding function accepts a `data` argument;
# generated from the base implementation of the doctype dashboard,
# along with any modifications made in other Frappe apps
# override_doctype_dashboards = {
# 	"Task": "scrum_master.task.get_dashboard_data"
# }

# exempt linked doctypes from being automatically cancelled
#
# auto_cancel_exempted_doctypes = ["Auto Repeat"]

# Ignore links to specified DocTypes when deleting documents
# -----------------------------------------------------------

# ignore_links_on_delete = ["Communication", "ToDo"]

# Request Events
# ----------------
# before_request = ["scrum_master.utils.before_request"]
# after_request = ["scrum_master.utils.after_request"]

# Job Events
# ----------
# before_job = ["scrum_master.utils.before_job"]
# after_job = ["scrum_master.utils.after_job"]

# User Data Protection
# --------------------

# user_data_fields = [
# 	{
# 		"doctype": "{doctype_1}",
# 		"filter_by": "{filter_by}",
# 		"redact_fields": ["{field_1}", "{field_2}"],
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_2}",
# 		"filter_by": "{filter_by}",
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_3}",
# 		"strict": False,
# 	},
# 	{
# 		"doctype": "{doctype_4}"
# 	}
# ]

# Authentication and authorization
# --------------------------------

# auth_hooks = [
# 	"scrum_master.auth.validate"
# ]

# Automatically update python controller files with type annotations for this app.
# export_python_type_annotations = True

# default_log_clearing_doctypes = {
# 	"Logging DocType Name": 30  # days to retain logs
# }

# Translation
# ------------
# List of apps whose translatable strings should be excluded from this app's translations.
# ignore_translatable_strings_from = []


website_route_rules = [{'from_route': '/scrum/<path:app_path>', 'to_route': 'scrum'},]