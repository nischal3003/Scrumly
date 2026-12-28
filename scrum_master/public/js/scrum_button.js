// Adds a button to the desk's top bar that opens the Scrum app.
$(document).on("app_ready", () => {
	const roles = [
		"Scrum Master",
		"Scrum Developer",
		"Scrum Viewer",
		"Projects Manager",
		"System Manager",
	];
	if (!roles.some((role) => frappe.user.has_role(role))) return;
	if (document.getElementById("scrum-board-button")) return;

	$(`<li class="nav-item d-flex align-items-center mr-2" id="scrum-board-button">
		<a class="btn btn-primary btn-sm" href="/scrum">${__("Scrum Board")}</a>
	</li>`).prependTo("header .navbar-collapse .navbar-nav");
});
