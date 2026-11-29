
-- ============================================================
-- BANGHAYLUMINA: LESSON PLAN REVIEW
-- ACTIVITY #3: FROM README TO TABLES
-- Developer: Kyle John Maagad (BSIT-3B)
-- Users: Principal, Teacher
--
-- IMPORTANT:
-- Do not add CREATE DATABASE or USE statements.
-- The server selects the database automatically.
-- This script resets and recreates the project tables.
-- ============================================================


-- PART 1: DROP EXISTING TABLES

DROP TABLE IF EXISTS review_notes;
DROP TABLE IF EXISTS lesson_plans;
DROP TABLE IF EXISTS teachers;


-- PART 2: CREATE TEACHERS TABLE

CREATE TABLE teachers (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('principal', 'teacher') NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- PART 3: CREATE LESSON PLANS TABLE

CREATE TABLE lesson_plans (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    teacher_id INT UNSIGNED NOT NULL,
    week VARCHAR(50) NOT NULL,
    subject VARCHAR(100) NOT NULL,
    file_path VARCHAR(255) NOT NULL,

    status ENUM('submitted', 'approved', 'returned')
        NOT NULL DEFAULT 'submitted',

    due_at DATETIME NOT NULL,

    submitted_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_lesson_plans_teacher (teacher_id),
    INDEX idx_lesson_plans_week (week),
    INDEX idx_lesson_plans_status (status),

    CONSTRAINT fk_lesson_plans_teacher
        FOREIGN KEY (teacher_id)
        REFERENCES teachers(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- PART 4: CREATE REVIEW NOTES TABLE

CREATE TABLE review_notes (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    lesson_plan_id INT UNSIGNED NOT NULL,
    principal_id INT UNSIGNED NOT NULL,
    note TEXT NOT NULL,

    created_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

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


-- PART 5: INSERT SAMPLE TEACHERS AND PRINCIPAL
--
-- Demo passwords:
-- Principal: Lando@123
-- Teacher 1: Junrey@123
-- Teacher 2: Marites@123
--
-- Passwords use bcrypt hashing.

INSERT INTO teachers
    (id, name, email, password, role)
VALUES
(
    1,
    'Rodrigo Dela Cruz',
    'rodrigo@banghaylumina.test',
    '$2y$12$vMynaVI1cv7GujVi0/xh4ue9gnzAbnduu9tux3UxxOP3Op/xY.bby',
    'principal'
),
(
    2,
    'Junrey Mendez',
    'junrey@banghaylumina.test',
    '$2y$12$SYW4NgK99rAo7vG7vn3k4uZmRrY4.PLZXBPK5hN2upoAtt/dOHAGa',
    'teacher'
),
(
    3,
    'Marites Abad',
    'marites@banghaylumina.test',
    '$2y$12$J6ku17l.MCrvGES.lgqNXOMTnwcTQrb7mcUYybPxIBhXf/ovfqucO',
    'teacher'
);


-- PART 6: INSERT SAMPLE LESSON PLANS

INSERT INTO lesson_plans
    (id, teacher_id, week, subject, file_path, status, due_at, submitted_at)
VALUES
(
    1,
    2,
    '2026-W48',
    'Information Technology',
    'uploads/sample-it-week-48.pdf',
    'submitted',
    '2026-11-27 17:00:00',
    '2026-11-26 09:00:00'
),
(
    2,
    3,
    '2026-W48',
    'Computer Systems Servicing',
    'uploads/sample-css-week-48.pdf',
    'returned',
    '2026-11-27 17:00:00',
    '2026-11-28 10:30:00'
);


-- PART 7: INSERT SAMPLE REVIEW NOTES

INSERT INTO review_notes
    (id, lesson_plan_id, principal_id, note)
VALUES
(
    1,
    2,
    1,
    'Please review the learning objectives and resubmit the revised lesson plan.'
);


-- ============================================================
-- END OF BANGHAYLUMINA DATABASE.SQL
-- ============================================================
