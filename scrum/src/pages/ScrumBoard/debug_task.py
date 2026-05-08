import frappe

def create_test_task():
    try:
        doc = frappe.get_doc({
            "doctype": "Task",
            "subject": "System Test Task",
            "project": "Test Project",
            "status": "Open",
            "priority": "Medium",
            "type": "Story"
        })
        doc.insert()
        print(f"SUCCESS: Created task {doc.name}")
    except Exception as e:
        print(f"ERROR: {str(e)}")
        if hasattr(frappe, 'get_traceback'):
            print(frappe.get_traceback())

if __name__ == "__main__":
    frappe.connect(site="scrum")
    create_test_task()
    frappe.db.commit()
