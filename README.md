# BanghayLumina: Lesson Plan Review

**Developer:** Kyle John Maagad (BSIT-3B)

### The problem in my own words

Teachers at Sta. Lumina High School currently submit their weekly lesson plans using printed folders. This makes it difficult for the principal to monitor which teachers have submitted their lesson plans. Feedback written on paper can also get lost. BanghayLumina will provide an online platform where teachers can submit their lesson plans and the principal can review and monitor submissions more easily.

### Roles

| Role | What they can do |
|---|---|
| Principal | Manage teacher accounts, view all submitted lesson plans, provide review notes, approve or return lesson plans, and monitor teacher compliance. |
| Teacher | Log in, create and manage their own lesson plans, upload lesson plan files, and view review notes and submission status. |

### Resources (my database tables)

| Resource | Fields |
|---|---|
| Teachers | id, name, email, password, role, created_at |
| Lesson Plans | id, teacher_id, week, subject, file_path, status, submitted_at |
| Review Notes | id, lesson_plan_id, principal_id, note, created_at |

### Key feature

The system tracks each teacher's weekly lesson plan submissions and determines whether they are on time, late, or missing. The principal can also approve or return submitted lesson plans. PHP must enforce these rules on the server to prevent unauthorized users from changing statuses or accessing lesson plans that do not belong to them.

### Rules (who can do what)

- Only the principal can create, update, and delete teacher records.
- Teachers can create, view, update, and delete only their own lesson plans.
- Only the principal can approve or return submitted lesson plans.
- Teachers cannot approve or return their own lesson plans.
- Only authorized users can access the system's API functions based on their roles.
- The principal can view all teacher submissions and monitor weekly compliance.
- Only authorized users can manage review notes, and only the principal can provide official review decisions.