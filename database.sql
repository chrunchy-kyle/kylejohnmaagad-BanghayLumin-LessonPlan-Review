
-- ============================================================
-- BANGHAYLUMINA: LESSON PLAN REVIEW
-- Developer: Kyle John Maagad (BSIT-3B)
-- Users: Principal, Teacher
-- ============================================================


-- PART 2: TEACHERS TABLE

CREATE TABLE teachers (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('principal', 'teacher') NOT NULL,
    profile_image VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- PART 3: LESSON PLANS TABLE

CREATE TABLE lesson_plans (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    teacher_id INT UNSIGNED NOT NULL,
    week VARCHAR(50) NOT NULL,
    subject VARCHAR(100) NOT NULL,
    file_path VARCHAR(255) NOT NULL,
    status ENUM('submitted', 'approved', 'returned')
        NOT NULL DEFAULT 'submitted',
    due_at DATETIME NOT NULL,
    submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_lesson_plans_teacher (teacher_id),
    INDEX idx_lesson_plans_week (week),
    INDEX idx_lesson_plans_status (status),

    CONSTRAINT fk_lesson_plans_teacher
        FOREIGN KEY (teacher_id)
        REFERENCES teachers(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- PART 4: REVIEW NOTES TABLE

CREATE TABLE review_notes (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    lesson_plan_id INT UNSIGNED NOT NULL,
    principal_id INT UNSIGNED NOT NULL,
    note TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_review_notes_lesson_plan (lesson_plan_id),
    INDEX idx_review_notes_principal (principal_id),

    CONSTRAINT fk_review_notes_lesson_plan
        FOREIGN KEY (lesson_plan_id)
        REFERENCES lesson_plans(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_review_notes_principal
        FOREIGN KEY (principal_id)
        REFERENCES teachers(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- PART 5: SYSTEM SETTINGS TABLE

CREATE TABLE app_settings (
    setting_key VARCHAR(100) PRIMARY KEY,
    setting_value VARCHAR(255) DEFAULT NULL,
    updated_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- PART 6: TEACHER AND PRINCIPAL ACCOUNTS
-- Existing bcrypt password hashes are preserved.
-- Profile images start empty.

INSERT INTO teachers
    (id, name, email, password, role, profile_image)
VALUES
(
    1,
    'Rodrigo Dela Cruz',
    'rodrigo@banghaylumina.test',
    '$2y$12$vMynaVI1cv7GujVi0/xh4ue9gnzAbnduu9tux3UxxOP3Op/xY.bby',
    'principal',
    NULL
),
(
    2,
    'Junrey Mendez',
    'junrey@banghaylumina.test',
    '$2y$10$PdfXUiAYA8P9yqxwmkNYwO//tfxmKd14CwNMK8EZSu37eJd12IIwy',
    'teacher',
    NULL
),
(
    3,
    'Marites Abad',
    'marites@banghaylumina.test',
    '$2y$12$J6ku17l.MCrvGES.lgqNXOMTnwcTQrb7mcUYybPxIBhXf/ovfqucO',
    'teacher',
    NULL
);


INSERT INTO lesson_plans (
    teacher_id,
    week,
    subject,
    file_path,
    status,
    due_at
)
SELECT
    id,
    'December 7–11, 2026',
    'Information and Communication Technology',
    'uploads/sample-lesson-plan.pdf',
    'submitted',
    '2026-12-07 23:59:00'
FROM teachers
WHERE email = 'junrey@banghaylumina.test'
AND role = 'teacher'
LIMIT 1;


-- PART 7: START WITH EMPTY LESSON PLANS,
-- REVIEW NOTES, AND SYSTEM AVATAR.
-- New records and uploads can be created through the application.

-- ============================================================
-- END OF DATABASE.SQL
-- ============================================================
